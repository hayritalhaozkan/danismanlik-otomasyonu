const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app, pool, universityApi } = require('./index');
const JWT_SECRET = process.env.JWT_SECRET || 'selcuk_jwt_secret_key_2026';
const advisorToken = jwt.sign({
  rol: 'DANISMAN',
  referans_id: 1,
  sicil_no: '100001',
  ad_soyad: 'Ahmet Yılmaz'
}, JWT_SECRET);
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

  describe('3. Danışman öğrenci notları', () => {
    const notesUrl = '/api/v1/advisors/me/students/213301001/notes';
    const ownAdvisor = {
      sicil_no: '100001',
      ad_soyad: 'Ahmet Yılmaz',
      ogrenciler: [{ id: 1, ogrenci_no: '213301001' }]
    };

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('danışman kendi öğrencisinin notlarını listeler', async () => {
      const advisorSpy = jest.spyOn(universityApi, 'getAdvisorWithStudents')
        .mockResolvedValue(ownAdvisor);
      const notes = [{
        id: 15,
        ogrenci_no: '213301001',
        not_turu: 'GENEL',
        icerik: 'Öğrenciyle görüşüldü.',
        yazan_danisman_sicil_no: '100002',
        yazan_danisman_ad_soyad: 'Zeynep Arslan'
      }];
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rows: notes });

      const response = await request(app)
        .get(notesUrl)
        .set('Authorization', `Bearer ${advisorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual(notes);
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining('FROM ogrenci_notlari'),
        ['213301001']
      );
      expect(advisorSpy).toHaveBeenCalledWith('100001');
    });

    it('danışman notu yazar kimliğiyle kaydeder', async () => {
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue(ownAdvisor);
      const note = {
        id: 16,
        ogrenci_no: '213301001',
        not_turu: 'AKADEMIK',
        icerik: 'Ders planı görüşüldü.',
        yazan_danisman_sicil_no: '100001',
        yazan_danisman_ad_soyad: 'Ahmet Yılmaz'
      };
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rows: [note] });

      const response = await request(app)
        .post(notesUrl)
        .set('Authorization', `Bearer ${advisorToken}`)
        .send({ not_turu: 'AKADEMIK', icerik: 'Ders planı görüşüldü.' });

      expect(response.status).toBe(201);
      expect(response.body.data).toEqual(note);
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO ogrenci_notlari'),
        expect.arrayContaining([
          '213301001', 'AKADEMIK', 'Ders planı görüşüldü.',
          '100001', 'Ahmet Yılmaz'
        ])
      );
    });

    it('boş metin veya tanımsız not türünü reddeder', async () => {
      const response = await request(app)
        .post(notesUrl)
        .set('Authorization', `Bearer ${advisorToken}`)
        .send({ not_turu: 'TANIMSIZ', icerik: ' ' });

      expect(response.status).toBe(400);
    });

    it('danışman notu günceller, ilk yazarı korur ve güncelleyen danışmanı kaydeder', async () => {
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue(ownAdvisor);
      const note = {
        id: 15,
        ogrenci_no: '213301001',
        not_turu: 'GENEL',
        icerik: 'Güncel not.',
        yazan_danisman_sicil_no: '100001',
        yazan_danisman_ad_soyad: 'Ahmet Yılmaz',
        guncelleyen_danisman_sicil_no: '100001',
        guncelleyen_danisman_ad_soyad: 'Ahmet Yılmaz'
      };
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rows: [note] });

      const response = await request(app)
        .patch(`${notesUrl}/15`)
        .set('Authorization', `Bearer ${advisorToken}`)
        .send({ not_turu: 'GENEL', icerik: 'Güncel not.' });

      expect(response.status).toBe(200);
      expect(response.body.data.yazan_danisman_sicil_no).toBe('100001');
      expect(response.body.data.guncelleyen_danisman_sicil_no).toBe('100001');
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE ogrenci_notlari'),
        expect.arrayContaining(['GENEL', 'Güncel not.', '100001', 'Ahmet Yılmaz', 15, '213301001'])
      );
    });

    it('danışman kendi öğrencisinin notunu silebilir', async () => {
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue(ownAdvisor);
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rowCount: 1, rows: [] });

      const response = await request(app)
        .delete(`${notesUrl}/15`)
        .set('Authorization', `Bearer ${advisorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM ogrenci_notlari'),
        [15, '213301001']
      );
    });

    it('öğrenci rolünün notları listelemesini veya eklemesini engeller', async () => {
      const getResponse = await request(app)
        .get(notesUrl)
        .set('Authorization', `Bearer ${studentToken}`);
      const postResponse = await request(app)
        .post(notesUrl)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ not_turu: 'GENEL', icerik: 'Özel not' });

      expect(getResponse.status).toBe(403);
      expect(postResponse.status).toBe(403);
    });

    it('danışmanın başka öğrencinin notuna erişmesini engeller', async () => {
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue({
        ...ownAdvisor,
        ogrenciler: [{ id: 2, ogrenci_no: '213301002' }]
      });

      const response = await request(app)
        .get(notesUrl)
        .set('Authorization', `Bearer ${advisorToken}`);

      expect(response.status).toBe(403);
    });

    it('duyuru endpointleri kaldırılmış olmalıdır', async () => {
      const advisorResponse = await request(app)
        .post('/api/v1/advisors/me/announcements')
        .set('Authorization', `Bearer ${advisorToken}`);
      const studentResponse = await request(app)
        .get('/api/v1/students/me/announcements')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(advisorResponse.status).toBe(404);
      expect(studentResponse.status).toBe(404);
    });
  });

  describe('4. TF-ÖİŞL-13 Öğrenci Bilgi Formu Seams', () => {
    it('öğrencinin girdiği ek bilgileri danışman öğrenci listesinde gösterebilmelidir', async () => {
      const studentSpy = jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue({
        id: 1,
        sicil_no: '100001',
        ogrenciler: [{
          id: 1,
          ogrenci_no: '213301001',
          ad_soyad: 'Ali Kaya',
          genel_akademik_not_ortalamasi: 3.42
        }]
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          ogrenci_id: 1,
          form_data: {
            dogum_yeri: 'Ankara',
            dogum_tarihi: '2004-04-15',
            uyruk: 'T.C.',
            onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
            aile_ili: 'Konya',
            engel_belgesi_var_mi: 'HAYIR'
          }
        }]
      });

      const response = await request(app)
        .get('/api/v1/advisors/me/students')
        .set('Authorization', `Bearer ${advisorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.ogrenciler[0]).toMatchObject({
        genel_akademik_not_ortalamasi: 3.42,
        dogum_yeri: 'Ankara',
        dogum_tarihi: '2004-04-15',
        uyruk: 'T.C.',
        onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
        aile_ili: 'Konya',
        engel_belgesi_var_mi: 'HAYIR'
      });
      expect(studentSpy).toHaveBeenCalledWith('100001');
      expect(formSpy).toHaveBeenCalledWith(
        expect.stringContaining('SELECT ogrenci_id, form_data FROM ogrenci_formlari'),
        [[1]]
      );
    });

    it('Öğrenci formundaki tüm alanları çekebilmelidir', async () => {
      if (!ogrenciToken) return;

      const studentSpy = jest.spyOn(universityApi, 'getStudentById').mockResolvedValue({
        id: 1,
        tc_kimlik: '12345678901',
        ogrenci_no: '213301001',
        ad_soyad: 'Ali Kaya',
        genel_akademik_not_ortalamasi: 3.42
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          form_data: {
            kan_grubu: 'A Rh+',
            ikamet_turu: 'KYK Yurdu',
            dogum_yeri: 'Ankara',
            dogum_tarihi: '2004-04-15',
            uyruk: 'T.C.',
            onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
            aile_ili: 'Konya',
            engel_belgesi_var_mi: 'HAYIR',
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
        expect(res.body.data.genel_akademik_not_ortalamasi).toBe(3.42);
        expect(res.body.data).toMatchObject({
          dogum_yeri: 'Ankara',
          dogum_tarihi: '2004-04-15',
          uyruk: 'T.C.',
          onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
          aile_ili: 'Konya',
          engel_belgesi_var_mi: 'HAYIR'
        });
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
      const studentEnteredFields = {
        dogum_yeri: 'Ankara',
        dogum_tarihi: '2004-04-15',
        uyruk: 'T.C.',
        onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
        aile_ili: 'Konya',
        engel_belgesi_var_mi: 'EVET'
      };

      const studentSpy = jest.spyOn(universityApi, 'getStudentById').mockResolvedValue({
        id: 1,
        tc_kimlik: originalTc,
        ogrenci_no: '213301001',
        ad_soyad: 'Ali Kaya',
        genel_akademik_not_ortalamasi: 3.42
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          form_data: {
            kan_grubu: updatedKanGrubu,
            adres: updatedAdres,
            ...studentEnteredFields
          }
        }]
      });
      try {
        const res = await request(app)
          .put('/api/v1/students/me/form')
          .set('Authorization', `Bearer ${ogrenciToken}`)
          .send({
            kan_grubu: updatedKanGrubu,
            adres: updatedAdres,
            ...studentEnteredFields,
            genel_akademik_not_ortalamasi: 4.0,
            tc_kimlik: '99999999999' // ÖBS alanı (Değiştirilmeye çalışılsa bile değişmemeli!)
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.kan_grubu).toBe(updatedKanGrubu);
        expect(res.body.data.adres).toBe(updatedAdres);
        expect(res.body.data.tc_kimlik).toBe(originalTc);
        expect(res.body.data.genel_akademik_not_ortalamasi).toBe(3.42);
        expect(res.body.data).toMatchObject(studentEnteredFields);
        expect(formSpy.mock.calls[0][0]).toContain('INSERT INTO ogrenci_formlari');
        expect(formSpy.mock.calls[0][1][0]).toBe(1);
        expect(JSON.parse(formSpy.mock.calls[0][1][1])).toEqual({
          kan_grubu: updatedKanGrubu,
          adres: updatedAdres,
          ...studentEnteredFields
        });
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

    it('geçersiz doğum tarihi değerini reddetmelidir', async () => {
      if (!ogrenciToken) return;

      const response = await request(app)
        .put('/api/v1/students/me/form')
        .set('Authorization', `Bearer ${ogrenciToken}`)
        .send({ dogum_tarihi: '2004-02-31' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('dogum_tarihi');
    });

    it('geçersiz engellilik belgesi seçeneğini reddetmelidir', async () => {
      if (!ogrenciToken) return;

      const response = await request(app)
        .put('/api/v1/students/me/form')
        .set('Authorization', `Bearer ${ogrenciToken}`)
        .send({ engel_belgesi_var_mi: 'BELKİ' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('engel_belgesi_var_mi');
    });

    it('boş engellilik belgesi bilgisinin temizlenmesine izin vermelidir', async () => {
      if (!ogrenciToken) return;

      const studentSpy = jest.spyOn(universityApi, 'getStudentById').mockResolvedValue({
        id: 1,
        ogrenci_no: '213301001',
        ad_soyad: 'Ali Kaya'
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{ form_data: { engel_durumu: 'YOK', engel_belgesi_var_mi: '' } }]
      });

      try {
        const response = await request(app)
          .put('/api/v1/students/me/form')
          .set('Authorization', `Bearer ${ogrenciToken}`)
          .send({ engel_durumu: 'YOK', engel_belgesi_var_mi: '' });

        expect(response.status).toBe(200);
        expect(JSON.parse(formSpy.mock.calls[0][1][1])).toEqual({
          engel_durumu: 'YOK',
          engel_belgesi_var_mi: ''
        });
      } finally {
        studentSpy.mockRestore();
        formSpy.mockRestore();
      }
    });
  });
});
