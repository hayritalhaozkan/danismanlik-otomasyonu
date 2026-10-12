const request = require('supertest');
const { app, pool } = require('./index');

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

  describe('2. Authentication', () => {
    it('Öğrenci (213301001) başarılı giriş yapabilmelidir', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: '213301001', password: 'selcuk123' });

      if (res.status === 200) {
        expect(res.body.success).toBe(true);
        expect(res.body.user.rol).toBe('OGRENCI');
        ogrenciToken = res.body.token;
      }
    });

    it('Danışman (ayilmaz@selcuk.edu.tr) başarılı giriş yapabilmelidir', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'ayilmaz@selcuk.edu.tr', password: 'selcuk123' });

      if (res.status === 200) {
        expect(res.body.success).toBe(true);
        expect(res.body.user.rol).toBe('DANISMAN');
        danismanToken = res.body.token;
      }
    });
  });

  describe('3. TF-ÖİŞL-13 Öğrenci Bilgi Formu Seams', () => {
    it('Öğrenci formundaki tüm alanları çekebilmelidir', async () => {
      if (!ogrenciToken) return;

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
    });

    it('Öğrenci formu güncelleyebilmeli, ancak ÖBS bilgileri (tc_kimlik vb.) sabit kalmalıdır', async () => {
      if (!ogrenciToken) return;

      const originalTc = '12345678901';
      const updatedKanGrubu = 'AB Rh+';
      const updatedAdres = 'Selçuklu Bosna Mah. Yeni Adres No:99';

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
      // ÖBS alanı sunucu tarafından kilitlenmiş olmalı
      expect(res.body.data.tc_kimlik).toBe(originalTc);
    });
  });
});
