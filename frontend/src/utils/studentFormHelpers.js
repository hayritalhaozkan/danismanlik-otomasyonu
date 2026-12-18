import { validateCurrencyFields } from '../currencyFormat.js';

export const FAMILY_PROPERTY_OPTIONS = ['Yazlık Ev', 'Dükkân', 'Kira Getiren Ev', 'Araba'];
export const PHONE_FORM_FIELDS = new Set(['cep_tel', 'aile_telefon', 'anne_cep_tel', 'baba_cep_tel']);
export const NUMERIC_AMOUNT_FIELDS = new Set([
  'anne_aylik_gelir',
  'baba_aylik_gelir',
  'aile_aylik_gelir',
  'burs_miktari',
  'ogrenim_kredisi_miktari',
  'calisma_gelir_miktari'
]);
export const SIBLING_COUNT_FIELDS = new Set([
  'kardes_okul_oncesi_ilkogretim',
  'kardes_lise',
  'kardes_uni_kent_ici',
  'kardes_uni_kent_disi',
  'toplam_kardes_sayisi'
]);
export const YEAR_FORM_FIELDS = new Set(['anne_vefat_yili', 'baba_vefat_yili']);

export function parseSelectedProperties(value) {
  if (!value || typeof value !== 'string') return [];
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

export function normalizeTurkishPhoneDigits(value) {
  let digits = String(value || '').replace(/[^0-9]/g, '');
  if (digits.length > 10 && digits.startsWith('90')) {
    digits = digits.slice(2);
  }
  digits = digits.replace(/^0+/, '');
  return digits.slice(0, 10);
}

export function formatTurkishPhone(value) {
  const digits = normalizeTurkishPhoneDigits(value);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  if (digits.length <= 8) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`;
}

export function formatGanoInput(rawValue, previousValue = '') {
  if (!rawValue) return '';
  const isDeleting = Boolean(previousValue) && rawValue.length < previousValue.length;
  if (isDeleting && previousValue.endsWith('.') && rawValue === previousValue.slice(0, -1)) {
    return '';
  }
  const digits = String(rawValue).replace(/[^0-9]/g, '').slice(0, 3);
  if (!digits) return '';
  const first = digits[0];
  if (Number(first) > 4) return '4.00';
  if (digits.length === 1) {
    return isDeleting ? first : `${first}.`;
  }
  const formatted = `${first}.${digits.slice(1)}`;
  return Number(formatted) > 4 ? '4.00' : formatted;
}

export function numericInputValue(value) {
  if (value === '' || value === null || value === undefined || Number(value) === 0) return '';
  return String(value);
}

export function blockInvalidNumberKeys(e, allowDecimal = false) {
  const blocked = allowDecimal ? ['-', '+', 'e', 'E'] : ['-', '+', 'e', 'E', '.', ','];
  if (blocked.includes(e.key)) {
    e.preventDefault();
  }
}

export function calculateTotalSiblings(data) {
  if (!data) return 0;
  return (
    (Number(data.kardes_okul_oncesi_ilkogretim) || 0) +
    (Number(data.kardes_lise) || 0) +
    (Number(data.kardes_uni_kent_ici) || 0) +
    (Number(data.kardes_uni_kent_disi) || 0)
  );
}

export function validateStudentForm(formData) {
  if (!formData) return null;
  const currentYear = new Date().getFullYear();
  const todayIso = new Date().toISOString().slice(0, 10);

  if (formData.tc_kimlik_no) {
    if (!/^[1-9][0-9]{10}$/.test(formData.tc_kimlik_no)) {
      return 'T.C. Kimlik No 11 haneli olmalı ve 0 ile başlamamalıdır.';
    }
  }

  const phoneLabels = [
    ['cep_tel', 'Cep Tel No'],
    ['aile_telefon', 'Ailenizin Telefon Numarası'],
    ['anne_cep_tel', 'Anne Cep Tel No'],
    ['baba_cep_tel', 'Baba Cep Tel No']
  ];
  for (const [field, label] of phoneLabels) {
    if (formData[field] && normalizeTurkishPhoneDigits(formData[field]).length !== 10) {
      return `${label} başında 0 olmadan 10 haneli olmalıdır (örn. 5XX XXX XX XX).`;
    }
  }

  if (formData.eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.eposta.trim())) {
    return 'Lütfen geçerli bir e-posta adresi giriniz.';
  }

  if (formData.dogum_tarihi) {
    if (formData.dogum_tarihi > todayIso || formData.dogum_tarihi < '1940-01-01') {
      return 'Doğum tarihi geçerli bir aralıkta olmalıdır.';
    }
  }

  if (formData.engel_durumu === 'VAR' && formData.engel_orani) {
    const ratio = Number(formData.engel_orani);
    if (!Number.isInteger(ratio) || ratio < 1 || ratio > 100) {
      return 'Engel oranı 1 ile 100 arasında olmalıdır.';
    }
  }

  if (formData.anne_hayatta === 'VEFAT' && formData.anne_vefat_yili) {
    const year = Number(formData.anne_vefat_yili);
    if (!/^\d{4}$/.test(formData.anne_vefat_yili) || year < 1900 || year > currentYear) {
      return `Anne vefat yılı 1900 ile ${currentYear} arasında 4 haneli olmalıdır.`;
    }
  }

  if (formData.baba_hayatta === 'VEFAT' && formData.baba_vefat_yili) {
    const year = Number(formData.baba_vefat_yili);
    if (!/^\d{4}$/.test(formData.baba_vefat_yili) || year < 1900 || year > currentYear) {
      return `Baba vefat yılı 1900 ile ${currentYear} arasında 4 haneli olmalıdır.`;
    }
  }

  const currencyError = validateCurrencyFields(formData);
  if (currencyError) {
    return currencyError;
  }

  return null;
}

export const handleStudentFormPrint = (student = null) => {
  const previousTitle = document.title;
  const studentNo = student && typeof student === 'object' ? String(student.ogrenci_no || '').trim() : '';
  const fullName = student && typeof student === 'object' ? String(student.ad_soyad || '').trim() : '';
  const printTitle = [studentNo, fullName].filter(Boolean).join(' ').trim();

  if (printTitle) {
    document.title = printTitle;
  }

  const resetPrintMode = () => {
    document.body.classList.remove('student-form-printing');
    document.title = previousTitle;
  };
  document.body.classList.add('student-form-printing');
  window.addEventListener('afterprint', resetPrintMode, { once: true });
  window.print();
};

export function getAcademicUnitLabel(academicUnit) {
  return [
    academicUnit?.fakulte,
    academicUnit?.bolum || academicUnit?.ad
  ].filter(Boolean).join(' ');
}
