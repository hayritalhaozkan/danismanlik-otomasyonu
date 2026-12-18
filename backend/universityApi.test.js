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
          eposta: '233301905@ogr.selcuk.edu.tr',
          dogrulandi: true
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ogrenci_no: '233301905',
          ad: 'Elif',
          soyad: 'Yıldırım',
          fakulte: 'Teknoloji Fakültesi',
          bolum: 'Bilgisayar Mühendisliği Bölümü',
          sinif: 1,
          gano: 0,
          mezun_olabilir: false,
          ogrenim_durumu: 'Aktif',
          uyruk: 'T.C.',
          danisman_eposta: 'ekaraca@selcuk.edu.tr',
          danisman: 'Doç. Dr. Ecrin Karaca'
        })
      });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi/');

    await expect(client.login('233301905@ogr.selcuk.edu.tr', 'Ogrenci2026!'))
      .resolves.toMatchObject({
        username: '233301905@ogr.selcuk.edu.tr',
        rol: 'OGRENCI',
        referans_id: '233301905',
        ad_soyad: 'Elif Yıldırım'
      });
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      'https://tf.selcuk.edu.tr/testapi/hesap/dogrula',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          eposta: '233301905@ogr.selcuk.edu.tr',
          sifre: 'Ogrenci2026!'
        })
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      'https://tf.selcuk.edu.tr/testapi/ogrenci/233301905',
      expect.anything()
    );
  });

  it('authenticates the documented advisor account using its published e-posta', async () => {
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
          unvan_ad_soyad: 'Doç. Dr. Ecrin Karaca',
          eposta: 'ekaraca@selcuk.edu.tr',
          ogrenci_sayisi: 8,
          ogrenciler: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          bolumler: [
            { birimkod: '033001', bolum: 'Bilgisayar Mühendisliği', baskan_eposta: 'oekinci@selcuk.edu.tr' }
          ]
        })
      });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('ekaraca@selcuk.edu.tr', 'Danisman2026!'))
      .resolves.toMatchObject({
        username: 'ekaraca@selcuk.edu.tr',
        rol: 'DANISMAN',
        is_department_head: false,
        is_advisor: true,
        referans_id: 'ekaraca@selcuk.edu.tr',
        ad_soyad: 'Doç. Dr. Ecrin Karaca'
      });
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      'https://tf.selcuk.edu.tr/testapi/danisman/ekaraca%40selcuk.edu.tr',
      expect.anything()
    );
  });

  it('assigns BOLUM_BASKANI role when the advisor matches a department head in /ayarlar', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          eposta: 'oekinci@selcuk.edu.tr',
          dogrulandi: true
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          unvan_ad_soyad: 'Prof. Dr. Onur Ekinci',
          eposta: 'oekinci@selcuk.edu.tr',
          ogrenci_sayisi: 4,
          ogrenciler: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          bolumler: [
            { birimkod: '033001', bolum: 'Bilgisayar Mühendisliği', baskan_eposta: 'oekinci@selcuk.edu.tr' }
          ]
        })
      });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('oekinci@selcuk.edu.tr', 'Kestane73-'))
      .resolves.toMatchObject({
        username: 'oekinci@selcuk.edu.tr',
        rol: 'BOLUM_BASKANI',
        is_department_head: true,
        is_advisor: true,
        baskan_birimkod: '033001',
        baskan_bolum: 'Bilgisayar Mühendisliği'
      });
  });

  it('rejects credentials that the API does not verify', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        eposta: '233301905@ogr.selcuk.edu.tr',
        dogrulandi: false
      })
    });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('233301905@ogr.selcuk.edu.tr', 'wrong'))
      .rejects.toMatchObject({
        statusCode: 401,
        message: 'E-posta veya şifre hatalı.'
      });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('rejects verified personnel accounts that are neither advisor nor department head records', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          eposta: 'yok@selcuk.edu.tr',
          dogrulandi: true
        })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ detail: 'Bu e-postayla eşleştirilmiş danışman yok' })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ bolumler: [] })
      });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('yok@selcuk.edu.tr', 'Sedir77!'))
      .rejects.toMatchObject({
        statusCode: 404,
        message: 'Bu e-postayla eşleştirilmiş danışman yok'
      });
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it('allows department head login via /ayarlar even when not listed as an advisor', async () => {
    jest.spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          eposta: 'baskan@selcuk.edu.tr',
          dogrulandi: true
        })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ detail: 'Bu e-postayla eşleştirilmiş danışman yok' })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          bolumler: [
            {
              birimkod: '033001',
              bolum: 'Bilgisayar Mühendisliği',
              fakulte: 'Teknoloji Fakültesi',
              bolum_baskani: 'Prof. Dr. Örnek Başkan',
              bolum_baskani_eposta: 'baskan@selcuk.edu.tr'
            }
          ]
        })
      });
    const client = new UniversityApiClient('https://tf.selcuk.edu.tr/testapi');

    await expect(client.login('baskan@selcuk.edu.tr', 'Sifre123!'))
      .resolves.toMatchObject({
        rol: 'BOLUM_BASKANI',
        is_department_head: true,
        is_advisor: false,
        baskan_birimkod: '033001',
        baskan_bolum: 'Bilgisayar Mühendisliği',
        ad_soyad: 'Prof. Dr. Örnek Başkan'
      });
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
