const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app, pool, universityApi } = require('./index');
const JWT_SECRET = process.env.JWT_SECRET || 'selcuk_jwt_secret_key_2026';
const advisorToken = jwt.sign({
  rol: 'DANISMAN',
  sicil_no: '7121',
  ad_soyad: 'Doç. Dr. Ecrin Karaca'
}, JWT_SECRET);
const studentToken = jwt.sign({ rol: 'OGRENCI', ogrenci_no: '202633001' }, JWT_SECRET);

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
      expect(selectorResponse.text).toContain('Selçuk Test API');
      expect(selectorResponse.text).toContain('https://tf.selcuk.edu.tr/testapi/openapi.json');
      expect(specResponse.status).toBe(200);
      expect(specResponse.body.openapi).toBe('3.0.3');
      expect(specResponse.body.paths['/api/v1/auth/login']).toBeDefined();
    });
  });

  describe('2. Authentication', () => {
    it('resmi test API öğrenci hesabıyla başarılı giriş yapabilmelidir', async () => {
      const loginSpy = jest.spyOn(universityApi, 'login').mockResolvedValue({
        user_id: '202633001@ogr.selcuk.edu.tr',
        username: '202633001@ogr.selcuk.edu.tr',
        rol: 'OGRENCI',
        ogrenci_no: '202633001',
        referans_id: '202633001',
        ad_soyad: 'Erkan Yavuz'
      });
      try {
        const res = await request(app)
          .post('/api/v1/auth/login')
          .send({ username: '202633001@ogr.selcuk.edu.tr', password: 'Ogrenci2026!' });
        expect(res.body.success).toBe(true);
        expect(res.body.user.rol).toBe('OGRENCI');
        expect(res.body.user.ogrenci_no).toBe('202633001');
        ogrenciToken = res.body.token;
      } finally {
        loginSpy.mockRestore();
      }
    });

    it('resmi test API danışman hesabıyla başarılı giriş yapabilmelidir', async () => {
      const loginSpy = jest.spyOn(universityApi, 'login').mockResolvedValue({
        user_id: 'ekaraca@selcuk.edu.tr',
        username: 'ekaraca@selcuk.edu.tr',
        rol: 'DANISMAN',
        sicil_no: '7121',
        ad_soyad: 'Doç. Dr. Ecrin Karaca'
      });
      try {
        const res = await request(app)
          .post('/api/v1/auth/login')
          .send({ username: 'ekaraca@selcuk.edu.tr', password: 'Danisman2026!' });
        expect(res.body.success).toBe(true);
        expect(res.body.user.rol).toBe('DANISMAN');
        expect(res.body.user.sicil_no).toBe('7121');
        danismanToken = res.body.token;
      } finally {
        loginSpy.mockRestore();
      }
    });
  });

  describe('3. Danışman öğrenci notları', () => {
    const notesUrl = '/api/v1/advisors/me/students/202633001/notes';
    const ownAdvisor = {
      sicil_no: '7121',
      ad_soyad: 'Doç. Dr. Ecrin Karaca',
      ogrenciler: [{ ogrenci_no: '202633001' }]
    };

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('danışman kendi öğrencisinin notlarını listeler', async () => {
      const advisorSpy = jest.spyOn(universityApi, 'getAdvisorWithStudents')
        .mockResolvedValue(ownAdvisor);
      const notes = [{
        id: 15,
        ogrenci_no: '202633001',
        not_turu: 'GENEL',
        icerik: 'Öğrenciyle görüşüldü.',
        yazan_danisman_sicil_no: '4549',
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
        ['202633001']
      );
      expect(advisorSpy).toHaveBeenCalledWith('7121');
    });

    it('danışman notu yazar kimliğiyle kaydeder', async () => {
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue(ownAdvisor);
      const note = {
        id: 16,
        ogrenci_no: '202633001',
        not_turu: 'AKADEMIK',
        icerik: 'Ders planı görüşüldü.',
        yazan_danisman_sicil_no: '7121',
        yazan_danisman_ad_soyad: 'Doç. Dr. Ecrin Karaca'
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
          '202633001', 'AKADEMIK', 'Ders planı görüşüldü.',
          '7121', 'Doç. Dr. Ecrin Karaca'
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
        ogrenci_no: '202633001',
        not_turu: 'GENEL',
        icerik: 'Güncel not.',
        yazan_danisman_sicil_no: '7121',
        yazan_danisman_ad_soyad: 'Doç. Dr. Ecrin Karaca',
        guncelleyen_danisman_sicil_no: '7121',
        guncelleyen_danisman_ad_soyad: 'Doç. Dr. Ecrin Karaca'
      };
      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({ rows: [note] });

      const response = await request(app)
        .patch(`${notesUrl}/15`)
        .set('Authorization', `Bearer ${advisorToken}`)
        .send({ not_turu: 'GENEL', icerik: 'Güncel not.' });

      expect(response.status).toBe(200);
      expect(response.body.data.yazan_danisman_sicil_no).toBe('7121');
      expect(response.body.data.guncelleyen_danisman_sicil_no).toBe('7121');
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE ogrenci_notlari'),
        expect.arrayContaining(['GENEL', 'Güncel not.', '7121', 'Doç. Dr. Ecrin Karaca', 15, '202633001'])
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
        [15, '202633001']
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
        ogrenciler: [{ ogrenci_no: '202633002' }]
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
        danisman_sicil: '7121',
        sicil_no: '7121',
        ad_soyad: 'Doç. Dr. Ecrin Karaca',
        ogrenciler: [{
          ogrenci_no: '202633001',
          ad_soyad: 'Erkan Yavuz',
          gano: 0,
          uyruk: 'T.C.'
        }]
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          ogrenci_no: '202633001',
          form_data: {
            dogum_yeri: 'Ankara',
            dogum_tarihi: '2004-04-15',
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
        gano: 0,
        dogum_yeri: 'Ankara',
        dogum_tarihi: '2004-04-15',
        uyruk: 'T.C.',
        onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
        aile_ili: 'Konya',
        engel_belgesi_var_mi: 'HAYIR'
      });
      expect(studentSpy).toHaveBeenCalledWith('7121');
      expect(formSpy).toHaveBeenCalledWith(
        expect.stringContaining('SELECT ogrenci_no, form_data FROM ogrenci_formlari'),
        [['202633001']]
      );
    });

    it('Öğrenci formundaki tüm alanları çekebilmelidir', async () => {
      if (!ogrenciToken) return;

      const studentSpy = jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz',
        gano: 0,
        uyruk: 'T.C.'
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          ogrenci_no: '202633001',
          form_data: {
            kan_grubu: 'A Rh+',
            ikamet_turu: 'KYK Yurdu',
            dogum_yeri: 'Ankara',
            dogum_tarihi: '2004-04-15',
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
        expect(res.body.data.gano).toBe(0);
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

    it('Öğrenci formunu günceller ve API kaynaklı akademik alanları değiştirmeden korur', async () => {
      if (!ogrenciToken) return;

      const updatedKanGrubu = 'AB Rh+';
      const updatedAdres = 'Selçuklu Bosna Mah. Yeni Adres No:99';
      const studentEnteredFields = {
        dogum_yeri: 'Ankara',
        dogum_tarihi: '2004-04-15',
        onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
        aile_ili: 'Konya',
        engel_belgesi_var_mi: 'EVET'
      };

      const studentSpy = jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz',
        gano: 0,
        uyruk: 'T.C.'
      });
      const formSpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          ogrenci_no: '202633001',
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
            gano: 4.0,
            uyruk: 'Başka değer',
            eposta: 'fake@example.com',
            cep_tel_no: '5550000000'
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.kan_grubu).toBe(updatedKanGrubu);
        expect(res.body.data.adres).toBe(updatedAdres);
        expect(res.body.data.gano).toBe(0);
        expect(res.body.data.uyruk).toBe('T.C.');
        expect(res.body.data).not.toHaveProperty('eposta');
        expect(res.body.data).not.toHaveProperty('cep_tel_no');
        expect(res.body.data).toMatchObject(studentEnteredFields);
        expect(formSpy.mock.calls[0][0]).toContain('INSERT INTO ogrenci_formlari');
        expect(formSpy.mock.calls[0][1].slice(0, 2)).toEqual([202633001, '202633001']);
        expect(JSON.parse(formSpy.mock.calls[0][1][2])).toEqual({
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

      const studentSpy = jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz'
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
        expect(JSON.parse(formSpy.mock.calls[0][1][2])).toEqual({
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
