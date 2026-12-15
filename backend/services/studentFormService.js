const { pool } = require('../db/pool');
const { universityApi } = require('./universityClient');
const { isAdvisorUser, isDepartmentHead } = require('../middleware/auth');
const { logger } = require('./logger');

const studentFormLogger = logger.child({ module: 'student-form' });

const studentFormFields = [
  'tc_kimlik_no', 'ogretim_turu', 'cep_tel', 'eposta', 'foto',
  'dogum_ulke', 'dogum_yeri', 'dogum_tarihi', 'onceki_mezun_okul', 'aile_ulke', 'aile_ili',
  'aile_adres', 'aile_telefon',
  'kan_grubu', 'ikamet_turu', 'ikamet_diger_aciklama', 'adres',
  'engel_durumu', 'engel_belgesi_var_mi', 'engel_orani', 'engel_aciklama', 'kronik_hastalik_durumu',
  'kronik_hastalik_aciklama', 'sehit_gazi_cocugu', 'yetistirme_yurdu',
  'anne_ad_soyad', 'anne_cep_tel', 'anne_meslek', 'anne_sosyal_guvence', 'anne_isyeri',
  'anne_aylik_gelir', 'anne_ogrenim_durumu', 'anne_hayatta', 'anne_vefat_yili',
  'baba_ad_soyad', 'baba_cep_tel', 'baba_meslek', 'baba_sosyal_guvence', 'baba_isyeri',
  'baba_aylik_gelir', 'baba_ogrenim_durumu', 'baba_hayatta', 'baba_vefat_yili',
  'anne_baba_birlikte_mi', 'ailede_engelli_birey', 'ailede_engelli_aciklama',
  'aile_aylik_gelir', 'aile_oturdugu_ev', 'aile_mulkleri',
  'kardes_okul_oncesi_ilkogretim', 'kardes_lise', 'kardes_uni_kent_ici',
  'kardes_uni_kent_disi', 'toplam_kardes_sayisi', 'burs_aliyor_mu', 'burs_miktari',
  'burslar',
  'ogrenim_kredisi_aliyor_mu', 'ogrenim_kredisi_miktari', 'calisiyor_musunuz',
  'calisma_gelir_miktari',
  'kvkk_onay', 'kvkk_onay_tarihi'
];

const numericStudentFormFields = new Set([
  'anne_aylik_gelir',
  'baba_aylik_gelir',
  'aile_aylik_gelir',
  'burs_miktari',
  'ogrenim_kredisi_miktari',
  'calisma_gelir_miktari'
]);

const integerStudentFormFields = new Set([
  'kardes_okul_oncesi_ilkogretim',
  'kardes_lise',
  'kardes_uni_kent_ici',
  'kardes_uni_kent_disi',
  'toplam_kardes_sayisi'
]);

const dateStudentFormFields = new Set(['dogum_tarihi']);

const validStudentFormChoices = new Map([
  ['engel_belgesi_var_mi', new Set(['', 'EVET', 'HAYIR'])],
  ['ogretim_turu', new Set(['', 'N.Ö.', 'İ.Ö.', 'NO', 'İÖ'])],
  ['kvkk_onay', new Set(['', 'EVET', 'HAYIR'])]
]);

function isValidDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.toISOString().slice(0, 10) === value;
}

function editableFormData(formData) {
  return Object.fromEntries(
    studentFormFields
      .filter((field) => Object.hasOwn(formData, field))
      .map((field) => [field, formData[field]])
  );
}

function parseStudentFormInput(body) {
  const formInput = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const formData = {};

  for (const field of studentFormFields) {
    if (!Object.hasOwn(formInput, field) || formInput[field] === null) continue;

    const value = formInput[field];
    if (field === 'burslar') {
      if (!Array.isArray(value)) {
        const error = new Error('Form alanı geçersiz: burslar.');
        error.statusCode = 400;
        throw error;
      }
      formData.burslar = value
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          kurum: typeof item.kurum === 'string' ? item.kurum.trim().slice(0, 120) : '',
          miktar: Number.isFinite(Number(item.miktar)) && Number(item.miktar) >= 0
            ? Number(item.miktar)
            : 0
        }))
        .filter((item) => item.kurum !== '' || item.miktar > 0);
    } else if (numericStudentFormFields.has(field) || integerStudentFormFields.has(field)) {
      if (value === '') continue;
      if (typeof value !== 'number' && typeof value !== 'string') {
        const error = new Error(`Form alanı geçersiz: ${field}.`);
        error.statusCode = 400;
        throw error;
      }
      const numberValue = Number(value);
      if (
        !Number.isFinite(numberValue) ||
        numberValue < 0 ||
        (integerStudentFormFields.has(field) && !Number.isInteger(numberValue))
      ) {
        const error = new Error(`Form alanı geçersiz: ${field}.`);
        error.statusCode = 400;
        throw error;
      }
      formData[field] = numberValue;
    } else if (typeof value !== 'string') {
      const error = new Error(`Form alanı geçersiz: ${field}.`);
      error.statusCode = 400;
      throw error;
    } else if (validStudentFormChoices.has(field) && !validStudentFormChoices.get(field).has(value)) {
      const error = new Error(`Form alanı geçersiz: ${field}.`);
      error.statusCode = 400;
      throw error;
    } else if (dateStudentFormFields.has(field) && value !== '' && !isValidDateOnly(value)) {
      const error = new Error(`Form alanı geçersiz: ${field}.`);
      error.statusCode = 400;
      throw error;
    } else {
      formData[field] = value;
    }
  }

  return formData;
}

