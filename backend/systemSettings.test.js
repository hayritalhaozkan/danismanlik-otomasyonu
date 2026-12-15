const request = require('supertest');
const jwt = require('jsonwebtoken');
const { app, pool, universityApi } = require('./index');
const { config } = require('./config');

const JWT_SECRET = process.env.JWT_SECRET;
const deptHeadToken = jwt.sign({
  rol: 'BOLUM_BASKANI',
  is_department_head: true,
  is_advisor: true,
  baskan_birimkod: '3301',
  eposta: 'oekinci@selcuk.edu.tr',
  ad_soyad: 'Prof. Dr. Onur Ekinci'
}, JWT_SECRET);
const advisorToken = jwt.sign({
  rol: 'DANISMAN',
  is_advisor: true,
  eposta: 'ekaraca@selcuk.edu.tr',
  ad_soyad: 'Doç. Dr. Ecrin Karaca'
}, JWT_SECRET);

describe('Sistem Veri API Ayarları (Bölüm Başkanı)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = originalFetch;
    universityApi.setDataBaseUrl(config.universityApiBaseUrl);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('bölüm başkanı dışındaki rollerin erişimini 403 ile engeller', async () => {
    const res = await request(app)
      .get('/api/v1/department-head/system-settings')
      .set('Authorization', `Bearer ${advisorToken}`);

    expect(res.status).toBe(403);
  });

  it('bölüm başkanı mevcut Veri API ve sabit Login API ayarlarını görebilir', async () => {
    jest.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .get('/api/v1/department-head/system-settings')
      .set('Authorization', `Bearer ${deptHeadToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      data_api_url: config.universityApiBaseUrl,
      default_data_api_url: config.universityApiBaseUrl,
      auth_api_url: config.universityAuthApiBaseUrl,
      is_custom: false
    });
  });

  it('bağlantı testi başarısız olan Veri API adresinin kaydedilmesine izin vermez', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503
    });
    const querySpy = jest.spyOn(pool, 'query');

    const res = await request(app)
      .put('/api/v1/department-head/system-settings/data-api-url')
      .set('Authorization', `Bearer ${deptHeadToken}`)
      .send({ data_api_url: 'https://bozuk.selcuk.edu.tr/api' });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('HTTP 503');
    expect(querySpy).not.toHaveBeenCalled();
    expect(universityApi.getDataBaseUrl()).toBe(config.universityApiBaseUrl);
  });

  it('bağlantı testini geçen Veri API adresini kaydeder, anında etkinleştirir ve Login API adresini değiştirmez', async () => {
    const newDataUrl = 'https://yeni-veri.selcuk.edu.tr/api';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ bolumler: [{ birimkod: '3301', bolum: 'Bilgisayar Mühendisliği' }] })
    });

    const querySpy = jest.spyOn(pool, 'query')
      .mockResolvedValueOnce({ rowCount: 1, rows: [] }) // upsert
      .mockResolvedValueOnce({
        rows: [{
          university_data_api_url: newDataUrl,
          guncelleyen_ad_soyad: 'Prof. Dr. Onur Ekinci',
          guncellenme_tarihi: '2026-12-15T22:00:00.000Z'
        }]
      });

    const res = await request(app)
      .put('/api/v1/department-head/system-settings/data-api-url')
      .set('Authorization', `Bearer ${deptHeadToken}`)
      .send({ data_api_url: `${newDataUrl}/` });

    expect(res.status).toBe(200);
    expect(res.body.data.data_api_url).toBe(newDataUrl);
    expect(res.body.data.is_custom).toBe(true);
    expect(universityApi.getDataBaseUrl()).toBe(newDataUrl);
    expect(universityApi.getAuthBaseUrl()).toBe(config.universityAuthApiBaseUrl);
    expect(querySpy.mock.calls[0][0]).toContain('INSERT INTO sistem_ayarlari');
  });

  it('bölüm başkanı Veri API adresini varsayılan (.env) değere sıfırlayabilir', async () => {
    universityApi.setDataBaseUrl('https://ozel.selcuk.edu.tr/api');
    jest.spyOn(pool, 'query')
      .mockResolvedValueOnce({ rowCount: 1, rows: [] })
      .mockResolvedValueOnce({
        rows: [{
          university_data_api_url: null,
          guncelleyen_ad_soyad: 'Prof. Dr. Onur Ekinci',
          guncellenme_tarihi: '2026-12-15T22:05:00.000Z'
        }]
      });

    const res = await request(app)
      .post('/api/v1/department-head/system-settings/reset-data-api-url')
      .set('Authorization', `Bearer ${deptHeadToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.data_api_url).toBe(config.universityApiBaseUrl);
    expect(res.body.data.is_custom).toBe(false);
    expect(universityApi.getDataBaseUrl()).toBe(config.universityApiBaseUrl);
  });
});
