const DEFAULT_BASE_URL = 'https://tf.selcuk.edu.tr/testapi';

const advisorSicilByEmail = new Map([
  ['ekaraca@selcuk.edu.tr', '7121'],
  ['ytemiz@selcuk.edu.tr', '4549'],
  ['eyalcin@selcuk.edu.tr', '10977'],
  ['nunal@selcuk.edu.tr', '8846'],
  ['earslan@selcuk.edu.tr', '4179'],
  ['ygurbuz@selcuk.edu.tr', '7283'],
  ['hdinc@selcuk.edu.tr', '5178'],
  ['ocoskun@selcuk.edu.tr', '8608'],
  ['btoprak@selcuk.edu.tr', '11729'],
  ['uacar@selcuk.edu.tr', '4296']
]);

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

    const studentMatch = /^(\d+)@ogr\.selcuk\.edu\.tr$/.exec(normalizedEmail);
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
        ad_soyad: student.ad_soyad,
        profil: student
      };
    }

    const sicil = advisorSicilByEmail.get(normalizedEmail);
    if (!sicil) {
      throw new UniversityApiError(
        'Bu test API hesabı için danışman sicil bilgisi bulunamadı.',
        403
      );
    }

    const advisor = await this.getAdvisorWithStudents(sicil);
    if (advisor.danisman_sicil !== sicil) {
      throw new UniversityApiError(
        'Üniversite bilgi servisi sicil numarasıyla eşleşmeyen bir danışman döndürdü.',
        502
      );
    }

    return {
      user_id: normalizedEmail,
      username: normalizedEmail,
      rol: 'DANISMAN',
      is_admin: adminEmails.has(normalizedEmail),
      is_advisor: true,
      sicil_no: sicil,
      ad_soyad: advisor.danisman,
      profil: advisor
    };
  }

  async getAllAdvisorsWithStudents() {
    const entries = [...advisorSicilByEmail.entries()];
    const results = await Promise.allSettled(
      entries.map(async ([email, sicil]) => {
        const advisor = await this.getAdvisorWithStudents(sicil);
        return { ...advisor, eposta: email };
      })
    );
    return results
      .filter((item) => item.status === 'fulfilled')
      .map((item) => item.value);
  }

  async getAdvisorWithStudents(advisorSicil) {
    const advisor = await this.request(
      `/danisman/${encodeURIComponent(advisorSicil)}/ogrenciler`
    );
    return {
      ...advisor,
      sicil_no: advisor.danisman_sicil,
      ad_soyad: advisor.danisman
    };
  }

  async getStudentByNumber(studentNumber) {
    return this.request(`/ogrenci/${encodeURIComponent(studentNumber)}`);
  }
}

module.exports = { UniversityApiClient, UniversityApiError };
