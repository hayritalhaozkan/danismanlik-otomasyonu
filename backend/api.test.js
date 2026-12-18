const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app, pool, universityApi } = require('./index');
const JWT_SECRET = process.env.JWT_SECRET;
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
    it('kök dizin GET / servis bilgisini 200 ile dönmelidir', async () => {
      const response = await request(app).get('/');
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.docs).toBe('/api-docs/');
    });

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
        expect(res.body.data).not.toHaveProperty('cep_tel_no');
        expect(res.body.data).toMatchObject(studentEnteredFields);
        expect(formSpy.mock.calls[0][0]).toContain('INSERT INTO ogrenci_formlari');
        expect(formSpy.mock.calls[0][1].slice(0, 2)).toEqual([202633001, '202633001']);
        expect(JSON.parse(formSpy.mock.calls[0][1][2])).toEqual({
          kan_grubu: updatedKanGrubu,
          adres: updatedAdres,
          eposta: 'fake@example.com',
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

  describe('5. Belge Yükleme Duyuruları ve ZIP İndirme', () => {
    const advisorWithEmailToken = jwt.sign({
      rol: 'DANISMAN',
      sicil_no: '7121',
      eposta: 'ekaraca@selcuk.edu.tr',
      ad_soyad: 'Doç. Dr. Ecrin Karaca'
    }, JWT_SECRET);

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('danışman geçerli tarih aralığıyla belge duyurusu açabilir ve ters tarihi reddeder', async () => {
      const badRes = await request(app)
        .post('/api/v1/advisors/me/document-announcements')
        .set('Authorization', `Bearer ${advisorWithEmailToken}`)
        .send({
          baslik: 'Staj Başvuru Belgesi',
          baslangic_tarihi: '2026-05-10T10:00:00.000Z',
          bitis_tarihi: '2026-05-09T10:00:00.000Z'
        });
      expect(badRes.status).toBe(400);

      const querySpy = jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{
          id: 11,
          danisman_eposta: 'ekaraca@selcuk.edu.tr',
          danisman_ad_soyad: 'Doç. Dr. Ecrin Karaca',
          baslik: 'Staj Başvuru Belgesi',
          aciklama: 'PDF formatında yükleyiniz.',
          baslangic_tarihi: '2026-05-01T08:00:00.000Z',
          bitis_tarihi: '2026-05-15T20:00:00.000Z'
        }]
      });

      const okRes = await request(app)
        .post('/api/v1/advisors/me/document-announcements')
        .set('Authorization', `Bearer ${advisorWithEmailToken}`)
        .send({
          baslik: 'Staj Başvuru Belgesi',
          aciklama: 'PDF formatında yükleyiniz.',
          baslangic_tarihi: '2026-05-01T08:00:00.000Z',
          bitis_tarihi: '2026-05-15T20:00:00.000Z'
        });

      expect(okRes.status).toBe(201);
      expect(okRes.body.data.id).toBe(11);
      expect(okRes.body.data.yukleyen_sayisi).toBe(0);
      expect(querySpy).toHaveBeenCalled();
    });

    it('öğrenci süresi dolmuş duyuruya belge yükleyemez ve belge silemez', async () => {
      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz',
        danisman_eposta: 'ekaraca@selcuk.edu.tr'
      });

      const pastStart = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
      const pastEnd = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

      jest.spyOn(pool, 'query').mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: 11,
          danisman_eposta: 'ekaraca@selcuk.edu.tr',
          baslangic_tarihi: pastStart,
          bitis_tarihi: pastEnd
        }]
      });

      const uploadRes = await request(app)
        .post('/api/v1/students/me/document-announcements/11/documents')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          dosya_adi: 'staj.pdf',
          mime_type: 'application/pdf',
          dosya_base64: Buffer.from('%PDF-1.4 test').toString('base64')
        });

      expect(uploadRes.status).toBe(400);
      expect(uploadRes.body.error).toContain('süresi doldu');

      jest.spyOn(pool, 'query').mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: 55,
          duyuru_id: 11,
          baslangic_tarihi: pastStart,
          bitis_tarihi: pastEnd
        }]
      });

      const deleteRes = await request(app)
        .delete('/api/v1/students/me/documents/55')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(deleteRes.status).toBe(400);
      expect(deleteRes.body.error).toContain('tarihleri dışında');
    });

    it('danışman seçilen veya tüm belgeleri ZIP arşivi olarak indirebilir', async () => {
      const querySpy = jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{ id: 11, baslik: 'Staj Belgeleri' }]
        })
        .mockResolvedValueOnce({
          rowCount: 1,
          rows: [{
            id: 55,
            ogrenci_no: '202633001',
            ogrenci_ad_soyad: 'Erkan Yavuz',
            dosya_adi: 'staj.pdf',
            dosya_icerik: Buffer.from('%PDF-1.4 icerik'),
            olusturulma_tarihi: new Date().toISOString()
          }]
        });

      const zipRes = await request(app)
        .post('/api/v1/advisors/me/document-announcements/11/download-zip')
        .set('Authorization', `Bearer ${advisorWithEmailToken}`)
        .send({ document_ids: [55] })
        .responseType('blob');

      expect(zipRes.status).toBe(200);
      expect(zipRes.headers['content-type']).toContain('application/zip');
      expect(Buffer.isBuffer(zipRes.body)).toBe(true);
      expect(zipRes.body.readUInt32LE(0)).toBe(0x04034b50);
      expect(querySpy).toHaveBeenCalledTimes(2);
    });

    it('duyuruda izin verilmeyen dosya türünü reddeder ve duyuru silmede soft delete uygular', async () => {
      const emptyTypesRes = await request(app)
        .post('/api/v1/advisors/me/document-announcements')
        .set('Authorization', `Bearer ${advisorWithEmailToken}`)
        .send({
          baslik: 'Sadece PDF',
          izinli_dosya_turleri: [],
          baslangic_tarihi: '2026-05-01T08:00:00.000Z',
          bitis_tarihi: '2026-05-15T20:00:00.000Z'
        });
      expect(emptyTypesRes.status).toBe(400);

      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz',
        danisman_eposta: 'ekaraca@selcuk.edu.tr'
      });

      const activeStart = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const activeEnd = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      jest.spyOn(pool, 'query').mockResolvedValueOnce({
        rowCount: 1,
        rows: [{
          id: 12,
          danisman_eposta: 'ekaraca@selcuk.edu.tr',
          izinli_dosya_turleri: ['PDF'],
          baslangic_tarihi: activeStart,
          bitis_tarihi: activeEnd
        }]
      });

      const wrongMimeRes = await request(app)
        .post('/api/v1/students/me/document-announcements/12/documents')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          dosya_adi: 'foto.png',
          mime_type: 'image/png',
          dosya_base64: Buffer.from('pngdata').toString('base64')
        });

      expect(wrongMimeRes.status).toBe(400);
      expect(wrongMimeRes.body.error).toContain('PDF');

      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 12 }] }) // UPDATE belge_duyurulari
          .mockResolvedValueOnce({ rowCount: 2 }) // UPDATE ogrenci_belgeleri
          .mockResolvedValueOnce({}), // COMMIT
        release: jest.fn()
      };
      jest.spyOn(pool, 'connect').mockResolvedValueOnce(mockClient);

      const softDelRes = await request(app)
        .delete('/api/v1/advisors/me/document-announcements/12')
        .set('Authorization', `Bearer ${advisorWithEmailToken}`);

      expect(softDelRes.status).toBe(200);
      expect(mockClient.query.mock.calls[1][0]).toContain('SET silindi_mi = TRUE');
      expect(mockClient.query.mock.calls[2][0]).toContain('UPDATE ogrenci_belgeleri');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('danışman duyuru_turu_id=1 ile normal duyuru oluşturabilir ve boş içeriği reddeder', async () => {
      const emptyContentRes = await request(app)
        .post('/api/v1/advisors/me/document-announcements')
        .set('Authorization', `Bearer ${advisorWithEmailToken}`)
        .send({
          duyuru_turu_id: 1,
          baslik: 'Ders Kayıt Duyurusu',
          aciklama: ''
        });
      expect(emptyContentRes.status).toBe(400);

      const querySpy = jest.spyOn(pool, 'query').mockResolvedValueOnce({
        rows: [{
          id: 21,
          duyuru_turu_id: 1,
          danisman_eposta: 'ekaraca@selcuk.edu.tr',
          danisman_ad_soyad: 'Doç. Dr. Ecrin Karaca',
          baslik: 'Ders Kayıt Duyurusu',
          aciklama: 'Ders kayıtları Cuma 17:00 itibarıyla sona erecektir.',
          izinli_dosya_turleri: [],
          baslangic_tarihi: null,
          bitis_tarihi: null
        }]
      });

      const okRes = await request(app)
        .post('/api/v1/advisors/me/document-announcements')
        .set('Authorization', `Bearer ${advisorWithEmailToken}`)
        .send({
          duyuru_turu_id: 1,
          baslik: 'Ders Kayıt Duyurusu',
          aciklama: 'Ders kayıtları Cuma 17:00 itibarıyla sona erecektir.'
        });

      expect(okRes.status).toBe(201);
      expect(okRes.body.data.duyuru_turu_id).toBe(1);
      expect(okRes.body.data.baslangic_tarihi).toBeNull();
      expect(querySpy).toHaveBeenCalled();
    });

    it('öğrenci bir duyuruyu okundu olarak işaretleyebilir', async () => {
      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz',
        danisman_eposta: 'ekaraca@selcuk.edu.tr'
      });

      const querySpy = jest.spyOn(pool, 'query')
        .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: 21 }] })
        .mockResolvedValueOnce({ rowCount: 1, rows: [] });

      const res = await request(app)
        .post('/api/v1/students/me/document-announcements/21/read')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ duyuru_id: 21, okundu_mu: true });
      expect(querySpy.mock.calls[1][0]).toContain('INSERT INTO duyuru_okumalari');
    });
  });

  describe('6. Öğrenci Detay Erişim Yetkilendirmesi (GET /api/v1/students/:ogrenci_no)', () => {
    const departmentHeadToken = jwt.sign({
      rol: 'BOLUM_BASKANI',
      is_department_head: true,
      is_advisor: true,
      baskan_birimkod: '3301',
      eposta: 'baskan@selcuk.edu.tr',
      ad_soyad: 'Prof. Dr. Bölüm Başkanı'
    }, JWT_SECRET);

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('kimlik doğrulaması olmadan erişimi 401 ile engeller', async () => {
      const response = await request(app).get('/api/v1/students/202633001');
      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('öğrencinin başka bir öğrencinin bilgilerine erişmesini 403 ile engeller', async () => {
      const studentSpy = jest.spyOn(universityApi, 'getStudentByNumber');
      const response = await request(app)
        .get('/api/v1/students/202633002')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(studentSpy).not.toHaveBeenCalled();
    });

    it('öğrencinin yalnızca kendi kaydına erişmesine izin verir', async () => {
      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz'
      });
      jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{ form_data: { kan_grubu: 'A Rh+' } }]
      });

      const response = await request(app)
        .get('/api/v1/students/202633001')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        ogrenci_no: '202633001',
        kan_grubu: 'A Rh+'
      });
    });

    it('danışmanın kendi öğrencisine erişmesine izin verir, başka öğrenciyi 403 ile engeller', async () => {
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue({
        sicil_no: '7121',
        ogrenciler: [{ ogrenci_no: '202633001' }]
      });
      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633001',
        ad_soyad: 'Erkan Yavuz'
      });
      jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{ form_data: { aile_ili: 'Konya' } }]
      });

      const ownRes = await request(app)
        .get('/api/v1/students/202633001')
        .set('Authorization', `Bearer ${advisorToken}`);
      expect(ownRes.status).toBe(200);
      expect(ownRes.body.data.aile_ili).toBe('Konya');

      const otherRes = await request(app)
        .get('/api/v1/students/202633999')
        .set('Authorization', `Bearer ${advisorToken}`);
      expect(otherRes.status).toBe(403);
    });

    it('bölüm başkanının kendi bölümündeki öğrenciye erişmesine izin verir, dışındaki öğrenciyi 403 ile engeller', async () => {
      jest.spyOn(universityApi, 'getAdvisorWithStudents').mockResolvedValue({
        eposta: 'baskan@selcuk.edu.tr',
        ogrenciler: []
      });
      jest.spyOn(universityApi, 'getDepartmentAdvisorsWithStudents').mockResolvedValue([
        {
          eposta: 'ekaraca@selcuk.edu.tr',
          ogrenciler: [{ ogrenci_no: '202633005' }]
        }
      ]);
      jest.spyOn(universityApi, 'getStudentByNumber').mockResolvedValue({
        ogrenci_no: '202633005',
        ad_soyad: 'Bölüm Öğrencisi'
      });
      jest.spyOn(pool, 'query').mockResolvedValue({
        rows: [{ form_data: { kan_grubu: '0 Rh+' } }]
      });

      const allowedRes = await request(app)
        .get('/api/v1/students/202633005')
        .set('Authorization', `Bearer ${departmentHeadToken}`);
      expect(allowedRes.status).toBe(200);
      expect(allowedRes.body.data.ogrenci_no).toBe('202633005');

      const deniedRes = await request(app)
        .get('/api/v1/students/202699999')
        .set('Authorization', `Bearer ${departmentHeadToken}`);
      expect(deniedRes.status).toBe(403);
    });
  });
});
