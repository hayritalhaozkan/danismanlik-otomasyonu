const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const jwt = require('jsonwebtoken');

const { app, pool, universityApi } = require('./index');
const {
  createLogger,
  sanitizeForLog,
  runWithLogContext,
  setLogContextFields
} = require('./services/logger');
const { createRequestLogger } = require('./middleware/requestLogger');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  isAuditEnabled,
  setAuditEnabled,
  recordAuditEvent,
  exportAuditLogsCsv,
  purgeOldAuditLogs
} = require('./services/auditService');

const JWT_SECRET = process.env.JWT_SECRET;
const deptHeadToken = jwt.sign({
  rol: 'BOLUM_BASKANI',
  is_department_head: true,
  is_advisor: true,
  baskan_birimkod: '3301',
  baskan_bolum: 'Bilgisayar Mühendisliği',
  eposta: 'oekinci@selcuk.edu.tr',
  ad_soyad: 'Prof. Dr. Onur Ekinci'
}, JWT_SECRET);

const advisorToken = jwt.sign({
  rol: 'DANISMAN',
  is_advisor: true,
  eposta: 'ekaraca@selcuk.edu.tr',
  sicil_no: '7121',
  ad_soyad: 'Doç. Dr. Ecrin Karaca'
}, JWT_SECRET);

const studentToken = jwt.sign({
  rol: 'OGRENCI',
  ogrenci_no: '202633001',
  ad_soyad: 'Erkan Yavuz'
}, JWT_SECRET);

function createMemoryStream() {
  const lines = [];
  return {
    isTTY: false,
    lines,
    write(chunk) {
      lines.push(String(chunk));
      return true;
    }
  };
}

