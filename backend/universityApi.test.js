const { UniversityApiClient } = require('./universityApi');

describe('UniversityApiClient', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('danışmanı 6 haneli sicil numarasıyla upstream üzerinden sorgular', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: { sicil_no: '100001', ogrenciler: [] }
      })
    });
    const client = new UniversityApiClient('http://mock-api:4000/api/v1');

    await expect(client.getAdvisorWithStudents('100001')).resolves.toEqual({
      sicil_no: '100001',
      ogrenciler: []
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'http://mock-api:4000/api/v1/advisors/100001/students',
      expect.anything()
    );
  });

  it('sends login credentials to the configured upstream and unwraps its response', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: { user: { username: 'student', rol: 'OGRENCI' } }
      })
    });
    const client = new UniversityApiClient('http://mock-api:4000/api/v1/');

    await expect(client.login('student', 'password')).resolves.toEqual({
      username: 'student',
      rol: 'OGRENCI'
    });
    expect(global.fetch).toHaveBeenCalledWith(
      'http://mock-api:4000/api/v1/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ username: 'student', password: 'password' })
      })
    );
  });

  it('preserves upstream error status and message', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        success: false,
        error: 'Kullanıcı adı veya şifre hatalı.'
      })
    });
    const client = new UniversityApiClient('http://mock-api:4000/api/v1');

    await expect(client.login('student', 'wrong')).rejects.toMatchObject({
      statusCode: 401,
      message: 'Kullanıcı adı veya şifre hatalı.'
    });
  });

  it('reports an unavailable upstream as a bad gateway', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('connection refused'));
    const client = new UniversityApiClient('http://mock-api:4000/api/v1');

    await expect(client.getStudentById(1)).rejects.toMatchObject({
      statusCode: 502,
      message: 'Üniversite bilgi servisine şu anda erişilemiyor.'
    });
  });
});
