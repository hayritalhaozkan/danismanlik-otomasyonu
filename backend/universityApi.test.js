const { UniversityApiClient } = require('./universityApi');

describe('UniversityApiClient', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('authenticates a published student account and reads its API profile', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          eposta: '202633001@ogr.selcuk.edu.tr',
          dogrulandi: true
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ogrenci_no: '202633001',
          ad_soyad: 'Erkan Yavuz',
          fakulte: 'Teknoloji Fakültesi',
          bolum: 'Bilgisayar Mühendisliği Bölümü',
          sinif: 1,
          gano: 0,
          mezun_olabilir: false,
          ogrenim_durumu: 'Aktif',
          uyruk: 'T.C.',
          danisman_sicil: '7121',
          danisman: 'Doç. Dr. Ecrin Karaca'
        })
      });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi/');

    await expect(client.login('202633001@ogr.selcuk.edu.tr', 'Ogrenci2026!'))
      .resolves.toMatchObject({
        username: '202633001@ogr.selcuk.edu.tr',
        rol: 'OGRENCI',
        referans_id: '202633001',
        ad_soyad: 'Erkan Yavuz'
      });
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      'https://tf.selcuk.edu.tr/testapi/hesap/dogrula',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          eposta: '202633001@ogr.selcuk.edu.tr',
          sifre: 'Ogrenci2026!'
        })
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      'https://tf.selcuk.edu.tr/testapi/ogrenci/202633001',
      expect.anything()
    );
  });

  it('authenticates the documented advisor account using its published linked sicil', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          eposta: 'ekaraca@selcuk.edu.tr',
          dogrulandi: true
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          danisman_sicil: '7121',
          danisman: 'Doç. Dr. Ecrin Karaca',
          ogrenci_sayisi: 8,
          ogrenciler: []
        })
      });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('ekaraca@selcuk.edu.tr', 'Danisman2026!'))
      .resolves.toMatchObject({
        username: 'ekaraca@selcuk.edu.tr',
        rol: 'DANISMAN',
        sicil_no: '7121',
        ad_soyad: 'Doç. Dr. Ecrin Karaca'
      });
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      'https://tf.selcuk.edu.tr/testapi/danisman/7121/ogrenciler',
      expect.anything()
    );
  });

  it('rejects credentials that the API does not verify', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        eposta: '202633001@ogr.selcuk.edu.tr',
        dogrulandi: false
      })
    });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('202633001@ogr.selcuk.edu.tr', 'wrong'))
      .rejects.toMatchObject({
        statusCode: 401,
        message: 'E-posta veya şifre hatalı.'
      });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('rejects verified personnel accounts that are not listed as advisors', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        eposta: 'rcoskun@selcuk.edu.tr',
        dogrulandi: true
      })
    });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('rcoskun@selcuk.edu.tr', 'Sedir77!'))
      .rejects.toMatchObject({
        statusCode: 403,
        message: 'Bu test API hesabı için danışman sicil bilgisi bulunamadı.'
      });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('preserves upstream error status and detail', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ detail: 'Kayıt bulunamadı.' })
    });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.getStudentByNumber('999999999')).rejects.toMatchObject({
      statusCode: 404,
      message: 'Kayıt bulunamadı.'
    });
  });

  it('reports an unavailable upstream as a bad gateway', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('connection refused'));
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.getStudentByNumber('202633001')).rejects.toMatchObject({
      statusCode: 502,
      message: 'Üniversite bilgi servisine şu anda erişilemiyor.'
    });
  });
});
