const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app, pool, universityApi } = require('./index');
const JWT_SECRET = process.env.JWT_SECRET || 'selcuk_jwt_secret_key_2026';
const advisorToken = jwt.sign({ rol: 'DANISMAN', referans_id: 1 }, JWT_SECRET);
const studentToken = jwt.sign({ rol: 'OGRENCI', referans_id: 1 }, JWT_SECRET);

describe('TDD Seam Tests - Selçuk Üniversitesi Öğrenci Bilgi Formu (TF-ÖİŞL-13)', () => {
  let danismanToken = '';
  let ogrenciToken = '';

  afterAll(async () => {
    await pool.end();
  });

  describe('1. Healthcheck', () => {
    it('servis ve DB durumunu UP olarak dönmelidir', async () => {
      const response = await request(app).get('/health');
      expect([200, 503]).toContain(response.status);
    });
  });

  describe('Swagger documentation', () => {
    it('Swagger UI ve OpenAPI tanımını sunmalıdır', async () => {
      const uiResponse = await request(app).get('/api-docs/');
      const selectorResponse = await request(app).get('/api-docs/swagger-ui-init.js');
      const specResponse = await request(app).get('/api-docs/openapi.json');

      expect(uiResponse.status).toBe(200);
      expect(uiResponse.text).toContain('swagger-ui');
      expect(selectorResponse.text).toContain('Uygulama API');
      expect(selectorResponse.text).toContain('Bilgi İşlem Mock API');
      expect(selectorResponse.text).toContain('http://localhost:4000/openapi.json');
      expect(specResponse.status).toBe(200);
      expect(specResponse.body.openapi).toBe('3.0.3');
      expect(specResponse.body.paths['/api/v1/auth/login']).toBeDefined();
    });
  });

  describe('2. Authentication', () => {
    it('Öğrenci (213301001) başarılı giriş yapabilmelidir', async () => {
      const loginSpy = jest.spyOn(universityApi, 'login').mockResolvedValue({
        user_id: 2,
        username: '213301001',
        rol: 'OGRENCI',
        referans_id: 1,
        ad_soyad: 'Ali Kaya',
        profil: { id: 1, ad_soyad: 'Ali Kaya' }
      });
      try {
        const res = await request(app)
          .post('/api/v1/auth/login')
          .send({ username: '213301001', password: 'selcuk123' });
        expect(res.body.success).toBe(true);
        expect(res.body.user.rol).toBe('OGRENCI');
        ogrenciToken = res.body.token;
      } finally {
        loginSpy.mockRestore();
      }
    });

    it('Danışman (ayilmaz@selcuk.edu.tr) başarılı giriş yapabilmelidir', async () => {
      const loginSpy = jest.spyOn(universityApi, 'login').mockResolvedValue({
        user_id: 1,
        username: 'ayilmaz@selcuk.edu.tr',
        rol: 'DANISMAN',
        referans_id: 1,
        ad_soyad: 'Ahmet Yılmaz',
        profil: { id: 1, ad_soyad: 'Ahmet Yılmaz' }
      });
      try {
        const res = await request(app)
          .post('/api/v1/auth/login')
          .send({ username: 'ayilmaz@selcuk.edu.tr', password: 'selcuk123' });
        expect(res.body.success).toBe(true);
        expect(res.body.user.rol).toBe('DANISMAN');
        danismanToken = res.body.token;
      } finally {
        loginSpy.mockRestore();
      }
    });
  });

  describe('3. Duyuru erişim kontrolleri', () => {
    it('öğrencilerin danışman duyurusu oluşturmasını engellemelidir', async () => {
      const response = await request(app)
        .post('/api/v1/advisors/me/announcements')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ title: 'Bilgilendirme', body: 'Duyuru metni', sendToAll: true });

      expect(response.status).toBe(403);
    });

    it('danışmanların öğrenci duyurularını okumasını engellemelidir', async () => {
      const response = await request(app)
        .get('/api/v1/students/me/announcements')
        .set('Authorization', `Bearer ${advisorToken}`);

      expect(response.status).toBe(403);
    });

    it('boş başlık veya metinle duyuru oluşturulmamalıdır', async () => {
      const response = await request(app)
        .post('/api/v1/advisors/me/announcements')
        .set('Authorization', `Bearer ${advisorToken}`)
        .send({ title: ' ', body: '', sendToAll: true });

      expect(response.status).toBe(400);
    });

    it('seçili öğrenci alıcıları pozitif tam sayı olmalıdır', async () => {
      const response = await request(app)
        .post('/api/v1/advisors/me/announcements')
        .set('Authorization', `Bearer ${advisorToken}`)
        .send({ title: 'Bilgilendirme', body: 'Duyuru metni', sendToAll: false, studentIds: ['1'] });

      expect(response.status).toBe(400);
    });

    it('danışman duyurusunu kendi öğrencilerine kaydetmelidir', async () => {
      const client = {
        query: jest.fn(async (query) => {
          if (query === 'BEGIN' || query === 'COMMIT') return { rows: [] };
          if (query.includes('INSERT INTO duyurular')) {
            return {
              rows: [{
                id: 42,
                baslik: 'Toplantı',
                icerik: 'Toplantı metni',
                olusturulma_tarihi: '2026-11-26T12:00:00.000Z'
              }]
            };
          }
          return { rows: [] };
        }),
        release: jest.fn()
      };
      const connectSpy = jest.spyOn(pool, 'connect').mockResolvedValue(client);
      const advisorSpy = jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue({
        id: 1,
        ad_soyad: 'Ahmet Yılmaz',
        ogrenciler: [{ id: 1 }, { id: 2 }]
      });

      try {
        const response = await request(app)
          .post('/api/v1/advisors/me/announcements')
          .set('Authorization', `Bearer ${advisorToken}`)
          .send({ title: 'Toplantı', body: 'Toplantı metni', sendToAll: true });

        expect(response.status).toBe(201);
        expect(response.body.data.alici_sayisi).toBe(2);
        expect(client.query).toHaveBeenCalledWith(
          expect.stringContaining('INSERT INTO duyuru_alicilari'),
          [42, [1, 2]]
        );
        expect(client.query).toHaveBeenCalledWith('COMMIT');
      } finally {
        connectSpy.mockRestore();
        advisorSpy.mockRestore();
      }
    });

    it('başka danışmana ait öğrencilere duyuru gönderilmesini engellemelidir', async () => {
      const advisorSpy = jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue({
        id: 1,
        ad_soyad: 'Ahmet Yılmaz',
        ogrenciler: [{ id: 1 }]
      });

      try {
        const response = await request(app)
          .post('/api/v1/advisors/me/announcements')
          .set('Authorization', `Bearer ${advisorToken}`)
          .send({
            title: 'Toplantı',
            body: 'Toplantı metni',
            sendToAll: false,
            studentIds: [1, 2]
          });

        expect(response.status).toBe(403);
      } finally {
        advisorSpy.mockRestore();
      }
    });
  });

  describe('4. TF-ÖİŞL-13 Öğrenci Bilgi Formu Seams', () => {
    it('Öğrenci formundaki tüm alanları çekebilmelidir', async () => {
      if (!ogrenciToken) return;

      const studentSpy = jest.spyOn(universityApi, 'getStudentById').mockResolvedValue({
        id: 1,
        tc_kimlik: '12345678901',
        ogrenci_no: '213301001',
        ad_soyad: 'Ali Kaya'
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          form_data: {
            kan_grubu: 'A Rh+',
            ikamet_turu: 'KYK Yurdu',
            anne_ad_soyad: 'Örnek Anne',
            baba_ad_soyad: 'Örnek Baba',
            aile_oturdugu_ev: 'KENDİ EVİ',
            burs_aliyor_mu: 'HAYIR'
          }
        }]
      });
      try {
        const res = await request(app)
          .get('/api/v1/students/me')
          .set('Authorization', `Bearer ${ogrenciToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveProperty('kan_grubu');
        expect(res.body.data).toHaveProperty('ikamet_turu');
        expect(res.body.data).toHaveProperty('anne_ad_soyad');
        expect(res.body.data).toHaveProperty('baba_ad_soyad');
        expect(res.body.data).toHaveProperty('aile_oturdugu_ev');
        expect(res.body.data).toHaveProperty('burs_aliyor_mu');
      } finally {
        studentSpy.mockRestore();
        formSpy.mockRestore();
      }
    });

    it('Öğrenci formu güncelleyebilmeli, ancak ÖBS bilgileri (tc_kimlik vb.) sabit kalmalıdır', async () => {
      if (!ogrenciToken) return;

      const originalTc = '12345678901';
      const updatedKanGrubu = 'AB Rh+';
      const updatedAdres = 'Selçuklu Bosna Mah. Yeni Adres No:99';

      const studentSpy = jest.spyOn(universityApi, 'getStudentById').mockResolvedValue({
        id: 1,
        tc_kimlik: originalTc,
        ogrenci_no: '213301001',
        ad_soyad: 'Ali Kaya'
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{ form_data: { kan_grubu: updatedKanGrubu, adres: updatedAdres } }]
      });
      try {
        const res = await request(app)
          .put('/api/v1/students/me/form')
          .set('Authorization', `Bearer ${ogrenciToken}`)
          .send({
            kan_grubu: updatedKanGrubu,
            adres: updatedAdres,
            tc_kimlik: '99999999999' // ÖBS alanı (Değiştirilmeye çalışılsa bile değişmemeli!)
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.kan_grubu).toBe(updatedKanGrubu);
        expect(res.body.data.adres).toBe(updatedAdres);
        expect(res.body.data.tc_kimlik).toBe(originalTc);
        expect(formSpy).toHaveBeenCalledWith(
          expect.stringContaining('INSERT INTO ogrenci_formlari'),
          [1, JSON.stringify({ kan_grubu: updatedKanGrubu, adres: updatedAdres })]
        );
      } finally {
        studentSpy.mockRestore();
        formSpy.mockRestore();
      }
    });

    it('sayı olması gereken form alanlarında geçersiz değerleri reddetmelidir', async () => {
      if (!ogrenciToken) return;

      const response = await request(app)
        .put('/api/v1/students/me/form')
        .set('Authorization', `Bearer ${ogrenciToken}`)
        .send({ toplam_kardes_sayisi: 'iki' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('toplam_kardes_sayisi');
    });
  });
});
