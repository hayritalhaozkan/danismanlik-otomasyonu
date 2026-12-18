const { logger: rootLogger } = require('./services/logger');

class UniversityApiError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = 'UniversityApiError';
    this.statusCode = statusCode;
  }
}

function normalizeEmail(value) {
  return String(value || '').trim().toLocaleLowerCase('en-US');
}

function extractDepartmentHeadEmail(department) {
  if (!department || typeof department !== 'object') return '';
  return (
    department.baskan_eposta ||
    department.bolum_baskani_eposta ||
    department.baskan?.eposta ||
    ''
  );
}

function normalizeTeachingType(value) {
  if (value === 'NO') return 'N.Ö.';
  if (value === 'İÖ' || value === 'IO') return 'İ.Ö.';
  return value;
}

class UniversityApiClient {
  constructor(baseUrl, authBaseUrl = baseUrl, options = {}) {
    if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
      throw new Error('UniversityApiClient için baseUrl zorunludur (UNIVERSITY_API_BASE_URL).');
    }
    const resolvedOptions = (authBaseUrl && typeof authBaseUrl === 'object') ? authBaseUrl : options;
    this.baseUrl = baseUrl.trim().replace(/\/+$/, '');
    this.authBaseUrl = (typeof authBaseUrl === 'string' && authBaseUrl.trim())
      ? authBaseUrl.trim().replace(/\/+$/, '')
      : this.baseUrl;
    this.logger = resolvedOptions?.logger || rootLogger.child({ module: 'university-api' });
  }

  getDataBaseUrl() {
    return this.baseUrl;
  }

  getAuthBaseUrl() {
    return this.authBaseUrl;
  }

  setDataBaseUrl(newBaseUrl) {
    if (typeof newBaseUrl !== 'string' || !newBaseUrl.trim()) {
      throw new Error('Geçerli bir Veri API URL değeri gereklidir.');
    }
    this.baseUrl = newBaseUrl.trim().replace(/\/+$/, '');
    return this.baseUrl;
  }

  async request(path, options = {}) {
    const method = options.method || 'GET';
    const targetBaseUrl = options.useAuthBase ? this.authBaseUrl : this.baseUrl;
    const startNs = process.hrtime.bigint();
    let response;
    try {
      response = await fetch(`${targetBaseUrl}${path}`, {
        method,
        headers: options.body
          ? { 'Content-Type': 'application/json' }
          : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined
      });
    } catch (error) {
      const durationMs = Number((Number(process.hrtime.bigint() - startNs) / 1e6).toFixed(2));
      this.logger.error('Üniversite API ağ hatası', {
        method,
        path,
        durationMs,
        error
      });
      throw new UniversityApiError(
        'Üniversite bilgi servisine şu anda erişilemiyor.',
        502
      );
    }

    const durationMs = Number((Number(process.hrtime.bigint() - startNs) / 1e6).toFixed(2));
    const statusCode = response.status ?? (response.ok ? 200 : 502);

    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      this.logger.error('Üniversite API geçersiz JSON yanıtı döndürdü', {
        method,
        path,
        statusCode,
        durationMs,
        error
      });
      throw new UniversityApiError(
        'Üniversite bilgi servisi geçersiz bir yanıt döndürdü.',
        502
      );
    }

    if (!response.ok) {
      this.logger.warn('Üniversite API isteği hata kodu döndürdü', {
        method,
        path,
        statusCode,
        durationMs,
        detail: payload.detail || payload.error || undefined
      });
      throw new UniversityApiError(
        payload.detail || payload.error || 'Üniversite bilgi servisi isteği reddetti.',
        statusCode
      );
    }

    if (durationMs > 2000) {
      this.logger.warn('Üniversite API yanıtı yavaş', {
        method,
        path,
        statusCode,
        durationMs
      });
    } else {
      this.logger.debug('Üniversite API isteği tamamlandı', {
        method,
        path,
        statusCode,
        durationMs
      });
    }

    return payload;
  }

  async getDepartmentHeadInfo(email) {
    const normalized = normalizeEmail(email);
    if (!normalized) return null;
    try {
      const settings = await this.request('/ayarlar');
      const departments = Array.isArray(settings?.bolumler) ? settings.bolumler : [];
      const matched = departments.find(
        (department) => normalizeEmail(extractDepartmentHeadEmail(department)) === normalized
      );
      if (!matched) return null;
      return {
        birimkod: matched.birimkod || null,
        bolum: matched.bolum || matched.ad || '',
        fakulte: matched.fakulte || '',
        bolum_baskani: matched.bolum_baskani || ''
      };
    } catch (error) {
      return null;
    }
  }

  async login(email, password) {
    const normalizedEmail = normalizeEmail(email);

    const verification = await this.request('/hesap/dogrula', {
      method: 'POST',
      useAuthBase: true,
      body: { eposta: normalizedEmail, sifre: password }
    });

    if (
      typeof verification.dogrulandi !== 'boolean' ||
      typeof verification.eposta !== 'string'
    ) {
      throw new UniversityApiError(
        'Üniversite bilgi servisi hesap doğrulaması için beklenen yanıtı döndürmedi.',
        502
      );
    }
    if (!verification.dogrulandi) {
      throw new UniversityApiError('E-posta veya şifre hatalı.', 401);
    }
    if (normalizeEmail(verification.eposta) !== normalizedEmail) {
      throw new UniversityApiError(
        'Üniversite bilgi servisi doğrulanan hesapla eşleşmeyen bir yanıt döndürdü.',
        502
      );
    }

    const studentMatch = /^(\d{5,15})@ogr\.selcuk\.edu\.tr$/.exec(normalizedEmail);
    if (studentMatch) {
      const student = await this.getStudentByNumber(studentMatch[1]);
      if (student.ogrenci_no !== studentMatch[1]) {
        throw new UniversityApiError(
          'Üniversite bilgi servisi öğrenci numarasıyla eşleşmeyen bir kayıt döndürdü.',
          502
        );
      }

      return {
        user_id: normalizedEmail,
        username: normalizedEmail,
        rol: 'OGRENCI',
        is_department_head: false,
        is_advisor: false,
        ogrenci_no: student.ogrenci_no,
        referans_id: student.ogrenci_no,
        ad_soyad: `${student.ad} ${student.soyad}`.trim(),
        profil: student
      };
    }

    let advisor = null;
    try {
      advisor = await this.getAdvisorWithStudents(normalizedEmail);
    } catch (advisorError) {
      if (advisorError?.statusCode !== 404) {
        throw advisorError;
      }
      const headOnlyInfo = await this.getDepartmentHeadInfo(normalizedEmail);
      if (!headOnlyInfo) {
        throw advisorError;
      }
      return {
        user_id: normalizedEmail,
        username: normalizedEmail,
        rol: 'BOLUM_BASKANI',
        is_department_head: true,
        is_advisor: false,
        baskan_birimkod: headOnlyInfo.birimkod || null,
        baskan_bolum: headOnlyInfo.bolum || null,
        baskan_fakulte: headOnlyInfo.fakulte || null,
        referans_id: normalizedEmail,
        eposta: normalizedEmail,
        ad_soyad: headOnlyInfo.bolum_baskani || normalizedEmail,
        profil: {
          eposta: normalizedEmail,
          ad_soyad: headOnlyInfo.bolum_baskani || normalizedEmail,
          ogrenci_sayisi: 0,
          ogrenciler: []
        }
      };
    }

    if (normalizeEmail(advisor.eposta) !== normalizedEmail) {
      throw new UniversityApiError(
        'Üniversite bilgi servisi doğrulanan hesapla eşleşmeyen bir danışman döndürdü.',
        502
      );
    }

    const headInfo = await this.getDepartmentHeadInfo(normalizedEmail);
    const isDepartmentHead = Boolean(
      headInfo ||
      advisor.rol === 'BOLUM_BASKANI' ||
      advisor.bolum_baskani === true
    );

    return {
      user_id: normalizedEmail,
      username: normalizedEmail,
      rol: isDepartmentHead ? 'BOLUM_BASKANI' : 'DANISMAN',
      is_department_head: isDepartmentHead,
      is_advisor: true,
      baskan_birimkod: headInfo?.birimkod || advisor.birimkod || null,
      baskan_bolum: headInfo?.bolum || advisor.bolum || null,
      baskan_fakulte: headInfo?.fakulte || advisor.fakulte || null,
      referans_id: normalizedEmail,
      eposta: normalizedEmail,
      ad_soyad: advisor.unvan_ad_soyad || headInfo?.bolum_baskani || normalizedEmail,
      profil: advisor
    };
  }

  async getDepartmentAdvisorsWithStudents(birimkod) {
    if (!birimkod) {
      return this.getAllAdvisorsWithStudents();
    }
    const departmentData = await this.request(
      `/birim/${encodeURIComponent(birimkod)}/danismanlar`
    );
    const emails = (departmentData.danismanlar || [])
      .map((advisor) => advisor.eposta)
      .filter((email) => typeof email === 'string' && email.length > 0);

    const results = await Promise.allSettled(
      [...new Set(emails)].map(async (email) => {
        const advisor = await this.getAdvisorWithStudents(email);
        return { ...advisor, eposta: email };
      })
    );
    return results
      .filter((item) => item.status === 'fulfilled')
      .map((item) => item.value);
  }

  async getAllAdvisorsWithStudents() {
    const settings = await this.request('/ayarlar');
    const departments = Array.isArray(settings.bolumler) ? settings.bolumler : [];
    const entries = await Promise.allSettled(
      departments.map((department) => this.request(
        `/birim/${encodeURIComponent(department.birimkod)}/danismanlar`
      ))
    );
    const emails = entries
      .filter((item) => item.status === 'fulfilled')
      .flatMap((item) => item.value.danismanlar || [])
      .map((advisor) => advisor.eposta)
      .filter((email) => typeof email === 'string' && email.length > 0);

    const results = await Promise.allSettled(
      [...new Set(emails)].map(async (email) => {
        const advisor = await this.getAdvisorWithStudents(email);
        return { ...advisor, eposta: email };
      })
    );
    return results
      .filter((item) => item.status === 'fulfilled')
      .map((item) => item.value);
  }

  async getAdvisorWithStudents(advisorEmail) {
    const normalizedEmail = String(advisorEmail).trim();
    const advisor = await this.request(
      `/danisman/${encodeURIComponent(normalizedEmail)}`
    );
    const students = (advisor.ogrenciler || []).map((student) => ({
      ...student,
      ad_soyad: `${student.ad || ''} ${student.soyad || ''}`.trim(),
      ...(student.ogretim_turu ? { ogretim_turu: normalizeTeachingType(student.ogretim_turu) } : {})
    }));
    return {
      ...advisor,
      eposta: advisor.eposta,
      ad_soyad: advisor.unvan_ad_soyad,
      ogrenciler: students
    };
  }

  async getStudentByNumber(studentNumber) {
    const student = await this.request(`/ogrenci/${encodeURIComponent(studentNumber)}`);
    return {
      ...student,
      ad_soyad: `${student.ad || ''} ${student.soyad || ''}`.trim(),
      ...(student.ogretim_turu ? { ogretim_turu: normalizeTeachingType(student.ogretim_turu) } : {})
    };
  }
}

module.exports = { UniversityApiClient, UniversityApiError, normalizeTeachingType };
