const DEFAULT_BASE_URL = 'http://localhost:4000/api/v1';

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
        payload.error || 'Üniversite bilgi servisi isteği reddetti.',
        response.status
      );
    }
    if (payload.success !== true || payload.data === undefined) {
      throw new UniversityApiError(
        'Üniversite bilgi servisi beklenen yanıt biçimini döndürmedi.',
        502
      );
    }

    return payload.data;
  }

  async login(username, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: { username, password }
    });
    return data.user;
  }

  async getAdvisorWithStudents(advisorId) {
    return this.request(`/advisors/${encodeURIComponent(advisorId)}/students`);
  }

  async getStudentById(studentId) {
    return this.request(`/students/${encodeURIComponent(studentId)}`);
  }

  async getStudentByNumber(studentNumber) {
    return this.request(`/students/by-number/${encodeURIComponent(studentNumber)}`);
  }
}

module.exports = { UniversityApiClient, UniversityApiError };
