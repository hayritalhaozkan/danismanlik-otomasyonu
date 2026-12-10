const DEFAULT_BASE_URL = 'https://tf.selcuk.edu.tr/testapi';

const DEFAULT_ADMIN_EMAILS = ['ekaraca@selcuk.edu.tr', 'admin@selcuk.edu.tr'];

function getAdminEmails() {
  const configured = process.env.ADMIN_EMAILS
    ? process.env.ADMIN_EMAILS.split(',').map((e) => e.trim().toLocaleLowerCase('en-US')).filter(Boolean)
    : DEFAULT_ADMIN_EMAILS;
  return new Set(configured);
}

class UniversityApiError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = 'UniversityApiError';
    this.statusCode = statusCode;
  }
}

class UniversityApiClient {
  constructor(baseUrl = process.env.UNIVERSITY_API_BASE_URL || DEFAULT_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async request(path, options = {}) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method || 'GET',
        headers: options.body
          ? { 'Content-Type': 'application/json' }
          : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined
      });
    } catch (error) {
      throw new UniversityApiError(
        'Üniversite bilgi servisine şu anda erişilemiyor.',
        502
      );
    }

    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      throw new UniversityApiError(
        'Üniversite bilgi servisi geçersiz bir yanıt döndürdü.',
        502
      );
    }

    if (!response.ok) {
      throw new UniversityApiError(
        payload.detail || payload.error || 'Üniversite bilgi servisi isteği reddetti.',
        response.status
      );
    }

    return payload;
  }

  async login(email, password) {
    const normalizedEmail = email.trim().toLocaleLowerCase('en-US');
    const adminEmails = getAdminEmails();

    if (normalizedEmail === 'admin@selcuk.edu.tr') {
      const adminPassword = process.env.ADMIN_PASSWORD || 'Admin2026!';
      if (password !== adminPassword) {
        throw new UniversityApiError('E-posta veya şifre hatalı.', 401);
      }
      return {
        user_id: normalizedEmail,
        username: normalizedEmail,
        rol: 'ADMIN',
        is_admin: true,
        is_advisor: false,
        ad_soyad: 'Sistem Yöneticisi',
        profil: { eposta: normalizedEmail, unvan: 'Admin' }
      };
    }

    const verification = await this.request('/hesap/dogrula', {
      method: 'POST',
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
    if (verification.eposta.toLocaleLowerCase('en-US') !== normalizedEmail) {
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
        ogrenci_no: student.ogrenci_no,
        referans_id: student.ogrenci_no,
        ad_soyad: `${student.ad} ${student.soyad}`.trim(),
        profil: student
      };
    }
    
    const advisor = await this.getAdvisorWithStudents(normalizedEmail);
    if (advisor.eposta.toLocaleLowerCase('en-US') !== normalizedEmail) {
      throw new UniversityApiError(
        'Üniversite bilgi servisi doğrulanan hesapla eşleşmeyen bir danışman döndürdü.',
        502
      );
    }

    return {
      user_id: normalizedEmail,
      username: normalizedEmail,
      rol: 'DANISMAN',
      is_admin: adminEmails.has(normalizedEmail),
      is_advisor: true,
      referans_id: normalizedEmail,
      eposta: normalizedEmail,
      ad_soyad: advisor.unvan_ad_soyad,
      profil: advisor
    };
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
      ad_soyad: `${student.ad || ''} ${student.soyad || ''}`.trim()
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
      ad_soyad: `${student.ad || ''} ${student.soyad || ''}`.trim()
    };
  }
}

module.exports = { UniversityApiClient, UniversityApiError };
