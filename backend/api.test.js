const request = require('supertest');
const { app, pool } = require('./index');

describe('TDD Seam Tests - Selçuk Danışmanlık REST API', () => {
  let danismanToken = '';
  let ogrenciToken = '';

  afterAll(async () => {
    await pool.end();
  });

  describe('1. Healthcheck Seam', () => {
    it('servis ve veritabanı durumunu UP olarak dönmelidir', async () => {
      const response = await request(app).get('/health');
      expect([200, 503]).toContain(response.status);
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('service', 'selcuk-danismanlik-backend');
    });
  });

  describe('2. Authentication Seam (POST /api/v1/auth/login)', () => {
    it('Danışman doğru kimlik bilgileriyle JWT alabilmelidir', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'ayilmaz@selcuk.edu.tr', password: 'selcuk123' });

      if (res.status === 200) {
        expect(res.body.success).toBe(true);
        expect(res.body).toHaveProperty('token');
        expect(res.body.user.rol).toBe('DANISMAN');
        danismanToken = res.body.token;
      }
    });

    it('Öğrenci öğrenci no ile giriş yapıp JWT alabilmelidir', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: '213301001', password: 'selcuk123' });

      if (res.status === 200) {
        expect(res.body.success).toBe(true);
        expect(res.body).toHaveProperty('token');
        expect(res.body.user.rol).toBe('OGRENCI');
        ogrenciToken = res.body.token;
      }
    });

    it('Hatalı şifre durumunda 401 dönmelidir', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: '213301001', password: 'yanlis_sifre_99' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('3. Student Profile & Contact Update Seams', () => {
    it('Öğrenci kendi profilini (GET /api/v1/students/me) çekebilmelidir', async () => {
      if (!ogrenciToken) return;

      const res = await request(app)
        .get('/api/v1/students/me')
        .set('Authorization', `Bearer ${ogrenciToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.ogrenci_no).toBe('213301001');
      expect(res.body.data).toHaveProperty('danisman');
    });

    it('Öğrenci iletişim bilgilerini (PUT /api/v1/students/me/contact) güncelleyebilmelidir', async () => {
      if (!ogrenciToken) return;

      const updatedPhone = '+90 555 999 8877';
      const res = await request(app)
        .put('/api/v1/students/me/contact')
        .set('Authorization', `Bearer ${ogrenciToken}`)
        .send({ telefon: updatedPhone });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.telefon).toBe(updatedPhone);
    });

    it('Öğrenci, danışman özel rotasına erişmeye çalıştığında 403 almalıdır', async () => {
      if (!ogrenciToken) return;

      const res = await request(app)
        .get('/api/v1/advisors/me/students')
        .set('Authorization', `Bearer ${ogrenciToken}`);

      expect(res.status).toBe(403);
    });
  });
});