describe('Loglama ve Denetim Sistemi', () => {
  const tempDirs = [];

  function makeTempDir() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'selcuk-log-test-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    setAuditEnabled(false);
    jest.restoreAllMocks();
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('1. Yapısal Logger ve KVKK Veri Maskeleme', () => {
    it('log seviyesine göre filtreleme yapar ve JSON / pretty formatlarını üretir', () => {
      const stdout = createMemoryStream();
      const stderr = createMemoryStream();
      const log = createLogger({
        level: 'warn',
        format: 'json',
        toFile: false,
        stdout,
        stderr
      });

      log.debug('Debug mesajı');
      log.info('Info mesajı');
      log.warn('Uyarı mesajı', { module: 'test' });
      log.error('Hata mesajı', { kod: 500 });

      expect(stdout.lines).toHaveLength(0);
      expect(stderr.lines).toHaveLength(2);

      const warnEntry = JSON.parse(stderr.lines[0]);
      expect(warnEntry.level).toBe('warn');
      expect(warnEntry.message).toBe('Uyarı mesajı');
      expect(warnEntry.module).toBe('test');

      const prettyOut = createMemoryStream();
      const prettyLog = createLogger({
        level: 'info',
        format: 'pretty',
        toFile: false,
        stdout: prettyOut,
        stderr: createMemoryStream()
      });
      runWithLogContext({ requestId: '12345678-abcd-efgh' }, () => {
        setLogContextFields({ actor: { id: '202633001', rol: 'OGRENCI' } });
        prettyLog.child({ module: 'auth' }).info('Giriş denendi');
      });

      expect(prettyOut.lines).toHaveLength(1);
      expect(prettyOut.lines[0]).toContain('[req:12345678]');
      expect(prettyOut.lines[0]).toContain('[auth]');
      expect(prettyOut.lines[0]).toContain('Giriş denendi');
    });

    it('KVKK hassas verilerini, ikili içerikleri, tokenları ve döngüsel nesneleri maskeler', () => {
      const circular = { ad: 'Test' };
      circular.self = circular;

      const sanitized = sanitizeForLog({
        password: 'SuperSecretPassword!',
        sifre: '123456',
        token: 'jwt-secret-token',
        authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
        tc_kimlik_no: '14829304712',
        cep_tel: '532 418 29 10',
        foto: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
        dosya_base64: 'JVBERi0xLjQK',
        rawDataUri: 'data:image/jpeg;base64,/9j/4AAQ',
        rawBuffer: Buffer.from('binary-pdf-content'),
        headerText: 'Auth: Bearer abcdef.12345.xyz',
        circular
      });

      expect(sanitized.password).toBe('[REDACTED]');
      expect(sanitized.sifre).toBe('[REDACTED]');
      expect(sanitized.token).toBe('[REDACTED]');
      expect(sanitized.authorization).toBe('[REDACTED]');
      expect(sanitized.tc_kimlik_no).toBe('148******12');
      expect(sanitized.cep_tel).toBe('********10');
      expect(sanitized.foto).toBe('[OMITTED_BINARY]');
      expect(sanitized.dosya_base64).toBe('[OMITTED_BINARY]');
      expect(sanitized.rawDataUri).toBe('[OMITTED_DATA_URI]');
      expect(sanitized.rawBuffer).toBe('[Buffer length=18]');
      expect(sanitized.headerText).toBe('Auth: Bearer [REDACTED]');
      expect(sanitized.circular.self).toBe('[CIRCULAR]');
    });

    it('dosyaya günlük log yazar, boyut aşımında rotasyon yapar ve eski dosyaları temizler', () => {
      const dir = makeTempDir();
      const oldDate = new Date(Date.now() - 40 * 86400 * 1000).toISOString().slice(0, 10);
      const oldFile = path.join(dir, `app-${oldDate}.log`);
      fs.writeFileSync(oldFile, '{"old":true}\n', 'utf8');

      const log = createLogger({
        level: 'info',
        format: 'json',
        toFile: true,
        dir,
        maxSizeBytes: 180,
        retentionDays: 30,
        stdout: createMemoryStream(),
        stderr: createMemoryStream()
      });

      log.info('İlk satır log kaydı - boyut sınırını test etmek için uzun mesaj');
      log.warn('Uyarı kaydı - hem app hem error dosyasına yazılmalı');
      log.info('Üçüncü satır log kaydı - rotasyonu tetikler');

      expect(fs.existsSync(oldFile)).toBe(false);

      const files = fs.readdirSync(dir);
      const todayKey = new Date().toISOString().slice(0, 10);
      expect(files).toContain(`app-${todayKey}.log`);
      expect(files).toContain(`error-${todayKey}.log`);
      expect(files.some((f) => f.startsWith(`app-${todayKey}.1.log`))).toBe(true);
    });
  });

  describe('2. HTTP Request Correlation Middleware', () => {
    it('geçerli X-Request-Id başlığını korur, geçersiz olanı yeniler ve HTTP logu yazar', () => {
      const stdout = createMemoryStream();
      const stderr = createMemoryStream();
      const customLogger = createLogger({
        level: 'debug',
        format: 'json',
        toFile: false,
        stdout,
        stderr
      });
      const middleware = createRequestLogger(customLogger);

      const finishHandlers = [];
      const resHeaders = {};
      const req = {
        method: 'GET',
        originalUrl: '/api/v1/students/me?token=gizli',
        path: '/api/v1/students/me',
        headers: { 'x-request-id': 'client-req-12345' },
        ip: '127.0.0.1'
      };
      const res = {
        statusCode: 200,
        setHeader: (k, v) => { resHeaders[k] = v; },
        getHeader: () => '128',
        on: (ev, cb) => { if (ev === 'finish') finishHandlers.push(cb); }
      };

      middleware(req, res, () => {});
      expect(req.requestId).toBe('client-req-12345');
      expect(resHeaders['X-Request-Id']).toBe('client-req-12345');

      finishHandlers.forEach((fn) => fn());
      expect(stdout.lines).toHaveLength(1);
      const logged = JSON.parse(stdout.lines[0]);
      expect(logged.requestId).toBe('client-req-12345');
      expect(logged.path).toContain('token=%5BREDACTED%5D');
      expect(logged.statusCode).toBe(200);

      // Enjeksiyon içeren X-Request-Id reddedilip UUID üretilmeli
      const badReq = {
        method: 'GET',
        originalUrl: '/',
        path: '/',
        headers: { 'x-request-id': 'bad\r\nid<script>' }
      };
      const badRes = {
        statusCode: 200,
        setHeader: () => {},
        getHeader: () => undefined,
        on: () => {}
      };
      middleware(badReq, badRes, () => {});
      expect(badReq.requestId).toMatch(/^[0-9a-f-]{36}$/i);
    });
  });

  describe('3. Audit Service Davranışı', () => {
    it('auditEnabled=false iken veritabanına yazmaz, true iken sanitize ederek yazar ve DB hatasında çökmez', async () => {
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rows: [{ id: 101 }] });

      setAuditEnabled(false);
      expect(isAuditEnabled()).toBe(false);
      const skippedId = await recordAuditEvent({
        kategori: AUDIT_CATEGORIES.AUTH,
        eylem: 'AUTH_LOGIN_SUCCESS'
      });
      expect(skippedId).toBeNull();
      expect(querySpy).not.toHaveBeenCalled();

      setAuditEnabled(true);
      const insertedId = await recordAuditEvent({
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.STUDENT_FORM,
        eylem: 'STUDENT_FORM_UPDATED',
        durum: AUDIT_STATUSES.BASARILI,
        detay: { tc_kimlik_no: '14829304712', password: 'secret' }
      });
      expect(insertedId).toBe(101);
      expect(querySpy).toHaveBeenCalledTimes(1);
      const passedDetay = JSON.parse(querySpy.mock.calls[0][1][16]);
      expect(passedDetay.tc_kimlik_no).toBe('148******12');
      expect(passedDetay.password).toBe('[REDACTED]');

      querySpy.mockRejectedValueOnce(new Error('DB bağlantı hatası'));
      await expect(recordAuditEvent({
        kategori: AUDIT_CATEGORIES.SYSTEM,
        eylem: 'TEST_FAIL_SAFE'
      })).resolves.toBeNull();
    });

    it('CSV export içinde CSV injection karakterlerini kaçışlar ve purge < 7 günü reddeder', async () => {
      jest.spyOn(pool, 'query').mockResolvedValueOnce({
        rows: [{
          id: 1,
          olusturulma_tarihi: '2026-12-15T10:00:00.000Z',
          seviye: 'WARN',
          kategori: 'AUTH',
          eylem: 'AUTH_LOGIN_FAILED',
          durum: 'BASARISIZ',
          aktor_id: 'user@selcuk.edu.tr',
          aktor_ad_soyad: '=CMD("calc")',
          aktor_rol: 'OGRENCI',
          hedef_tipi: 'USER',
          hedef_id: '202633001',
          mesaj: '+tehlikeli mesaj',
          istek_id: 'req-1',
          http_metot: 'POST',
          http_yol: '/api/v1/auth/login',
          http_durum: 401,
          ip_adresi: '127.0.0.1'
        }]
      });

      const csv = await exportAuditLogsCsv({});
      expect(csv.startsWith('\uFEFF')).toBe(true);
      expect(csv).toContain("'=CMD");
      expect(csv).toContain("'+tehlikeli mesaj");

      await expect(purgeOldAuditLogs(3)).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('4. Bölüm Başkanı Log API Rotaları ve Uçtan Uca Denetim Akışı', () => {
    it('öğrenci ve danışman rollerinin log endpointlerine erişimini 403 ile engeller', async () => {
      const stuRes = await request(app)
        .get('/api/v1/department-head/logs')
        .set('Authorization', `Bearer ${studentToken}`);
      const advRes = await request(app)
        .get('/api/v1/department-head/logs')
        .set('Authorization', `Bearer ${advisorToken}`);

      expect(stuRes.status).toBe(403);
      expect(advRes.status).toBe(403);
    });

    it('bölüm başkanı logları filtreli listeleyebilir, özet alabilir, CSV indirebilir ve temizleyebilir', async () => {
      const querySpy = jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({ rows: [{ total: 1 }] })
        .mockResolvedValueOnce({
          rows: [{
            id: 55,
            seviye: 'INFO',
            kategori: 'AUTH',
            eylem: 'AUTH_LOGIN_SUCCESS',
            durum: 'BASARILI',
            aktor_id: 'ekaraca@selcuk.edu.tr',
            aktor_ad_soyad: 'Doç. Dr. Ecrin Karaca',
            aktor_rol: 'DANISMAN',
            mesaj: 'Giriş başarılı'
          }]
        });

      const listRes = await request(app)
        .get('/api/v1/department-head/logs?kategori=AUTH&seviye=INFO&page=1&limit=20')
        .set('Authorization', `Bearer ${deptHeadToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.headers['x-request-id']).toBeTruthy();
      expect(listRes.body.success).toBe(true);
      expect(listRes.body.data).toHaveLength(1);
      expect(listRes.body.pagination).toEqual({
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1
      });
      expect(querySpy).toHaveBeenCalledTimes(2);

      querySpy
        .mockResolvedValueOnce({
          rows: [{
            toplam: 12,
            son_24_saat: 4,
            hata_sayisi: 1,
            uyari_sayisi: 2,
            basarisiz_giris_sayisi: 1
          }]
        })
        .mockResolvedValueOnce({ rows: [{ kategori: 'AUTH', sayi: 5 }] })
        .mockResolvedValueOnce({ rows: [{ seviye: 'INFO', sayi: 9 }] });

      const summaryRes = await request(app)
        .get('/api/v1/department-head/logs/summary?gun=7')
        .set('Authorization', `Bearer ${deptHeadToken}`);

      expect(summaryRes.status).toBe(200);
      expect(summaryRes.body.data.toplam).toBe(12);
      expect(summaryRes.body.data.basarisiz_giris_sayisi).toBe(1);

      querySpy.mockResolvedValueOnce({ rows: [] });
      const exportRes = await request(app)
        .get('/api/v1/department-head/logs/export')
        .set('Authorization', `Bearer ${deptHeadToken}`);
      expect(exportRes.status).toBe(200);
      expect(exportRes.headers['content-type']).toContain('text/csv');
      expect(exportRes.headers['content-disposition']).toContain('sistem-loglari-');

      const badPurge = await request(app)
        .delete('/api/v1/department-head/logs/purge?gun=2')
        .set('Authorization', `Bearer ${deptHeadToken}`);
      expect(badPurge.status).toBe(400);

      querySpy.mockResolvedValueOnce({ rowCount: 4 });
      const purgeRes = await request(app)
        .delete('/api/v1/department-head/logs/purge?gun=90')
        .set('Authorization', `Bearer ${deptHeadToken}`);
      expect(purgeRes.status).toBe(200);
      expect(purgeRes.body.data).toEqual({ deletedCount: 4, retentionDays: 90 });
    });

    it('uçtan uca: başarısız giriş, form güncelleme ve not ekleme hassas verileri sızdırmadan denetim logu üretir', async () => {
      setAuditEnabled(true);

      const err401 = new Error('E-posta veya şifre hatalı.');
      err401.statusCode = 401;
      jest.spyOn(universityApi, 'login').mockRejectedValueOnce(err401);
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rows: [{ id: 1 }] });

      await request(app)
        .post('/api/v1/auth/login')
        .send({ username: '202633001@ogr.selcuk.edu.tr', password: 'CokGizliSifre123!' });

      const loginAuditCall = querySpy.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO sistem_loglari'));
      expect(loginAuditCall).toBeDefined();
      expect(loginAuditCall[1][2]).toBe('AUTH_LOGIN_FAILED');
      expect(JSON.stringify(loginAuditCall[1])).not.toContain('CokGizliSifre123!');

      querySpy.mockClear();
      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValueOnce({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz'
      });
      querySpy
        .mockResolvedValueOnce({ rows: [{ form_data: { tc_kimlik_no: '14829304712', kan_grubu: 'A Rh+' } }] })
        .mockResolvedValueOnce({ rows: [{ id: 2 }] });

      const formRes = await request(app)
        .put('/api/v1/students/me/form')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ tc_kimlik_no: '14829304712', kan_grubu: 'A Rh+', kvkk_onay: 'EVET' });

      expect(formRes.status).toBe(200);
      const formAuditCall = querySpy.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO sistem_loglari'));
      expect(formAuditCall).toBeDefined();
      expect(formAuditCall[1][2]).toBe('STUDENT_FORM_UPDATED');
      expect(JSON.stringify(formAuditCall[1])).not.toContain('14829304712');

      querySpy.mockClear();
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValueOnce({
        sicil_no: '7121',
        ad_soyad: 'Doç. Dr. Ecrin Karaca',
        ogrenciler: [{ ogrenci_no: '202633001' }]
      });
      querySpy
        .mockResolvedValueOnce({ rows: [{ id: 16, ogrenci_no: '202633001', not_turu: 'GENEL', icerik: 'Çok özel danışman notu metni' }] })
        .mockResolvedValueOnce({ rows: [{ id: 3 }] });

      const noteRes = await request(app)
        .post('/api/v1/advisors/me/students/202633001/notes')
        .set('Authorization', `Bearer ${advisorToken}`)
        .send({ not_turu: 'GENEL', icerik: 'Çok özel danışman notu metni' });

      expect(noteRes.status).toBe(201);
      const noteAuditCall = querySpy.mock.calls.find(([sql]) => String(sql).includes('INSERT INTO sistem_loglari'));
      expect(noteAuditCall).toBeDefined();
      expect(noteAuditCall[1][2]).toBe('NOTE_CREATED');
      expect(JSON.stringify(noteAuditCall[1])).not.toContain('Çok özel danışman notu metni');
    });
  });
});