async function mergeStudentWithForm(student) {
  const formResult = await pool.query(
    'SELECT form_data FROM ogrenci_formlari WHERE ogrenci_no = $1',
    [student.ogrenci_no]
  );
  return { ...student, ...editableFormData(formResult.rows[0]?.form_data || {}) };
}

async function getStudentWithForm(studentNo) {
  const student = await universityApi.getStudentByNumber(studentNo);
  return mergeStudentWithForm(student);
}

async function getAdvisorWithStudentForms(advisorId) {
  const advisor = await universityApi.getAdvisorWithStudents(advisorId);
  let manuallyArchivedNos = new Set();
  try {
    const { syncAdvisorStudentsSnapshot } = require('./archiveService');
    const syncResult = await syncAdvisorStudentsSnapshot(advisor);
    manuallyArchivedNos = syncResult.manuallyArchivedNos || new Set();
  } catch (syncError) {
    studentFormLogger.error('Arşiv senkronizasyon hatası', {
      advisorId,
      error: syncError
    });
  }

  const activeStudents = (advisor.ogrenciler || []).filter(
    (student) => !manuallyArchivedNos.has(student.ogrenci_no)
  );
  const studentNos = activeStudents.map((student) => student.ogrenci_no);
  if (studentNos.length === 0) {
    advisor.ogrenciler = [];
    return advisor;
  }

  const formsResult = await pool.query(
    'SELECT ogrenci_no, form_data FROM ogrenci_formlari WHERE ogrenci_no = ANY($1::varchar[])',
    [studentNos]
  );
  const formsByStudentId = new Map(
    formsResult.rows.map((row) => [row.ogrenci_no, row.form_data || {}])
  );
  advisor.ogrenciler = activeStudents.map((student) => {
    const formData = formsByStudentId.get(student.ogrenci_no) || {};
    return { ...student, ...editableFormData(formData) };
  });
  return advisor;
}

async function assertCanAccessStudent(user, ogrenciNo) {
  const normalizedTargetNo = String(ogrenciNo || '').trim();
  if (!normalizedTargetNo) {
    const error = new Error('Geçerli bir öğrenci numarası gereklidir.');
    error.statusCode = 400;
    throw error;
  }

  if (user?.rol === 'OGRENCI' && !isAdvisorUser(user) && !isDepartmentHead(user)) {
    if (String(user.ogrenci_no || '').trim() === normalizedTargetNo) {
      return;
    }
    const error = new Error('Bu öğrencinin bilgilerine erişim yetkiniz bulunmamaktadır.');
    error.statusCode = 403;
    throw error;
  }

  if (isAdvisorUser(user)) {
    const advisorKey = user.eposta || user.sicil_no || user.referans_id;
    if (advisorKey) {
      try {
        const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
        const ownsStudent = (advisor?.ogrenciler || []).some(
          (student) => String(student.ogrenci_no || '').trim() === normalizedTargetNo
        );
        if (ownsStudent) {
          return;
        }
      } catch (advisorErr) {
        if (!isDepartmentHead(user)) {
          throw advisorErr;
        }
      }
    }
  }

  if (isDepartmentHead(user)) {
    const advisors = user.baskan_birimkod
      ? await universityApi.getDepartmentAdvisorsWithStudents(user.baskan_birimkod)
      : await universityApi.getAllAdvisorsWithStudents();
    const inDepartment = (advisors || []).some((advisor) =>
      (advisor?.ogrenciler || []).some(
        (student) => String(student.ogrenci_no || '').trim() === normalizedTargetNo
      )
    );
    if (inDepartment) {
      return;
    }
  }

  const error = new Error('Bu öğrencinin bilgilerine erişim yetkiniz bulunmamaktadır.');
  error.statusCode = 403;
  throw error;
}

module.exports = {
  studentFormFields,
  editableFormData,
  parseStudentFormInput,
  mergeStudentWithForm,
  getStudentWithForm,
  getAdvisorWithStudentForms,
  assertCanAccessStudent
};
