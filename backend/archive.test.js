const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app, pool, universityApi } = require('./index');
const { syncAdvisorStudentsSnapshot } = require('./services/archiveService');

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
  ad_soyad: 'Doç. Dr. Ecrin Karaca'
}, JWT_SECRET);
const studentToken = jwt.sign({
  rol: 'OGRENCI',
  ogrenci_no: '202633001'
}, JWT_SECRET);

describe('Öğrenci Arşivleme Sistemi', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('syncAdvisorStudentsSnapshot koruma ve otomatik arşivleme kuralları', () => {
    it('boş öğrenci listesi geldiğinde koruma kalkanı devrede olur ve kimseyi otomatik arşivlemez', async () => {
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rows: [] });
      const obsSpy = jest.spyOn(universityApi, 'getStudentByNumber');

      const result = await syncAdvisorStudentsSnapshot({
        eposta: 'ekaraca@selcuk.edu.tr',
        ogrenciler: []
      });

      expect(result.autoArchived).toEqual([]);
      expect(obsSpy).not.toHaveBeenCalled();
      expect(querySpy).toHaveBeenCalledTimes(1);
      expect(querySpy.mock.calls[0][0]).toContain("arsiv_kaynagi = 'MANUEL'");
    });

    it('danışman listesinden eksilen öğrenci ÖBS 404 dönerse otomatik arşive alınır', async () => {
      const querySpy = jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633001', arsivli: false, arsiv_kaynagi: null }] }) // upsert
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633099' }] }) // missing
        .mockResolvedValueOnce({ rowCount: 1, rows: [] }); // auto-archive update

      const err404 = new Error('Öğrenci bulunamadı');
      err404.statusCode = 404;
      jest.spyOn(universityApi, 'getStudentByNumber').mockRejectedValue(err404);

      const result = await syncAdvisorStudentsSnapshot({
        eposta: 'ekaraca@selcuk.edu.tr',
        ad_soyad: 'Doç. Dr. Ecrin Karaca',
        ogrenciler: [{ ogrenci_no: '202633001', ad_soyad: 'Erkan Yavuz' }]
      });

      expect(result.autoArchived).toEqual(['202633099']);
      expect(querySpy.mock.calls[2][0]).toContain("arsiv_kaynagi = 'OTOMATIK'");
      expect(querySpy.mock.calls[2][1]).toEqual(['202633099']);
    });

    it('danışman listesinden düşen öğrenci ÖBS 200 dönse bile başka danışmana geçmediyse otomatik arşive alınır', async () => {
      const querySpy = jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633001', arsivli: false, arsiv_kaynagi: null }] })
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633088' }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });

      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633088',
        ad_soyad: 'Listeden Düşen Öğrenci',
        danisman_eposta: 'ekaraca@selcuk.edu.tr'
      });

      const result = await syncAdvisorStudentsSnapshot({
        eposta: 'ekaraca@selcuk.edu.tr',
        ogrenciler: [{ ogrenci_no: '202633001', ad_soyad: 'Erkan Yavuz' }]
      });

      expect(result.autoArchived).toEqual(['202633088']);
      expect(querySpy.mock.calls[2][0]).toContain("arsiv_kaynagi = 'OTOMATIK'");
      expect(querySpy.mock.calls[2][1][0]).toBe('202633088');
    });

    it('danışman değişikliği yapan öğrenci arşivlenmez, yalnızca yeni danışmanı güncellenir', async () => {
      const querySpy = jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633001', arsivli: false, arsiv_kaynagi: null }] })
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633050' }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });

      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633050',
        ad_soyad: 'Taşınan Öğrenci',
        danisman_eposta: 'baska@selcuk.edu.tr',
        danisman: 'Dr. Başka Danışman'
      });

      const result = await syncAdvisorStudentsSnapshot({
        eposta: 'ekaraca@selcuk.edu.tr',
        ogrenciler: [{ ogrenci_no: '202633001', ad_soyad: 'Erkan Yavuz' }]
      });

      expect(result.autoArchived).toEqual([]);
      expect(querySpy.mock.calls[2][0]).toContain('SET danisman_eposta = $2');
      expect(querySpy.mock.calls[2][0]).not.toContain('arsivli = TRUE');
    });

    it('ÖBS 502/ağ hatası döndüğünde öğrenciyi yanlışlıkla arşivlemez', async () => {
      const querySpy = jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633001', arsivli: false, arsiv_kaynagi: null }] })
        .mockResolvedValueOnce({ rows: [{ ogrenci_no: '202633077' }] });

      const err502 = new Error('Üniversite servisine erişilemiyor');
      err502.statusCode = 502;
      jest.spyOn(universityApi, 'getStudentByNumber').mockRejectedValue(err502);

      const result = await syncAdvisorStudentsSnapshot({
        eposta: 'ekaraca@selcuk.edu.tr',
        ogrenciler: [{ ogrenci_no: '202633001', ad_soyad: 'Erkan Yavuz' }]
      });

      expect(result.autoArchived).toEqual([]);
      expect(querySpy).toHaveBeenCalledTimes(2);
    });

    it('MANUEL arşivli öğrenciyi korur ve manuallyArchivedNos içinde döner', async () => {
      jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({
          rows: [
            { ogrenci_no: '202633001', arsivli: false, arsiv_kaynagi: null },
            { ogrenci_no: '202633002', arsivli: true, arsiv_kaynagi: 'MANUEL' }
          ]
        })
        .mockResolvedValueOnce({ rows: [] });

      const result = await syncAdvisorStudentsSnapshot({
        eposta: 'ekaraca@selcuk.edu.tr',
        ogrenciler: [
          { ogrenci_no: '202633001', ad_soyad: 'Aktif Öğrenci' },
          { ogrenci_no: '202633002', ad_soyad: 'Manuel Arşivli Öğrenci' }
        ]
      });

      expect(result.manuallyArchivedNos.has('202633002')).toBe(true);
      expect(result.manuallyArchivedNos.has('202633001')).toBe(false);
    });
  });

  describe('Bölüm Başkanı Arşiv REST API uç noktaları', () => {
    it('danışman ve öğrenci rollerinin arşive erişimini 403 ile engeller', async () => {
      const advRes = await request(app)
        .get('/api/v1/department-head/archive')
        .set('Authorization', `Bearer ${advisorToken}`);
      const stuRes = await request(app)
        .get('/api/v1/department-head/archive')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(advRes.status).toBe(403);
      expect(stuRes.status).toBe(403);
    });

    it('bölüm başkanı arşiv listesini filtrelerle getirebilir', async () => {
      jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({
          rows: [{
            ogrenci_no: '202633099',
            ad_soyad: 'Mezun Öğrenci',
            bolum: 'Bilgisayar Mühendisliği',
            arsiv_kaynagi: 'OTOMATIK',
            not_sayisi: 2,
            belge_sayisi: 1
          }]
        })
        .mockResolvedValueOnce({
          rows: [{ bolum: 'Bilgisayar Mühendisliği' }]
        });

      const res = await request(app)
        .get('/api/v1/department-head/archive?kaynak=OTOMATIK')
        .set('Authorization', `Bearer ${deptHeadToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].ogrenci_no).toBe('202633099');
      expect(res.body.departments).toEqual(['Bilgisayar Mühendisliği']);
    });

    it('bölüm başkanı arşivdeki öğrencinin tam detayını (form + notlar + belgeler) görebilir', async () => {
      jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{
            ogrenci_no: '202633099',
            ad_soyad: 'Mezun Öğrenci',
            bolum: 'Bilgisayar Mühendisliği',
            sinif: 4,
            gano: '3.45',
            obs_snapshot: { uyruk: 'T.C.' },
            form_data: { kan_grubu: 'A Rh+' },
            arsiv_kaynagi: 'OTOMATIK',
            arsiv_nedeni: 'ÖBS kaydı kaldırıldı'
          }]
        })
        .mockResolvedValueOnce({
          rows: [{ id: 1, not_turu: 'GENEL', icerik: 'Mezuniyet görüşmesi yapıldı.' }]
        })
        .mockResolvedValueOnce({
          rows: [{ id: 9, dosya_adi: 'transkript.pdf', mime_type: 'application/pdf', dosya_boyutu: 1024 }]
        });

      const res = await request(app)
        .get('/api/v1/department-head/archive/202633099')
        .set('Authorization', `Bearer ${deptHeadToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.student).toMatchObject({
        ogrenci_no: '202633099',
        kan_grubu: 'A Rh+',
        gano: 3.45
      });
      expect(res.body.data.notes).toHaveLength(1);
      expect(res.body.data.documents).toHaveLength(1);
    });

    it('manuel arşivleme ve manuel geri alma uç noktaları kapalı olmalıdır', async () => {
      const archiveRes = await request(app)
        .post('/api/v1/department-head/archive/202633001')
        .set('Authorization', `Bearer ${deptHeadToken}`);
      const restoreRes = await request(app)
        .post('/api/v1/department-head/archive/202633001/restore')
        .set('Authorization', `Bearer ${deptHeadToken}`);

      expect(archiveRes.status).toBe(404);
      expect(restoreRes.status).toBe(404);
    });

    it('bölüm başkanı arşiv kayıtlarını CSV içeren ZIP olarak indirebilir', async () => {
      jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({
          rows: [{
            ogrenci_no: '202133001',
            ad_soyad: 'Mehmet Demir',
            fakulte: 'Teknoloji Fakültesi',
            bolum: 'Bilgisayar Mühendisliği',
            sinif: 4,
            gano: '3.42',
            danisman_ad_soyad: 'Prof. Dr. Onur Ekinci',
            danisman_eposta: 'oekinci@selcuk.edu.tr',
            arsivlenme_tarihi: '2026-12-01T10:00:00.000Z',
            arsiv_nedeni: 'Listeden düştü',
            form_data: { kan_grubu: 'A Rh+' }
          }]
        })
        .mockResolvedValueOnce({
          rows: [{
            ogrenci_no: '202133001',
            ogrenci_ad_soyad: 'Mehmet Demir',
            not_turu: 'AKADEMIK',
            icerik: 'Not içeriği',
            yazan_danisman_ad_soyad: 'Prof. Dr. Onur Ekinci',
            olusturulma_tarihi: '2026-11-01T10:00:00.000Z'
          }]
        });

      const res = await request(app)
        .get('/api/v1/department-head/archive/export-zip')
        .set('Authorization', `Bearer ${deptHeadToken}`)
        .buffer(true)
        .parse((resStream, cb) => {
          const chunks = [];
          resStream.on('data', (chunk) => chunks.push(chunk));
          resStream.on('end', () => cb(null, Buffer.concat(chunks)));
        });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/zip');
      expect(res.body.slice(0, 2).toString('utf8')).toBe('PK');
      expect(res.body.toString('utf8')).toContain('arsiv_ogrenciler_ve_formlar.csv');
      expect(res.body.toString('utf8')).toContain('arsiv_danisman_notlari.csv');
      expect(res.body.toString('utf8')).toContain('arsiv_tum_bilgiler_birlesik.csv');
      expect(res.body.toString('utf8')).not.toContain('arsiv_belgeler_listesi.csv');
    });
  });
});
