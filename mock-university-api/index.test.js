const request = require('supertest');
const { app } = require('./index');

describe('Mock University API sicil ve öğrenci uçları', () => {
  it('danışmanın 6 haneli sicil numarasıyla öğrencilerini döndürür', async () => {
    const response = await request(app)
      .get('/api/v1/advisors/100001/students');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      sicil_no: '100001',
      ad_soyad: 'Ahmet Yılmaz',
      bolum: {
        ad: 'Bilgisayar Mühendisliği',
        kod: 'CENG',
        fakulte: {
          ad: 'Teknoloji Fakültesi',
          kod: 'TEKF'
        }
      }
    });
    expect(response.body.data).not.toHaveProperty('oda_no');
    expect(response.body.data.ogrenciler).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ogrenci_no: '213301001',
          ad_soyad: 'Ali Kaya',
          sinif: 3,
          genel_akademik_not_ortalamasi: 3.42,
          ogretim_turu: 'N.Ö.',
          durum: 'Aktif'
        })
      ])
    );
    expect(response.body.data.ogrenciler[0]).not.toHaveProperty('dogum_yeri_tarihi');
    expect(response.body.data.ogrenciler[0]).not.toHaveProperty('uyruk');
    expect(response.body.data.ogrenciler[0]).not.toHaveProperty('onceki_mezun_okul');
  });

  it('bilinmeyen sicil numarası için 404 döner', async () => {
    const response = await request(app)
      .get('/api/v1/advisors/999999/students');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      error: 'Danışman kaydı bulunamadı.'
    });
  });

  it('öğrenci bilgisini öğrenci numarasıyla döndürür', async () => {
    const response = await request(app)
      .get('/api/v1/students/by-number/213301001');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      ogrenci_no: '213301001',
      ad_soyad: 'Ali Kaya',
      sinif: 3,
      genel_akademik_not_ortalamasi: 3.42,
      ogretim_turu: 'N.Ö.',
      durum: 'Aktif',
      danisman: {
        sicil_no: '100001',
        ad_soyad: 'Ahmet Yılmaz',
        eposta: 'ayilmaz@selcuk.edu.tr'
      },
      akademik_bolum: {
        ad: 'Bilgisayar Mühendisliği',
        kod: 'CENG',
        fakulte: 'Teknoloji Fakültesi'
      }
    });
    expect(response.body.data).not.toHaveProperty('dogum_yeri_tarihi');
    expect(response.body.data).not.toHaveProperty('uyruk');
    expect(response.body.data).not.toHaveProperty('onceki_mezun_okul');
    expect(response.body.data.danisman).not.toHaveProperty('oda_no');
  });
});
