import React, { useState, useEffect, useRef, createContext, useContext, useMemo } from 'react';
import {
  EMPTY_ADVANCED_FILTERS,
  filterStudentsByAdvancedForm,
  filterStudentsByCustomCriteria,
  getCustomFilterFields,
  getActiveFilterChips
} from './studentFilters.js';
import { createSingleStudentWorkbook, createStudentListWorkbook } from './studentListExport.js';
import { createNotesCsv, createNotesWorkbook } from './studentNotesExport.js';
import SelectField from './SelectField.jsx';
import {
  addZimbraTemplate,
  createZimbraComposeUrl,
  deleteZimbraTemplate,
  getStudentEmailRecipients,
  updateZimbraTemplate
} from './zimbraCompose.js';
import DepartmentHeadDashboard, { AdvisorScholarshipRankingView } from './AdminDashboard.jsx';
import AdvisorNotesPanel from './AdvisorNotesPanel.jsx';
import { AdvisorOfficeHoursPanel } from './OfficeHoursPanel.jsx';
import { AdvisorDocumentsPanel, StudentAdvisorHub } from './StudentAdvisorHub.jsx';
import CountryCityFields from './CountryCityFields.jsx';
import {
  DEFAULT_SCHOLARSHIP_CRITERIA,
  STANDARD_SCHOLARSHIP_INSTITUTIONS,
  calculateScholarshipScore,
  mergeScholarshipCriteria
} from './scholarshipScoring.js';
import {
  formatCurrencyDisplay,
  formatCurrencyInput,
  parseCurrencyAmount,
  validateCurrencyFields
} from './currencyFormat.js';
import {
  Award,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Mail,
  Menu,
  StickyNote,
  UsersRound,
  X
} from 'lucide-react';

import { API_BASE_URL } from './config.js';

const selcukLogo = '/img/SelcukLogo.png';

const advisorDemoAccounts = [
  { email: 'oekinci@selcuk.edu.tr', password: 'Kestane73-', name: 'Prof. Dr. Onur Ekinci (Bölüm Başkanı · Bilgisayar Müh.)' },
  { email: 'asezer@selcuk.edu.tr', password: 'Badem42#', name: 'Prof. Dr. Ayşe Sezer (Bölüm Başkanı · Elektrik-Elektronik Müh.)' },
  { email: 'euzun@selcuk.edu.tr', password: 'Mercan38!', name: 'Prof. Dr. Elif Uzun (Bölüm Başkanı · Makine Müh.)' },
  { email: 'ekaraca@selcuk.edu.tr', password: 'Danisman2026!', name: 'Doç. Dr. Ecrin Karaca (Danışman)' }
];
const studentDemoAccounts = [
  { number: '233301905', password: 'Ogrenci2026!', name: 'Elif Yıldırım' },
  { number: '213311924', password: 'Kumsal71.', name: 'Kaan Tunç' },
  { number: '233301956', password: 'Ladin69#', name: 'Mustafa Altun' },
  { number: '233302905', password: 'Kestane78.', name: 'Ayperi Asanova' },
  { number: '233303964', password: 'Akasya75-', name: 'Ebru Uçar' },
  { number: '253311953', password: 'Nehir93_', name: 'Ayşe Kılıç' }
];
const customTextOperators = [
  { value: 'contains', label: 'İçerir' },
  { value: 'not_contains', label: 'İçermez' },
  { value: 'starts_with', label: 'İle başlar' },
  { value: 'ends_with', label: 'İle biter' },
  { value: 'equals', label: 'Eşittir' },
  { value: 'not_equals', label: 'Eşit değildir' },
  { value: 'is_empty', label: 'Boş' },
  { value: 'is_not_empty', label: 'Boş değil' }
];
const customNumberOperators = [
  { value: 'equals', label: 'Eşittir' },
  { value: 'not_equals', label: 'Eşit değildir' },
  { value: 'gt', label: 'Büyüktür' },
  { value: 'gte', label: 'Büyük veya eşittir' },
  { value: 'lt', label: 'Küçüktür' },
  { value: 'lte', label: 'Küçük veya eşittir' },
  { value: 'between', label: 'Arasında' },
  { value: 'is_empty', label: 'Boş' },
  { value: 'is_not_empty', label: 'Boş değil' }
];
const customChoiceOperators = [
  { value: 'equals', label: 'Eşittir' },
  { value: 'not_equals', label: 'Eşit değildir' },
  { value: 'is_empty', label: 'Boş' },
  { value: 'is_not_empty', label: 'Boş değil' }
];
const customDateOperators = [
  { value: 'equals', label: 'Eşittir' },
  { value: 'after', label: 'Sonra' },
  { value: 'before', label: 'Önce' },
  { value: 'is_empty', label: 'Boş' },
  { value: 'is_not_empty', label: 'Boş değil' }
];
const FAMILY_PROPERTY_OPTIONS = ['Yazlık Ev', 'Dükkân', 'Kira Getiren Ev', 'Araba'];
const PHONE_FORM_FIELDS = new Set(['cep_tel', 'aile_telefon', 'anne_cep_tel', 'baba_cep_tel']);
const NUMERIC_AMOUNT_FIELDS = new Set([
  'anne_aylik_gelir',
  'baba_aylik_gelir',
  'aile_aylik_gelir',
  'burs_miktari',
  'ogrenim_kredisi_miktari',
  'calisma_gelir_miktari'
]);
const SIBLING_COUNT_FIELDS = new Set([
  'kardes_okul_oncesi_ilkogretim',
  'kardes_lise',
  'kardes_uni_kent_ici',
  'kardes_uni_kent_disi',
  'toplam_kardes_sayisi'
]);
const YEAR_FORM_FIELDS = new Set(['anne_vefat_yili', 'baba_vefat_yili']);

function parseSelectedProperties(value) {
  if (!value || typeof value !== 'string') return [];
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function normalizeTurkishPhoneDigits(value) {
  let digits = String(value || '').replace(/[^0-9]/g, '');
  if (digits.length > 10 && digits.startsWith('90')) {
    digits = digits.slice(2);
  }
  digits = digits.replace(/^0+/, '');
  return digits.slice(0, 10);
}

function formatTurkishPhone(value) {
  const digits = normalizeTurkishPhoneDigits(value);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  if (digits.length <= 8) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`;
}

function formatGanoInput(rawValue, previousValue = '') {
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

function numericInputValue(value) {
  if (value === '' || value === null || value === undefined || Number(value) === 0) return '';
  return String(value);
}

function blockInvalidNumberKeys(e, allowDecimal = false) {
  const blocked = allowDecimal ? ['-', '+', 'e', 'E'] : ['-', '+', 'e', 'E', '.', ','];
  if (blocked.includes(e.key)) {
    e.preventDefault();
  }
}

function calculateTotalSiblings(data) {
  if (!data) return 0;
  return (
    (Number(data.kardes_okul_oncesi_ilkogretim) || 0) +
    (Number(data.kardes_lise) || 0) +
    (Number(data.kardes_uni_kent_ici) || 0) +
    (Number(data.kardes_uni_kent_disi) || 0)
  );
}

function validateStudentForm(formData) {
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

const handleStudentFormPrint = () => {
  const resetPrintMode = () => document.body.classList.remove('student-form-printing');
  document.body.classList.add('student-form-printing');
  window.addEventListener('afterprint', resetPrintMode, { once: true });
  window.print();
};

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// ==============================================================================
// SVG İKONLARI (Selçuk Üniversitesi Tasarım Sistemine Uyumlu)
// ==============================================================================
const Icons = {
  GraduationCap: ({ className = "w-5 h-5" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-5.825-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5" />
    </svg>
  ),
  User: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  ),
  Lock: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  ),
  CheckCircle: ({ className = "w-5 h-5" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Logout: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  ),
  FileText: ({ className = "w-5 h-5" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  Search: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  ),
  X: ({ className = "w-5 h-5" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
  Building: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  ),
  ShieldCheck: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
  Printer: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4H7v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
  ),
  Users: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  ),
  Phone: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
    </svg>
  ),
  Mail: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  Heart: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
    </svg>
  ),
  AlertCircle: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  RefreshCw: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  )
};

// ==============================================================================
// 1. GİRİŞ SAYFASI (LOGIN PAGE)
// ==============================================================================
function LoginPage() {
  const { login } = useAuth();
  const [loginType, setLoginType] = useState('student');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLoginTypeChange = (type) => {
    setLoginType(type);
    setUsername('');
    setPassword('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loginType === 'student' && !/^[0-9]+$/.test(username)) {
      setError('Öğrenci numarası yalnızca rakamlardan oluşmalıdır.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await login(username.trim(), password.trim(), loginType === 'student' ? 'OGRENCI' : 'DANISMAN');
    } catch (err) {
      setError(err.message || 'Giriş başarısız. Lütfen kullanıcı bilgilerinizi kontrol ediniz.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (user, pass, type) => {
    setLoginType(type);
    setUsername(user);
    setPassword(pass);
    setLoading(true);
    setError('');
    try {
      await login(user, pass, type === 'student' ? 'OGRENCI' : 'DANISMAN');
    } catch (err) {
      setError(err.message || 'Giriş başarısız.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page grid min-h-0 overflow-hidden bg-white lg:grid-cols-[minmax(300px,24.4%)_1fr]">
      <aside className="login-brand-panel relative isolate flex h-[78px] min-h-0 flex-row items-center overflow-hidden bg-gradient-to-br from-[#294f91] to-[#365fa2] px-4 py-2 text-left text-white sm:px-6 lg:h-full lg:flex-col lg:justify-center lg:px-8 lg:py-12 lg:text-center">
        <div className="relative z-10 flex w-full flex-row items-center gap-3 lg:flex-col">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#f2c14e] bg-white p-1.5 shadow-lg sm:h-14 sm:w-14 lg:mb-7 lg:h-36 lg:w-36 lg:p-2">
            <img
              src={selcukLogo}
              alt="Selçuk Üniversitesi Logosu"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="max-w-[250px] text-base font-bold leading-tight tracking-tight text-white sm:text-lg lg:max-w-sm lg:text-3xl">
            Öğrenci Danışmanlık Otomasyonu
          </h1>
        </div>

        <svg className="login-wave login-wave-back hidden lg:block" viewBox="0 0 2880 180" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 94C240 42 480 42 720 94C960 146 1200 146 1440 94C1680 42 1920 42 2160 94C2400 146 2640 146 2880 94V180H0V94Z" fill="#cbd6e8" />
        </svg>
        <svg className="login-wave login-wave-front hidden lg:block" viewBox="0 0 2880 180" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 126C240 90 480 90 720 126C960 162 1200 162 1440 126C1680 90 1920 90 2160 126C2400 162 2640 162 2880 126V180H0V126Z" fill="#fff" />
        </svg>
      </aside>

      <section className="login-main flex min-h-0 items-center justify-center overflow-hidden px-3 py-2 sm:px-6 sm:py-3 lg:px-10 lg:py-6">
        <div className="w-full max-w-[540px]">
          <div className="login-card relative rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-[0_18px_55px_rgba(15,35,70,0.10)] sm:px-7 sm:py-5 lg:py-6">
            <div className="absolute left-0 right-0 top-0 h-1.5 rounded-t-2xl bg-[#f2c14e]"></div>
            <div className="login-card-header mb-4 text-center">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#31569a]">Selçuk Üniversitesi</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {loginType === 'student' ? 'Öğrenci Girişi' : 'Personel Girişi'}
              </h2>
              <div className="mx-auto mt-2 h-1 w-14 rounded-full bg-[#f2c14e]"></div>
            </div>

            <div className="login-type-switch mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="group" aria-label="Giriş türü">
              <button
                type="button"
                aria-pressed={loginType === 'student'}
                onClick={() => handleLoginTypeChange('student')}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${loginType === 'student'
                  ? 'bg-white text-[#31569a] shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                <Icons.User className="h-4 w-4" />
                <span>Öğrenci</span>
              </button>
              <button
                type="button"
                aria-pressed={loginType === 'personnel'}
                onClick={() => handleLoginTypeChange('personnel')}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${loginType === 'personnel'
                  ? 'bg-white text-[#31569a] shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                <Icons.Building className="h-4 w-4" />
                <span>Personel</span>
              </button>
            </div>

            {error && (
              <div className="mb-5 flex items-center space-x-2 rounded-lg border-l-4 border-red-600 bg-red-50 p-3 text-sm text-red-700">
                <Icons.AlertCircle className="h-4 w-4 flex-shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="login-form space-y-3">
              <div className="login-floating-field">
                <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-3 text-slate-400">
                  <Icons.User className="h-4 w-4" />
                </div>
                <input
                  id="login-username"
                  type="text"
                  inputMode={loginType === 'student' ? 'numeric' : 'email'}
                  value={username}
                  onChange={(e) =>
                    setUsername(
                      loginType === 'student'
                        ? e.target.value.replace(/[^0-9]/g, '')
                        : e.target.value,
                    )
                  }
                  placeholder=" "
                  className="peer h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pb-1 pl-10 pr-3 pt-4 text-base text-slate-800 transition-colors focus:border-[#31569a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#31569a]/20"
                  required
                />
                <label htmlFor="login-username" className="login-floating-label">
                  {loginType === 'student' ? 'Öğrenci Numarası' : 'Kurumsal E-posta'}
                </label>
              </div>

              <div className="login-floating-field">
                <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-3 text-slate-400">
                  <Icons.Lock className="h-4 w-4" />
                </div>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=" "
                  className="peer h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pb-1 pl-10 pr-3 pt-4 text-base text-slate-800 transition-colors focus:border-[#31569a] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#31569a]/20"
                  required
                />
                <label htmlFor="login-password" className="login-floating-label">
                  Şifre
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-1 flex w-full items-center justify-center space-x-2 rounded-lg bg-[#31569a] px-4 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#264783] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <span>Giriş Yapılıyor...</span>
                ) : (
                  <>
                    <span>Giriş Yap</span>
                    <svg className="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            <div className="login-quick-section mt-4 border-t border-slate-200 pt-3">
              <div className="mb-2 text-center">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Test & Demo Hızlı Giriş Seçenekleri
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {loginType === 'personnel' && advisorDemoAccounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => handleQuickLogin(account.email, account.password, 'personnel')}
                    className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                  >
                    <span className="font-bold">{account.name}</span>
                  </button>
                ))}

                {loginType === 'student' && studentDemoAccounts.map((account) => (
                  <button
                    key={account.number}
                    type="button"
                    onClick={() => handleQuickLogin(account.number, account.password, 'student')}
                    className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                  >
                    <span className="font-bold">{account.name}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>

          <p className="mt-2 text-center text-xs leading-relaxed text-slate-500">
            Selçuk Üniversitesi Bilgi İşlem Daire Başkanlığı
          </p>
        </div>
      </section>
    </div>
  );
}

// ==============================================================================
// 2. DANIŞMAN PORTALI
// ==============================================================================
function AdvisorDashboard({
  onAcademicUnitChange,
  scholarshipCriteria = DEFAULT_SCHOLARSHIP_CRITERIA,
  criteriaMeta = null
}) {
  const { token, user } = useAuth();
  const [advisorData, setAdvisorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [advisorView, setAdvisorView] = useState('students');
  const [notesInitialSelected, setNotesInitialSelected] = useState([]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Filtreler
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [advancedFilters, setAdvancedFilters] = useState(EMPTY_ADVANCED_FILTERS);
  const [studentPage, setStudentPage] = useState(1);
  const studentListSectionRef = useRef(null);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [advancedFilterTab, setAdvancedFilterTab] = useState('academic');
  const [customFiltersOpen, setCustomFiltersOpen] = useState(false);
  const [customFilterCriteria, setCustomFilterCriteria] = useState([]);
  const [studentsExporting, setStudentsExporting] = useState(false);
  const [selectedStudentNos, setSelectedStudentNos] = useState([]);
  const [zimbraSendOpen, setZimbraSendOpen] = useState(false);
  const [selectedZimbraTemplateId, setSelectedZimbraTemplateId] = useState('');
  const [zimbraCustomTemplate, setZimbraCustomTemplate] = useState({ subject: '', body: '' });
  const [zimbraTemplates, setZimbraTemplates] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('selcuk_zimbra_templates') || '[]');
      if (Array.isArray(saved)) return saved;
    } catch {
      // Boş şablon listesi kullanılacak.
    }
    return [];
  });

  // Öğrenci Detayı / Çekmece
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [activeDrawerTab, setActiveDrawerTab] = useState('all');
  const [studentNotes, setStudentNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesExporting, setNotesExporting] = useState(false);
  const [notesError, setNotesError] = useState(null);
  const [notesExportScope, setNotesExportScope] = useState('STUDENT');
  const [notesExportFormat, setNotesExportFormat] = useState('xlsx');
  const [noteType, setNoteType] = useState('GENEL');
  const [noteContent, setNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState(null);

  const fetchAdvisorData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/advisors/me/students`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: Danışmanlık verileri alınamadı.`);
      const data = await res.json();
      if (data.success) {
        setAdvisorData(data.data);
        onAcademicUnitChange?.('Danışmanlık Portalı');
      } else {
        throw new Error(data.error || 'Veri yüklenemedi.');
      }
    } catch (err) {
      setError(err.message);
      onAcademicUnitChange?.('Danışmanlık Portalı');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdvisorData();
  }, []);

  useEffect(() => {
    if (!selectedStudent) return;

    window.scrollTo({ top: 0, behavior: 'smooth' });
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedStudent(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedStudent]);

  const fetchStudentNotes = async (studentNo) => {
    setNotesLoading(true);
    setNotesError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(studentNo)}/notes`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notları alınamadı.');
      }
      setStudentNotes(data.data);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setNotesLoading(false);
    }
  };

  const handleOpenStudentDetail = async (ogrenciNo) => {
    setDrawerLoading(true);
    setSelectedStudent({ ogrenci_no: ogrenciNo, ad_soyad: 'Yükleniyor...' });
    setActiveDrawerTab('all');
    setStudentNotes([]);
    setNotesError(null);
    setNoteContent('');
    setEditingNoteId(null);
    try {
      const res = await fetch(`${API_BASE_URL}/students/${ogrenciNo}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Öğrenci bilgileri alınamadı.');
      }
      setSelectedStudent(data.data);
      await fetchStudentNotes(ogrenciNo);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleSaveStudentNote = async (event) => {
    event.preventDefault();
    if (!selectedStudent) return;
    setNotesSaving(true);
    setNotesError(null);
    const notesUrl = `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(selectedStudent.ogrenci_no)}/notes`;
    const isEditing = editingNoteId !== null;

    try {
      const res = await fetch(
        isEditing ? `${notesUrl}/${editingNoteId}` : notesUrl,
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ not_turu: noteType, icerik: noteContent })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notu kaydedilemedi.');
      }
      setStudentNotes((current) => (
        isEditing
          ? current.map((note) => note.id === data.data.id ? data.data : note)
          : [data.data, ...current]
      ));
      setNoteContent('');
      setNoteType('GENEL');
      setEditingNoteId(null);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setNotesSaving(false);
    }
  };

  const handleDeleteStudentNote = async (noteId) => {
    if (!selectedStudent || !window.confirm('Bu danışman notunu silmek istiyor musunuz?')) return;
    setNotesSaving(true);
    setNotesError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(selectedStudent.ogrenci_no)}/notes/${noteId}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notu silinemedi.');
      }
      setStudentNotes((current) => current.filter((note) => note.id !== noteId));
      if (editingNoteId === noteId) {
        setEditingNoteId(null);
        setNoteContent('');
        setNoteType('GENEL');
      }
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setNotesSaving(false);
    }
  };

  const handleExportStudentNotes = async () => {
    if (!selectedStudent) return;
    setNotesExporting(true);
    setNotesError(null);
    try {
      const students = notesExportScope === 'ALL'
        ? advisorData?.ogrenciler || []
        : [selectedStudent];
      const studentsByNo = new Map(
        students.map((student) => [student.ogrenci_no, student])
      );
      let notesToExport = studentNotes;

      if (notesExportScope === 'ALL') {
        notesToExport = (await Promise.all(students.map(async (student) => {
          const res = await fetch(
            `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(student.ogrenci_no)}/notes`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const data = await res.json();
          if (!res.ok || !data.success) {
            throw new Error(data.error || `${student.ad_soyad} için notlar alınamadı.`);
          }
          return data.data;
        }))).flat();
      }

      const fileContent = notesExportFormat === 'csv'
        ? createNotesCsv(notesToExport, studentsByNo)
        : await createNotesWorkbook(notesToExport, studentsByNo);
      const mimeType = notesExportFormat === 'csv'
        ? 'text/csv;charset=utf-8'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const fileName = notesExportScope === 'ALL'
        ? 'danisman-notlari'
        : `${selectedStudent.ogrenci_no}-danisman-notlari`;
      const blob = new Blob([fileContent], { type: mimeType });
      const fileUrl = window.URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = `${fileName}.${notesExportFormat}`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setNotesError(err.message || 'Danışman notları dışa aktarılamadı.');
    } finally {
      setNotesExporting(false);
    }
  };

  const handleExportStudentsList = async (studentsList, filePrefix = 'ogrenci-filtre-sonuclari') => {
    setStudentsExporting(true);
    setError(null);
    try {
      const workbookBytes = await createStudentListWorkbook(studentsList, scholarshipCriteria);
      const fileUrl = window.URL.createObjectURL(new Blob([workbookBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }));
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = `${filePrefix}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setError(err.message || 'Öğrenciler dışa aktarılamadı.');
    } finally {
      setStudentsExporting(false);
    }
  };

  const handleExportFilteredStudents = () => handleExportStudentsList(
    selectedStudents.length > 0 ? selectedStudents : filteredStudents,
    selectedStudents.length > 0 ? 'secilen-ogrenciler' : 'ogrenci-listesi'
  );

  const handleExportSingleStudent = async () => {
    if (!selectedStudent) return;
    setStudentsExporting(true);
    setError(null);
    try {
      const workbookBytes = await createSingleStudentWorkbook(selectedStudent, scholarshipCriteria);
      const fileUrl = window.URL.createObjectURL(new Blob([workbookBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }));
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = `${selectedStudent.ogrenci_no}-bilgi-formu.xlsx`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setError(err.message || 'Öğrenci formu Excel olarak dışa aktarılamadı.');
    } finally {
      setStudentsExporting(false);
    }
  };

  const updateAdvancedFilterField = (field, value) => {
    setAdvancedFilters((current) => ({ ...current, [field]: value }));
  };

  const removeAdvancedFilterKeys = (keys) => {
    setAdvancedFilters((current) => {
      const next = { ...current };
      keys.forEach((key) => {
        next[key] = '';
      });
      return next;
    });
  };

  const clearStudentFilters = () => {
    setSearchTerm('');
    setClassFilter('ALL');
    setStatusFilter('ALL');
    setAdvancedFilters(EMPTY_ADVANCED_FILTERS);
    setCustomFilterCriteria([]);
  };

  const addCustomFilter = () => {
    const firstField = customFilterFields[0];
    if (!firstField) return;
    setCustomFilterCriteria((current) => [
      ...current,
      { id: `${Date.now()}-${current.length}`, field: firstField.key, operator: 'contains', value: '', secondValue: '' }
    ]);
  };

  const updateCustomFilter = (id, patch) => {
    setCustomFilterCriteria((current) => current.map((criterion) => (
      criterion.id === id ? { ...criterion, ...patch } : criterion
    )));
  };

  const removeCustomFilter = (id) => {
    setCustomFilterCriteria((current) => current.filter((criterion) => criterion.id !== id));
  };

  const persistZimbraTemplates = (nextTemplates) => {
    setZimbraTemplates(nextTemplates);
    localStorage.setItem('selcuk_zimbra_templates', JSON.stringify(nextTemplates));
  };

  const addZimbraTemplateRow = () => {
    const next = addZimbraTemplate(
      zimbraTemplates,
      `Yeni şablon ${zimbraTemplates.length + 1}`,
      '',
      ''
    );
    persistZimbraTemplates(next);
  };

  const editZimbraTemplate = (templateId, patch) => {
    persistZimbraTemplates(updateZimbraTemplate(zimbraTemplates, templateId, patch));
  };

  const removeZimbraTemplateRow = (templateId) => {
    const next = deleteZimbraTemplate(zimbraTemplates, templateId);
    persistZimbraTemplates(next);
    if (selectedZimbraTemplateId === templateId) setSelectedZimbraTemplateId('');
  };

  const activeAdvancedFilterChips = useMemo(
    () => getActiveFilterChips(advancedFilters),
    [advancedFilters]
  );

  const customFilterFields = useMemo(
    () => getCustomFilterFields(advisorData?.ogrenciler || []),
    [advisorData]
  );

  // İstatistiksel Özet Hesaplamaları
  const stats = useMemo(() => {
    const list = advisorData?.ogrenciler || [];
    const total = list.length;
    const graduationEligible = list.filter((student) => student.mezun_olabilir).length;
    const specialNeeds = list.filter(
      (s) => (s.engel_durumu && s.engel_durumu !== 'YOK') || (s.kronik_hastalik_durumu && s.kronik_hastalik_durumu !== 'YOK')
    ).length;
    const scholarshipCount = list.filter((s) => s.burs_aliyor_mu === 'EVET').length;

    return { total, graduationEligible, specialNeeds, scholarshipCount };
  }, [advisorData]);

  // Filtreleme Mantığı
  const filteredStudents = useMemo(() => {
    if (!advisorData?.ogrenciler) return [];
    const basicFilteredStudents = advisorData.ogrenciler.filter((std) => {
      const term = searchTerm.toLowerCase().trim();
      const matchSearch =
        !term ||
        std.ad_soyad?.toLowerCase().includes(term) ||
        std.ogrenci_no?.toLowerCase().includes(term);

      const matchClass = classFilter === 'ALL' || std.sinif?.toString() === classFilter;
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'SPECIAL' &&
          ((std.engel_durumu && std.engel_durumu !== 'YOK') ||
            (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK')));

      return matchSearch && matchClass && matchStatus;
    });
    const advancedFilteredStudents = filterStudentsByAdvancedForm(
      basicFilteredStudents,
      advancedFilters,
      scholarshipCriteria
    );
    return filterStudentsByCustomCriteria(advancedFilteredStudents, customFilterCriteria);
  }, [advisorData, searchTerm, classFilter, statusFilter, advancedFilters, scholarshipCriteria, customFilterCriteria]);

  const studentsPerPage = 20;
  const studentPageCount = Math.max(1, Math.ceil(filteredStudents.length / studentsPerPage));
  const currentStudentPage = Math.min(studentPage, studentPageCount);
  const paginatedStudents = filteredStudents.slice(
    (currentStudentPage - 1) * studentsPerPage,
    currentStudentPage * studentsPerPage
  );
  const firstStudentIndex = filteredStudents.length === 0
    ? 0
    : (currentStudentPage - 1) * studentsPerPage + 1;
  const lastStudentIndex = Math.min(currentStudentPage * studentsPerPage, filteredStudents.length);

  useEffect(() => {
    setStudentPage(1);
  }, [filteredStudents]);

  const allVisibleStudentsSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((student) => selectedStudentNos.includes(student.ogrenci_no));
  const selectedStudents = useMemo(
    () => (advisorData?.ogrenciler || []).filter((student) =>
      selectedStudentNos.includes(student.ogrenci_no)
    ),
    [advisorData, selectedStudentNos]
  );
  const selectedRecipientEmails = useMemo(
    () => getStudentEmailRecipients(selectedStudents.map((student) => student.ogrenci_no)),
    [selectedStudents]
  );

  const toggleStudentSelection = (studentNo) => {
    setSelectedStudentNos((current) =>
      current.includes(studentNo)
        ? current.filter((selectedNo) => selectedNo !== studentNo)
        : [...current, studentNo]
    );
  };

  const toggleVisibleStudents = () => {
    const visibleStudentNos = filteredStudents.map((student) => student.ogrenci_no);
    setSelectedStudentNos((current) => {
      const selectedNos = new Set(current);
      if (visibleStudentNos.every((studentNo) => selectedNos.has(studentNo))) {
        visibleStudentNos.forEach((studentNo) => selectedNos.delete(studentNo));
      } else {
        visibleStudentNos.forEach((studentNo) => selectedNos.add(studentNo));
      }
      return [...selectedNos];
    });
  };

  const changeStudentPage = (nextPage) => {
    setStudentPage(nextPage);
    studentListSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-base font-medium text-[#666666]">Danışmanlık verileri yükleniyor...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1480px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="bg-red-50 border border-red-200 rounded-md p-6 text-center space-y-3">
          <Icons.AlertCircle className="w-8 h-8 mx-auto text-red-600" />
          <h2 className="text-lg font-bold text-red-800">Veriler Yüklenirken Bir Hata Oluştu</h2>
          <p className="text-sm text-red-600 leading-relaxed">{error}</p>
          <button
            onClick={fetchAdvisorData}
            className="px-5 py-2 bg-[#003366] text-white text-sm font-semibold rounded hover:bg-[#002244] transition-colors"
          >
            Tekrar Dene
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`student-portal-container w-full ${selectedStudent
      ? 'mx-auto h-full min-h-0 max-w-[1480px] flex-1 overflow-y-auto px-4 py-3 space-y-3 sm:px-6 lg:px-8'
      : 'h-full min-h-0 max-w-none flex-1 overflow-hidden py-0 space-y-0'}`}>
      {selectedStudent && !drawerLoading && (
        <StudentPrintDocument formData={selectedStudent} />
      )}
      {!selectedStudent && (
        <article className="student-print-document" aria-hidden="true">
          <header className="student-print-header">
            <img src={selcukLogo} alt="" />
            <div className="student-print-institution">
              <strong>T.C.</strong>
              <strong>SELÇUK ÜNİVERSİTESİ</strong>
              <strong>ÖĞRENCİ DANIŞMANLIK LİSTESİ</strong>
            </div>
            <table className="student-print-meta">
              <tbody>
                <tr><th>Danışman</th><td>{advisorData?.ad_soyad || '—'}</td></tr>
                <tr><th>Tarih</th><td>{new Date().toLocaleDateString('tr-TR')}</td></tr>
                <tr><th>Öğrenci Sayısı</th><td>{(selectedStudents.length > 0 ? selectedStudents : filteredStudents).length}</td></tr>
              </tbody>
            </table>
          </header>

          <table className="student-print-table">
            <thead>
              <tr>
                <th>#</th>
                <th>ÖĞRENCİ NO</th>
                <th>AD SOYAD</th>
                <th>SINIF</th>
                <th>GANO</th>
                <th>CEP TEL</th>
                <th>E-POSTA</th>
                <th>İKAMET</th>
                <th>AİLE İLİ</th>
                <th>BURS</th>
                <th>PUAN</th>
              </tr>
            </thead>
            <tbody>
              {(selectedStudents.length > 0 ? selectedStudents : filteredStudents).map((std, idx) => {
                const score = calculateScholarshipScore(std, scholarshipCriteria);
                return (
                  <tr key={std.ogrenci_no}>
                    <td>{idx + 1}</td>
                    <td>{std.ogrenci_no}</td>
                    <td>{std.ad_soyad}</td>
                    <td>{std.sinif}</td>
                    <td>{std.gano ?? '—'}</td>
                    <td>{std.cep_tel || '—'}</td>
                    <td>{std.eposta || '—'}</td>
                    <td>{std.ikamet_turu || '—'}</td>
                    <td>{std.aile_ili || '—'}</td>
                    <td>{std.burs_aliyor_mu || 'HAYIR'}</td>
                    <td>{score.toplam}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </article>
      )}
      {!selectedStudent && (
        <>
          {isMobileSidebarOpen && (
            <button
              type="button"
              aria-label="Menüyü kapat"
              onClick={() => setIsMobileSidebarOpen(false)}
              className="fixed inset-0 top-[76px] z-20 bg-slate-950/35 backdrop-blur-[1px] lg:hidden"
            />
          )}
          <div className="advisor-dashboard-shell flex h-full min-h-0 min-w-0 items-stretch overflow-hidden">
          <aside id="advisor-dashboard-sidebar" className={`fixed left-0 top-[76px] z-30 flex h-[calc(100dvh-76px)] w-[min(84vw,280px)] flex-col overflow-y-auto border-r border-slate-200 bg-white p-3 shadow-xl transition-[transform,width] duration-200 ease-out lg:static lg:h-full lg:shrink-0 lg:shadow-none ${
            isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } ${isSidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[240px]'}`}>
            <div className={`flex justify-end ${isSidebarCollapsed ? 'lg:justify-center' : ''}`}>
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(false)}
                aria-label="Menüyü kapat"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#003366] lg:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
                aria-label={isSidebarCollapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
                aria-expanded={!isSidebarCollapsed}
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#003366] lg:flex"
              >
                {isSidebarCollapsed
                  ? <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            <nav aria-label="Danışman paneli" className="mt-2 flex flex-col gap-1.5 pb-1">
              {[
                { id: 'students', label: 'Öğrenciler', Icon: UsersRound },
                { id: 'office_hours', label: 'Görüşme Saatleri', Icon: CalendarClock },
                { id: 'documents', label: 'Gelen Belgeler', Icon: FileUp },
                { id: 'email_templates', label: 'E-posta Şablonları', Icon: Mail, count: zimbraTemplates.length },
                { id: 'notes', label: 'Danışman Notları', Icon: StickyNote },
                { id: 'scholarship', label: 'Burs Puan Sıralaması', Icon: Award }
              ].map(({ id, label, Icon, count }) => {
                const isActive = advisorView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    title={isSidebarCollapsed ? label : undefined}
                    onClick={() => {
                      if (id === 'notes') setNotesInitialSelected(selectedStudentNos);
                      setAdvisorView(id);
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`group flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C] focus-visible:ring-offset-2 ${
                      isSidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                    } ${
                      isActive
                        ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366] shadow-sm'
                        : 'border-transparent bg-white text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-[#003366]'
                    }`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isActive ? 'bg-white text-[#003366]' : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-[#003366]'
                    }`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className={`min-w-0 flex-1 truncate ${isSidebarCollapsed ? 'lg:hidden' : ''}`}>{label}</span>
                    {count !== undefined && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive ? 'bg-white text-[#003366]' : 'bg-slate-100 text-slate-500'
                      } ${isSidebarCollapsed ? 'lg:hidden' : ''}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
          <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8">
            <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-expanded={isMobileSidebarOpen}
                aria-controls="advisor-dashboard-sidebar"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#003366] shadow-sm transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C]"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
                Menü
              </button>
              <span className="truncate text-xs font-semibold text-slate-500">
                {advisorView === 'students' ? 'Öğrenciler'
                  : advisorView === 'office_hours' ? 'Görüşme Saatleri'
                    : advisorView === 'documents' ? 'Gelen Belgeler'
                      : advisorView === 'email_templates' ? 'E-posta Şablonları'
                        : advisorView === 'notes' ? 'Danışman Notları'
                          : 'Burs Puan Sıralaması'}
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 sm:gap-5">
      {!selectedStudent && advisorView === 'scholarship' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorScholarshipRankingView
            students={advisorData?.ogrenciler || []}
            criteria={scholarshipCriteria}
            meta={criteriaMeta}
            onOpenStudent={(studentNo) => {
              setAdvisorView('students');
              handleOpenStudentDetail(studentNo);
            }}
            onExport={(rankedList) => handleExportStudentsList(rankedList, 'burs-puan-siralamasi')}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'email_templates' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#003366]">E-posta Şablonları</h2>
              <p className="mt-1 text-xs text-slate-500">
                Öğrencilere göndereceğiniz e-posta şablonlarını oluşturabilir, güncelleyebilir ve silebilirsiniz.
              </p>
            </div>
            <button
              type="button"
              onClick={addZimbraTemplateRow}
              className="rounded-lg border border-[#003366] px-3 py-2 text-xs font-bold text-[#003366] hover:bg-blue-50"
            >
              + Yeni şablon
            </button>
          </div>

          {zimbraTemplates.length === 0 ? (
            <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
                <Mail className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">Henüz e-posta şablonu yok</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">Yeni şablon oluşturarak öğrencilere göndereceğiniz mesajları kaydedin.</p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1">
              {zimbraTemplates.map((template) => (
                <div key={template.id} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 lg:grid-cols-[minmax(180px,0.25fr)_minmax(220px,0.35fr)_1fr_auto]">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Şablon adı</label>
                    <input
                      value={template.name}
                      onChange={(event) => editZimbraTemplate(template.id, { name: event.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#003366]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Konu</label>
                    <input
                      value={template.subject}
                      onChange={(event) => editZimbraTemplate(template.id, { subject: event.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#003366]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Mesaj metni</label>
                    <textarea
                      rows="5"
                      value={template.body}
                      onChange={(event) => editZimbraTemplate(template.id, { body: event.target.value })}
                      className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#003366]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeZimbraTemplateRow(template.id)}
                    className="self-end rounded-lg border border-red-200 px-3 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    Sil
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {!selectedStudent && advisorView === 'notes' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorNotesPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            students={advisorData?.ogrenciler || []}
            initialSelectedStudentNos={notesInitialSelected}
            onOpenStudent={(studentNo) => {
              setAdvisorView('students');
              handleOpenStudentDetail(studentNo);
            }}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'documents' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorDocumentsPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            students={advisorData?.ogrenciler || []}
            onOpenStudent={(studentNo) => {
              setAdvisorView('students');
              handleOpenStudentDetail(studentNo);
            }}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'office_hours' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorOfficeHoursPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            advisorName={advisorData?.ad_soyad || user?.ad_soyad || ''}
            advisorEmail={advisorData?.eposta || user?.eposta || user?.username || ''}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'students' && (
      <>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border border-l-4 border-slate-200 border-l-[#F2C94C] bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Danışmanlığınızdaki öğrenciler</div>
            <div className="mt-1 text-2xl font-bold text-[#003366]">{stats.total}</div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.Users className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Mezuniyet durumu</div>
            <div className="mt-1 space-y-0.5 text-xs font-semibold text-slate-700">
              <div><span className="text-[#003366]">{stats.graduationEligible}</span> Mezuniyete uygun</div>
            </div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.GraduationCap className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Sağlık ve özel durum</div>
            <div className="mt-1 text-2xl font-bold text-[#003366]">{stats.specialNeeds}</div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.Heart className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Burs alan öğrenciler</div>
            <div className="mt-1 text-2xl font-bold text-[#003366]">{stats.scholarshipCount}</div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.CheckCircle className="h-5 w-5" />
          </div>
        </div>
      </div>

      <section ref={studentListSectionRef} className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="shrink-0 space-y-4 border-b border-slate-100 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Öğrenciler</h2>
              <p className="mt-1 text-sm text-slate-500">Öğrenci bilgilerini ve formlarını buradan görüntüleyin.</p>
            </div>
            <button
              type="button"
              onClick={fetchAdvisorData}
              title="Listeyi yenile"
              aria-label="Öğrenci listesini yenile"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFF7D6]"
            >
              <Icons.RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(240px,1fr)_auto]">
            <div className="relative">
              <Icons.Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ad veya öğrenci numarasıyla ara"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#F2C94C] focus:bg-white focus:ring-2 focus:ring-[#F2C94C]/30"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <SelectField
                aria-label="Sınıfa göre filtrele"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="min-w-0"
              >
                <option value="ALL">Tüm sınıflar</option>
                {['1', '2', '3', '4'].map((cls) => <option key={cls} value={cls}>{cls}. Sınıf</option>)}
              </SelectField>
              <SelectField
                aria-label="Özel duruma göre filtrele"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-w-0"
                wrapperClassName="sm:col-span-2 lg:col-span-1"
              >
                <option value="ALL">Tüm durumlar</option>
                <option value="SPECIAL">Sağlık / engel bildirimi olanlar</option>
              </SelectField>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70">
            <button
              type="button"
              aria-expanded={advancedFiltersOpen}
              onClick={() => setAdvancedFiltersOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-100/60"
            >
              <span className="flex items-center gap-2">
                <svg className={`h-4 w-4 shrink-0 text-[#003366] transition-transform ${advancedFiltersOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
                <span className="text-sm font-semibold text-[#003366]">Gelişmiş filtreler</span>
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${activeAdvancedFilterChips.length > 0 || customFilterCriteria.length > 0 ? 'bg-[#FFF7D6] text-[#6B5300]' : 'bg-white text-slate-600 border border-slate-200'}`}>
                {activeAdvancedFilterChips.length + customFilterCriteria.length} etkin
              </span>
            </button>

            {customFiltersOpen && (
              <div className="space-y-2 border-t border-slate-200 bg-white px-4 py-3">
                {customFilterCriteria.length === 0 ? (
                  <p className="text-xs text-slate-500">Alan, koşul ve değer seçerek öğrencileri daraltın.</p>
                ) : customFilterCriteria.map((criterion) => {
                  const field = customFilterFields.find((item) => item.key === criterion.field) || customFilterFields[0];
                  const operators =
                    field?.type === 'number' ? customNumberOperators :
                    field?.type === 'date' ? customDateOperators :
                    field?.type === 'choice' || field?.type === 'boolean' ? customChoiceOperators :
                    customTextOperators;
                  const needsValue = !['is_empty', 'is_not_empty'].includes(criterion.operator);

                  return (
                    <div key={criterion.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 md:grid-cols-[1fr_0.8fr_1fr_auto]">
                      <SelectField
                        aria-label="Özel filtre alanı"
                        value={criterion.field}
                        onChange={(e) => {
                          const nextField = customFilterFields.find((item) => item.key === e.target.value);
                          const nextOperator = nextField?.type === 'number' || nextField?.type === 'date' || nextField?.type === 'choice' || nextField?.type === 'boolean'
                            ? 'equals'
                            : 'contains';
                          updateCustomFilter(criterion.id, { field: e.target.value, operator: nextOperator, value: '', secondValue: '' });
                        }}
                      >
                        {customFilterFields.map((item) => (
                          <option key={item.key} value={item.key}>{item.label}</option>
                        ))}
                      </SelectField>
                      <SelectField
                        aria-label="Özel filtre koşulu"
                        value={criterion.operator}
                        onChange={(e) => updateCustomFilter(criterion.id, { operator: e.target.value, secondValue: '' })}
                      >
                        {operators.map((operator) => (
                          <option key={operator.value} value={operator.value}>{operator.label}</option>
                        ))}
                      </SelectField>
                      {needsValue && (
                        field?.type === 'choice' ? (
                          <SelectField value={criterion.value} onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}>
                            <option value="">Seçin</option>
                            {field.options.map((option) => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </SelectField>
                        ) : field?.type === 'boolean' ? (
                          <SelectField value={criterion.value} onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}>
                            <option value="">Seçin</option>
                            <option value="EVET">Evet</option>
                            <option value="HAYIR">Hayır</option>
                          </SelectField>
                        ) : (
                          <input
                            type={field?.type === 'number' ? 'number' : field?.type === 'date' ? 'date' : 'text'}
                            value={criterion.value}
                            onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                            placeholder={field?.type === 'number' ? 'Değer' : field?.type === 'date' ? 'Tarih' : 'Örn. bil'}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                          />
                        )
                      )}
                      <button
                        type="button"
                        aria-label="Bu özel filtreyi kaldır"
                        onClick={() => removeCustomFilter(criterion.id)}
                        className="justify-self-end rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-500 hover:border-red-200 hover:text-red-700"
                      >
                        Sil
                      </button>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={addCustomFilter} className="rounded-lg border border-[#003366] px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50">
                    + Filtre ekle
                  </button>
                  {customFilterCriteria.length > 0 && (
                    <button type="button" onClick={() => setCustomFilterCriteria([])} className="text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-red-700">
                      Tümünü temizle
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeAdvancedFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 bg-white/80 px-4 py-2">
                {activeAdvancedFilterChips.map((chip) => (
                  <span
                    key={chip.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C94C]/80 bg-[#FFFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#003366]"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      aria-label={`${chip.label} filtresini kaldır`}
                      onClick={() => removeAdvancedFilterKeys(chip.keys)}
                      className="rounded-full text-slate-400 transition-colors hover:text-red-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setAdvancedFilters(EMPTY_ADVANCED_FILTERS)}
                  className="ml-1 text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-red-700"
                >
                  Temizle
                </button>
              </div>
            )}

            {advancedFiltersOpen && (
              <div className="space-y-3 border-t border-slate-200 bg-white px-4 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                    {[
                      { id: 'academic', label: 'Akademik' },
                      { id: 'personal', label: 'Kişisel & Sağlık' },
                      { id: 'family', label: 'Aile & Destekler' },
                      { id: 'custom', label: 'Özel' }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAdvancedFilterTab(tab.id)}
                        className={`rounded-md px-3 py-1.5 transition-colors ${advancedFilterTab === tab.id
                          ? 'bg-white text-[#003366] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {activeAdvancedFilterChips.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAdvancedFilters(EMPTY_ADVANCED_FILTERS)}
                        className="text-xs font-semibold text-slate-500 hover:text-red-700"
                      >
                        Temizle
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAdvancedFiltersOpen(false)}
                      className="rounded-lg bg-[#003366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#002244]"
                    >
                      Kapat
                    </button>
                  </div>
                </div>

                {advancedFilterTab === 'academic' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">GANO</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          inputMode="decimal"
                          maxLength={4}
                          value={advancedFilters.ganoMin}
                          onChange={(e) => updateAdvancedFilterField('ganoMin', formatGanoInput(e.target.value, advancedFilters.ganoMin))}
                          placeholder="Min (0.00)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          maxLength={4}
                          value={advancedFilters.ganoMax}
                          onChange={(e) => updateAdvancedFilterField('ganoMax', formatGanoInput(e.target.value, advancedFilters.ganoMax))}
                          placeholder="Max (4.00)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Burs Puanı</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max="150"
                          value={advancedFilters.bursPuaniMin}
                          onChange={(e) => updateAdvancedFilterField('bursPuaniMin', e.target.value)}
                          placeholder="Min (70)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="number"
                          min="0"
                          max="150"
                          value={advancedFilters.bursPuaniMax}
                          onChange={(e) => updateAdvancedFilterField('bursPuaniMax', e.target.value)}
                          placeholder="Max"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Öğretim Türü</span>
                      <SelectField
                        value={advancedFilters.ogretimTuru}
                        onChange={(e) => updateAdvancedFilterField('ogretimTuru', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="N.Ö.">N.Ö.</option>
                        <option value="İ.Ö.">İ.Ö.</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Mezuniyet</span>
                      <SelectField
                        value={advancedFilters.mezunOlabilir}
                        onChange={(e) => updateAdvancedFilterField('mezunOlabilir', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Mezun olabilir</option>
                        <option value="HAYIR">Devam</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Uyruk</span>
                      <input
                        type="text"
                        value={advancedFilters.uyruk}
                        onChange={(e) => updateAdvancedFilterField('uyruk', e.target.value)}
                        placeholder="T.C."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Önceki Okul</span>
                      <input
                        type="text"
                        value={advancedFilters.oncekiOkul}
                        onChange={(e) => updateAdvancedFilterField('oncekiOkul', e.target.value)}
                        placeholder="Okul adı"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>
                  </div>
                )}

                {advancedFilterTab === 'personal' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">İkametgah</span>
                      <SelectField
                        value={advancedFilters.ikametTuru}
                        onChange={(e) => updateAdvancedFilterField('ikametTuru', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="Ev">Ev</option>
                        <option value="KYK Yurdu">KYK Yurdu</option>
                        <option value="Özel Yurt">Özel Yurt</option>
                        <option value="Ailesiyle">Ailesiyle</option>
                        <option value="Diğer">Diğer</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Kan Grubu</span>
                      <SelectField
                        value={advancedFilters.kanGrubu}
                        onChange={(e) => updateAdvancedFilterField('kanGrubu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        {['A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-', '0 Rh+', '0 Rh-'].map((bg) => (
                          <option key={bg} value={bg}>{bg}</option>
                        ))}
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Doğum Yeri</span>
                      <input
                        type="text"
                        value={advancedFilters.dogumYeri}
                        onChange={(e) => updateAdvancedFilterField('dogumYeri', e.target.value)}
                        placeholder="İl"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Aile İli</span>
                      <input
                        type="text"
                        value={advancedFilters.aileIli}
                        onChange={(e) => updateAdvancedFilterField('aileIli', e.target.value)}
                        placeholder="İl"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Engel Durumu</span>
                      <SelectField
                        value={advancedFilters.engelDurumu}
                        onChange={(e) => updateAdvancedFilterField('engelDurumu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="BELGELI">Resmi Engelli (Belgeli)</option>
                        <option value="BELGESIZ">Gayrı Resmi Engelli (Belgesiz)</option>
                        <option value="VAR">Engel Var (Tümü)</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Kronik Hastalık</span>
                      <SelectField
                        value={advancedFilters.kronikHastalik}
                        onChange={(e) => updateAdvancedFilterField('kronikHastalik', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="VAR">Var</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Şehit / Gazi</span>
                      <SelectField
                        value={advancedFilters.sehitGazi}
                        onChange={(e) => updateAdvancedFilterField('sehitGazi', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Evet</option>
                        <option value="HAYIR">Hayır</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Yetiştirme Yurdu</span>
                      <SelectField
                        value={advancedFilters.yetistirmeYurdu}
                        onChange={(e) => updateAdvancedFilterField('yetistirmeYurdu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Evet</option>
                        <option value="HAYIR">Hayır</option>
                      </SelectField>
                    </div>
                  </div>
                )}

                {advancedFilterTab === 'family' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Anne-Baba</span>
                      <SelectField
                        value={advancedFilters.anneBabaDurumu}
                        onChange={(e) => updateAdvancedFilterField('anneBabaDurumu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="BİRLİKTE">Birlikte</option>
                        <option value="BOŞANMIŞ">Boşanmış</option>
                        <option value="AYRI">Ayrı</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Ailede Engelli</span>
                      <SelectField
                        value={advancedFilters.ailedeEngelli}
                        onChange={(e) => updateAdvancedFilterField('ailedeEngelli', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="VAR">Var</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Aile Geliri (TL)</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={formatCurrencyInput(advancedFilters.aileGelirMin)}
                          onKeyDown={blockInvalidNumberKeys}
                          onChange={(e) => {
                            const parsed = parseCurrencyAmount(e.target.value);
                            updateAdvancedFilterField('aileGelirMin', parsed === '' ? '' : String(parsed));
                          }}
                          placeholder="Min (örn. 15.000)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={formatCurrencyInput(advancedFilters.aileGelirMax)}
                          onKeyDown={blockInvalidNumberKeys}
                          onChange={(e) => {
                            const parsed = parseCurrencyAmount(e.target.value);
                            updateAdvancedFilterField('aileGelirMax', parsed === '' ? '' : String(parsed));
                          }}
                          placeholder="Max (örn. 50.000)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Oturduğu Ev</span>
                      <SelectField
                        value={advancedFilters.aileOturduguEv}
                        onChange={(e) => updateAdvancedFilterField('aileOturduguEv', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="KENDİ EVİ">Kendi Evi</option>
                        <option value="KREDİ ÖDEMELİ KENDİ EVİ">Kredi Ödemeli</option>
                        <option value="KİRA">Kira</option>
                        <option value="LOJMAN">Lojman</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Kardeş Sayısı</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={advancedFilters.kardesMin}
                          onChange={(e) => updateAdvancedFilterField('kardesMin', e.target.value)}
                          placeholder="Min"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={advancedFilters.kardesMax}
                          onChange={(e) => updateAdvancedFilterField('kardesMax', e.target.value)}
                          placeholder="Max"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Burs</span>
                      <SelectField
                        value={advancedFilters.burs}
                        onChange={(e) => updateAdvancedFilterField('burs', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Alıyor</option>
                        <option value="HAYIR">Almıyor</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Öğrenim Kredisi</span>
                      <SelectField
                        value={advancedFilters.ogrenimKredisi}
                        onChange={(e) => updateAdvancedFilterField('ogrenimKredisi', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Alıyor</option>
                        <option value="HAYIR">Almıyor</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Çalışma</span>
                      <SelectField
                        value={advancedFilters.calisiyor}
                        onChange={(e) => updateAdvancedFilterField('calisiyor', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Çalışıyor</option>
                        <option value="HAYIR">Çalışmıyor</option>
                      </SelectField>
                    </div>
                  </div>
                )}

                {advancedFilterTab === 'custom' && (
                  <div className="space-y-2.5">
                    {customFilterCriteria.length === 0 ? (
                      <p className="text-xs text-slate-500">Alan, koşul ve değer seçerek özel bir filtre ekleyin.</p>
                    ) : customFilterCriteria.map((criterion) => {
                      const field = customFilterFields.find((item) => item.key === criterion.field) || customFilterFields[0];
                      const operators =
                        field?.type === 'number' ? customNumberOperators :
                        field?.type === 'date' ? customDateOperators :
                        field?.type === 'choice' || field?.type === 'boolean' ? customChoiceOperators :
                        customTextOperators;
                      const needsValue = !['is_empty', 'is_not_empty'].includes(criterion.operator);

                      return (
                        <div key={criterion.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 md:grid-cols-[minmax(150px,1fr)_minmax(150px,0.8fr)_minmax(160px,1fr)_auto]">
                          <SelectField
                            aria-label="Özel filtre alanı"
                            value={criterion.field}
                            onChange={(e) => {
                              const nextField = customFilterFields.find((item) => item.key === e.target.value);
                              const nextOperator =
                                nextField?.type === 'number' ? 'equals' :
                                nextField?.type === 'date' ? 'equals' :
                                nextField?.type === 'choice' || nextField?.type === 'boolean' ? 'equals' :
                                'contains';
                              updateCustomFilter(criterion.id, { field: e.target.value, operator: nextOperator, value: '', secondValue: '' });
                            }}
                          >
                            {customFilterFields.map((item) => (
                              <option key={item.key} value={item.key}>{item.label}</option>
                            ))}
                          </SelectField>
                          <SelectField
                            aria-label="Özel filtre koşulu"
                            value={criterion.operator}
                            onChange={(e) => updateCustomFilter(criterion.id, { operator: e.target.value, secondValue: '' })}
                          >
                            {operators.map((operator) => (
                              <option key={operator.value} value={operator.value}>{operator.label}</option>
                            ))}
                          </SelectField>
                          {needsValue && (
                            field?.type === 'choice' ? (
                              <SelectField
                                aria-label={`${field.label} değeri`}
                                value={criterion.value}
                                onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                              >
                                <option value="">Seçin</option>
                                {field.options.map((option) => (
                                  <option key={option} value={option}>{option}</option>
                                ))}
                              </SelectField>
                            ) : field?.type === 'boolean' ? (
                              <SelectField
                                aria-label={`${field.label} değeri`}
                                value={criterion.value}
                                onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                              >
                                <option value="">Seçin</option>
                                <option value="EVET">Evet</option>
                                <option value="HAYIR">Hayır</option>
                              </SelectField>
                            ) : (
                              <div className="grid grid-cols-1 gap-2" style={criterion.operator === 'between' ? { gridTemplateColumns: '1fr 1fr' } : undefined}>
                                <input
                                  type={field?.type === 'number' ? 'number' : field?.type === 'date' ? 'date' : 'text'}
                                  value={criterion.value}
                                  onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                                  placeholder={field?.type === 'number' ? 'Değer' : field?.type === 'date' ? 'Tarih' : 'Örn. bil'}
                                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                                />
                                {criterion.operator === 'between' && (
                                  <input
                                    type="number"
                                    value={criterion.secondValue}
                                    onChange={(e) => updateCustomFilter(criterion.id, { secondValue: e.target.value })}
                                    placeholder="Bitiş"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                                  />
                                )}
                              </div>
                            )
                          )}
                          <button
                            type="button"
                            aria-label="Bu özel filtreyi kaldır"
                            onClick={() => removeCustomFilter(criterion.id)}
                            className="justify-self-end rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-500 hover:border-red-200 hover:text-red-700"
                          >
                            Sil
                          </button>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={addCustomFilter}
                        disabled={customFilterFields.length === 0}
                        className="rounded-lg border border-[#003366] px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        + Filtre ekle
                      </button>
                      {customFilterCriteria.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCustomFilterCriteria([])}
                          className="text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-red-700"
                        >
                          Tümünü temizle
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite">
              <p className="text-sm font-semibold text-slate-700">
                {selectedStudents.length > 0
                  ? `${selectedStudents.length} öğrenci seçildi · ${selectedRecipientEmails.length} e-posta adresi`
                  : 'E-posta göndermek için öğrenci seçin.'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Alıcı adresleri öğrenci numarasından oluşturulur.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportFilteredStudents}
                disabled={(selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length) === 0 || studentsExporting}
                className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {studentsExporting
                  ? 'Excel hazırlanıyor...'
                  : `Excel'e aktar (${selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length})`}
              </button>
              <button
                type="button"
                onClick={handleStudentFormPrint}
                disabled={(selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length) === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#003366] px-3 py-2 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icons.Printer className="h-3.5 w-3.5" />
                <span>Yazdır ({selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length})</span>
              </button>
              <button
                type="button"
                onClick={toggleVisibleStudents}
                disabled={filteredStudents.length === 0}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {allVisibleStudentsSelected ? 'Tümünün seçimini kaldır' : 'Tümünü seç'}
              </button>
              {selectedStudents.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentNos([])}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    Seçimi temizle
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotesInitialSelected(selectedStudentNos);
                      setAdvisorView('notes');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#003366] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#002244]"
                  >
                    <Icons.FileText className="h-4 w-4 text-[#F2C94C]" />
                    <span>Seçilenlere Not Ekle ({selectedStudents.length})</span>
                  </button>
                </>
              )}
              {selectedRecipientEmails.length > 0 && (
                <button
                  type="button"
                  onClick={() => setZimbraSendOpen((open) => !open)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F2C94C] px-4 py-2 text-xs font-bold text-[#003366] transition-colors hover:bg-[#E9B93F]"
                  aria-expanded={zimbraSendOpen}
                >
                  <Icons.Mail className="h-4 w-4" />
                  E-posta Gönder
                </button>
              )}
            </div>
          </div>
        </div>

        {zimbraSendOpen && selectedRecipientEmails.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#003366]">E-posta Gönder</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Bir şablon seçebilir veya doğrudan konu ve mesaj girebilirsiniz.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZimbraSendOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-[#003366]"
              >
                Kapat
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(220px,0.35fr)_1fr]">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600" htmlFor="zimbra-template-select">
                  Mesaj şablonu
                </label>
                <SelectField
                  id="zimbra-template-select"
                  value={selectedZimbraTemplateId}
                  onChange={(event) => setSelectedZimbraTemplateId(event.target.value)}
                >
                  <option value="">Şablon kullanma (özel metin)</option>
                  {zimbraTemplates.map((template) => (
                    <option key={template.id} value={template.id}>{template.name}</option>
                  ))}
                </SelectField>
                <div className="text-xs text-slate-500">
                  Alıcı: {selectedRecipientEmails.length} öğrenci
                </div>
              </div>
              {selectedZimbraTemplateId ? (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
                  {(() => {
                    const template = zimbraTemplates.find((item) => item.id === selectedZimbraTemplateId);
                    return (
                      <>
                        <div className="mb-2"><strong>Konu:</strong> {template?.subject || '—'}</div>
                        <div className="whitespace-pre-wrap"><strong>Mesaj:</strong><br />{template?.body || '—'}</div>
                      </>
                    );
                  })()}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  <input
                    value={zimbraCustomTemplate.subject}
                    onChange={(event) => setZimbraCustomTemplate((current) => ({ ...current, subject: event.target.value }))}
                    placeholder="E-posta konusu"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#003366]"
                  />
                  <textarea
                    rows="5"
                    value={zimbraCustomTemplate.body}
                    onChange={(event) => setZimbraCustomTemplate((current) => ({ ...current, body: event.target.value }))}
                    placeholder="E-posta mesajını yazın..."
                    className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 outline-none focus:border-[#003366]"
                  />
                </div>
              )}
            </div>
            <div className="mt-3 flex justify-end">
              {(() => {
                const sendTemplate = selectedZimbraTemplateId
                  ? zimbraTemplates.find((item) => item.id === selectedZimbraTemplateId)
                  : zimbraCustomTemplate;
                const composeUrl = createZimbraComposeUrl(
                  selectedStudents.map((student) => student.ogrenci_no),
                  sendTemplate,
                  selectedStudents
                );
                return (
                  <a
                    href={composeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#003366] px-4 py-2 text-xs font-bold text-white hover:bg-[#002244]"
                  >
                    <Icons.Mail className="h-4 w-4 text-[#F2C94C]" />
                    E-posta Oluştur ve Gönder
                  </a>
                );
              })()}
            </div>
          </div>
        )}

        {filteredStudents.length > 0 ? (
          <>
            <div className="hidden shrink-0 overflow-x-auto lg:block">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Alıcı</th>
                    <th className="px-5 py-3.5">Öğrenci</th>
                    <th className="px-5 py-3.5">Akademik bilgi</th>
                    <th className="px-5 py-3.5">Durum</th>
                    <th className="px-5 py-3.5 text-right">Form</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedStudents.map((std) => {
                    const hasSpecial =
                      (std.engel_durumu && std.engel_durumu !== 'YOK') ||
                      (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK');
                    const isStudentSelected = selectedStudentNos.includes(std.ogrenci_no);
                    return (
                      <tr
                        key={std.ogrenci_no}
                        onClick={() => toggleStudentSelection(std.ogrenci_no)}
                        className={`cursor-pointer select-none transition-colors ${isStudentSelected ? 'bg-[#FFF7D6]/60' : 'hover:bg-[#FFFCF1]'}`}
                      >
                        <td className="px-5 py-3.5">
                          <input
                            type="checkbox"
                            checked={isStudentSelected}
                            aria-label={`${std.ad_soyad} için e-posta alıcısı seç`}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleStudentSelection(std.ogrenci_no)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#B08A00] focus:ring-[#F2C94C]"
                          />
                        </td>
                        <td className="px-5 py-3.5">
                          <div>
                            <div className="font-semibold text-slate-800">{std.ad_soyad}</div>
                            <div className="mt-0.5 text-xs text-slate-500">Öğrenci No: {std.ogrenci_no}</div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-700">{std.sinif}. Sınıf</div>
                          <div className="mt-0.5 text-xs text-slate-500">GANO: {std.gano ?? '—'}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          {std.ogrenim_durumu ? (
                            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {std.ogrenim_durumu}
                            </span>
                          ) : hasSpecial ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7D6] px-2.5 py-1 text-xs font-semibold text-[#6B5300]">
                              <Icons.AlertCircle className="h-3.5 w-3.5" />
                              Özel durum
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Bildirim yok</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenStudentDetail(std.ogrenci_no);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFF7D6]"
                          >
                            <Icons.FileText className="h-3.5 w-3.5" />
                            Formu aç
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="shrink-0 divide-y divide-slate-100 lg:hidden">
              {paginatedStudents.map((std) => {
                const hasSpecial =
                  (std.engel_durumu && std.engel_durumu !== 'YOK') ||
                  (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK');
                const isStudentSelected = selectedStudentNos.includes(std.ogrenci_no);
                return (
                  <div
                    key={std.ogrenci_no}
                    onClick={() => toggleStudentSelection(std.ogrenci_no)}
                    className={`flex cursor-pointer select-none gap-3 p-4 transition-colors ${isStudentSelected ? 'bg-[#FFF7D6]/60' : 'hover:bg-[#FFFCF1]'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isStudentSelected}
                      aria-label={`${std.ad_soyad} için e-posta alıcısı seç`}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleStudentSelection(std.ogrenci_no)}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#B08A00] focus:ring-[#F2C94C]"
                    />
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-800">{std.ad_soyad}</div>
                          <div className="mt-0.5 text-xs text-slate-500">Öğrenci No: {std.ogrenci_no}</div>
                        </div>
                        {hasSpecial && (
                          <span className="shrink-0 rounded-full bg-[#FFF7D6] px-2 py-1 text-[11px] font-semibold text-[#6B5300]">
                            Özel durum
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{std.sinif}. Sınıf</span>
                        <span>GANO: {std.gano ?? '—'}</span>
                        {std.ogrenim_durumu && <span>{std.ogrenim_durumu}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleOpenStudentDetail(std.ogrenci_no);
                        }}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#003366]"
                      >
                        <Icons.FileText className="h-3.5 w-3.5" />
                        Formu görüntüle
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF7D6] text-[#6B5300]">
              <Icons.Search className="h-5 w-5" />
            </span>
            <p className="font-semibold text-slate-700">Öğrenci bulunamadı</p>
            <p className="text-sm text-slate-500">Arama veya filtre ölçütlerini değiştirebilirsiniz.</p>
            <button
              type="button"
              onClick={() => {
                clearStudentFilters();
              }}
              className="mt-1 text-sm font-semibold text-[#6B5300] underline decoration-[#F2C94C] underline-offset-4"
            >
              Filtreleri temizle
            </button>
          </div>
        )}

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500 sm:px-5">
          <span>
            {filteredStudents.length === 0
              ? `0 / ${advisorData?.ogrenciler?.length || 0} öğrenci gösteriliyor`
              : `${firstStudentIndex}–${lastStudentIndex} / ${filteredStudents.length} öğrenci gösteriliyor`}
          </span>
          {studentPageCount > 1 && (
            <nav aria-label="Öğrenci listesi sayfaları" className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Önceki öğrenci sayfası"
                onClick={() => changeStudentPage(Math.max(1, currentStudentPage - 1))}
                disabled={currentStudentPage === 1}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Önceki
              </button>
              <span className="whitespace-nowrap font-medium text-slate-600">
                Sayfa {currentStudentPage} / {studentPageCount}
              </span>
              <button
                type="button"
                aria-label="Sonraki öğrenci sayfası"
                onClick={() => changeStudentPage(Math.min(studentPageCount, currentStudentPage + 1))}
                disabled={currentStudentPage === studentPageCount}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Sonraki
              </button>
            </nav>
          )}
        </div>
      </section>
      </>
      )}

            </div>
          </div>
        </div>
        </>
      )}

      {/* 4. Öğrenci Bilgi Formu (Tek Ekrana Sığan TF-ÖİŞL-13 Düzeni) */}
      {selectedStudent && (
        <section
          aria-labelledby="advisor-student-form-title"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          {/* Tek Satır Kompakt Üst Çubuk */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-4 border-[#F2C94C] border-b border-slate-200 bg-white px-3 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span>Listeye Dön</span>
              </button>
              <div className="min-w-0">
                <h2 id="advisor-student-form-title" className="truncate text-sm font-bold leading-tight text-[#003366] sm:text-base">
                  {selectedStudent.ad_soyad}
                </h2>
                <div className="truncate text-xs font-medium text-slate-700">
                  No: {selectedStudent.ogrenci_no} · {selectedStudent.sinif}. Sınıf · GANO: {selectedStudent.gano ?? '—'} · {selectedStudent.ogrenim_durumu || '—'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveDrawerTab('all')}
                  className={`rounded-md px-3 py-1.5 transition-colors ${activeDrawerTab === 'all'
                    ? 'bg-white text-[#003366] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Bilgi Formu
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawerTab('notes')}
                  className={`rounded-md px-3 py-1.5 transition-colors ${activeDrawerTab === 'notes'
                    ? 'bg-white text-[#003366] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Danışman Notları ({studentNotes.length})
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportSingleStudent}
                disabled={drawerLoading || studentsExporting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icons.FileText className="h-3.5 w-3.5" />
                <span>{studentsExporting ? 'Hazırlanıyor...' : "Excel'e Aktar"}</span>
              </button>

              <button
                type="button"
                onClick={handleStudentFormPrint}
                disabled={drawerLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icons.Printer className="h-3.5 w-3.5" />
                <span>Yazdır</span>
              </button>
            </div>
          </div>

          {/* Form İçeriği */}
          <div className={activeDrawerTab === 'notes' ? 'bg-[#F8F9FA] p-3 sm:p-4' : 'bg-white px-4 py-3.5 text-sm leading-relaxed text-slate-900 sm:px-6 sm:py-4'}>
            {drawerLoading ? (
              <div className="py-16 text-center space-y-3">
                <div className="w-8 h-8 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin mx-auto"></div>
                <div className="text-slate-500 font-medium">Öğrenci Bilgi Formu yükleniyor...</div>
              </div>
            ) : (
              <>
                {activeDrawerTab === 'all' && (
                  <div className="divide-y divide-slate-200">
                    {/* 1. Sol Fotoğraf + Sağ Kimlik, Akademik, İletişim & Adres */}
                    <div className="flex flex-col gap-4 pb-3.5 lg:flex-row lg:items-start">
                      <div className="flex h-40 w-32 shrink-0 items-center justify-center self-start overflow-hidden rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-500">
                        {selectedStudent.foto ? (
                          <img
                            src={selectedStudent.foto}
                            alt={selectedStudent.ad_soyad || 'Öğrenci Fotoğrafı'}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>FOTO</span>
                        )}
                      </div>

                      <div className="flex-1 space-y-2">
                        <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="truncate"><span className="font-medium text-slate-700">Adı Soyadı: </span><span className="font-semibold text-slate-950">{selectedStudent.ad_soyad || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">T.C. Kimlik No: </span><span className="font-semibold text-slate-950">{selectedStudent.tc_kimlik_no || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Öğrenci No: </span><span className="font-bold text-[#003366]">{selectedStudent.ogrenci_no || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Kan Grubu: </span><span className="font-bold text-rose-700">{selectedStudent.kan_grubu || '—'}</span></div>

                          <div className="truncate" title={selectedStudent.bolum || ''}><span className="font-medium text-slate-700">Bölümü: </span><span className="font-semibold text-slate-950">{selectedStudent.bolum || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Öğretim Türü: </span><span className="font-semibold text-slate-950">{selectedStudent.ogretim_turu || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Cep Tel: </span><span className="font-semibold text-slate-950">{selectedStudent.cep_tel || '—'}</span></div>
                          <div className="truncate" title={selectedStudent.eposta || ''}><span className="font-medium text-slate-700">E-Posta: </span><span className="font-semibold text-slate-950">{selectedStudent.eposta || '—'}</span></div>

                          <div className="truncate"><span className="font-medium text-slate-700">Doğum Yeri / Tarihi: </span><span className="font-semibold text-slate-950">{[selectedStudent.dogum_yeri, selectedStudent.dogum_tarihi].filter(Boolean).join(' / ') || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Uyruğu: </span><span className="font-semibold text-slate-950">{selectedStudent.uyruk || '—'}</span></div>
                          <div className="truncate" title={selectedStudent.onceki_mezun_okul || ''}><span className="font-medium text-slate-700">Önceki Okul: </span><span className="font-semibold text-slate-950">{selectedStudent.onceki_mezun_okul || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">GANO / Sınıf: </span><span className="font-bold text-[#003366]">{selectedStudent.gano ?? '—'} · {selectedStudent.sinif}. Sınıf ({selectedStudent.mezun_olabilir ? 'Mezun Olabilir' : selectedStudent.ogrenim_durumu || 'Aktif'})</span></div>
                        </div>

                        <div className="grid grid-cols-1 gap-x-6 gap-y-1 border-t border-slate-200/80 pt-2 lg:grid-cols-2">
                          <div>
                            <span className="font-medium text-slate-700">Konya Adresi ({selectedStudent.ikamet_turu || 'Belirtilmedi'}{selectedStudent.ikamet_turu === 'Diğer' && selectedStudent.ikamet_diger_aciklama ? `: ${selectedStudent.ikamet_diger_aciklama}` : ''}): </span>
                            <span className="font-semibold text-slate-950">{selectedStudent.adres || '—'}</span>
                          </div>
                          <div>
                            <span className="font-medium text-slate-700">Aile Ev Adresi & Tel: </span>
                            <span className="font-semibold text-slate-950">
                              {[selectedStudent.aile_adres, selectedStudent.aile_ili, selectedStudent.aile_telefon].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Özel & Sağlık Durumları */}
                    <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 py-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <span className="font-medium text-slate-700">Engel Durumu: </span>
                        <span className="font-semibold text-slate-950">
                          {selectedStudent.engel_durumu || 'YOK'}
                          {selectedStudent.engel_durumu === 'VAR' && selectedStudent.engel_orani ? ` (%${selectedStudent.engel_orani})` : ''}
                          {selectedStudent.engel_durumu === 'VAR' && selectedStudent.engel_belgesi_var_mi
                            ? ` · ${selectedStudent.engel_belgesi_var_mi === 'EVET' ? 'Belgeli' : 'Belgesiz'}`
                            : ''}
                          {selectedStudent.engel_durumu === 'VAR' && selectedStudent.engel_aciklama ? ` — ${selectedStudent.engel_aciklama}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-700">Kronik Hastalık: </span>
                        <span className="font-semibold text-slate-950">
                          {selectedStudent.kronik_hastalik_durumu || 'YOK'}
                          {selectedStudent.kronik_hastalik_durumu === 'VAR' && selectedStudent.kronik_hastalik_aciklama ? ` — ${selectedStudent.kronik_hastalik_aciklama}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-700">Şehit / Gazi Çocuğu: </span>
                        <span className="font-semibold text-slate-950">{selectedStudent.sehit_gazi_cocugu || 'HAYIR'}</span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-700">Yetiştirme Yurdu: </span>
                        <span className="font-semibold text-slate-950">{selectedStudent.yetistirme_yurdu || 'HAYIR'}</span>
                      </div>
                    </div>

                    {/* 3. Anne ve Baba Bilgileri */}
                    <div className="grid grid-cols-1 gap-y-3 py-3 lg:grid-cols-2 lg:divide-x lg:divide-slate-200">
                      <div className="space-y-1.5 lg:pr-6">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#003366]">
                          <span>Anne</span>
                          <span className="font-normal text-slate-400">·</span>
                          <span className="font-semibold text-slate-800">
                            {selectedStudent.anne_hayatta || 'SAĞ'}{selectedStudent.anne_hayatta === 'VEFAT' && selectedStudent.anne_vefat_yili ? ` (${selectedStudent.anne_vefat_yili})` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-x-5 gap-y-1 sm:grid-cols-2">
                          <div><span className="font-medium text-slate-700">Adı Soyadı: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_ad_soyad || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Cep Tel: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_cep_tel || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Mesleği: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_meslek || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Sosyal Güvence: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_sosyal_guvence || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">İş Yeri: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_isyeri || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Aylık Gelir: </span><span className="font-semibold text-slate-950">{`${formatCurrencyDisplay(selectedStudent.anne_aylik_gelir)} TL`}</span></div>
                          <div className="sm:col-span-2"><span className="font-medium text-slate-700">Öğrenim Durumu: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_ogrenim_durumu || '—'}</span></div>
                        </div>
                      </div>

                      <div className="space-y-1.5 lg:pl-6">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#003366]">
                          <span>Baba</span>
                          <span className="font-normal text-slate-400">·</span>
                          <span className="font-semibold text-slate-800">
                            {selectedStudent.baba_hayatta || 'SAĞ'}{selectedStudent.baba_hayatta === 'VEFAT' && selectedStudent.baba_vefat_yili ? ` (${selectedStudent.baba_vefat_yili})` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-x-5 gap-y-1 sm:grid-cols-2">
                          <div><span className="font-medium text-slate-700">Adı Soyadı: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_ad_soyad || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Cep Tel: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_cep_tel || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Mesleği: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_meslek || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Sosyal Güvence: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_sosyal_guvence || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">İş Yeri: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_isyeri || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Aylık Gelir: </span><span className="font-semibold text-slate-950">{`${formatCurrencyDisplay(selectedStudent.baba_aylik_gelir)} TL`}</span></div>
                          <div className="sm:col-span-2"><span className="font-medium text-slate-700">Öğrenim Durumu: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_ogrenim_durumu || '—'}</span></div>
                        </div>
                      </div>
                    </div>

                    {/* 4. Aile Sosyo-Ekonomik, Kardeşler & Burs / Kredi / Çalışma */}
                    <div className="space-y-2 pt-3">
                      <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-5">
                        <div><span className="font-medium text-slate-700">Anne-Baba: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_baba_birlikte_mi || 'BİRLİKTE'}</span></div>
                        <div>
                          <span className="font-medium text-slate-700">Ailede Engelli: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.ailede_engelli_birey || 'YOK'}
                            {selectedStudent.ailede_engelli_aciklama ? ` (${selectedStudent.ailede_engelli_aciklama})` : ''}
                          </span>
                        </div>
                        <div><span className="font-medium text-slate-700">Aile Aylık Geliri: </span><span className="font-semibold text-slate-950">{`${formatCurrencyDisplay(selectedStudent.aile_aylik_gelir)} TL`}</span></div>
                        <div><span className="font-medium text-slate-700">Oturduğu Ev: </span><span className="font-semibold text-slate-950">{selectedStudent.aile_oturdugu_ev || 'KENDİ EVİ'}</span></div>
                        <div><span className="font-medium text-slate-700">Mülkler: </span><span className="font-semibold text-slate-950">{selectedStudent.aile_mulkleri || 'Yok'}</span></div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-200/80 pt-2">
                        <span className="font-medium text-slate-700">Kardeş Sayısı:</span>
                        <span>İlk/Orta <strong className="text-slate-950">{selectedStudent.kardes_okul_oncesi_ilkogretim || 0}</strong></span>
                        <span>Lise <strong className="text-slate-950">{selectedStudent.kardes_lise || 0}</strong></span>
                        <span>Üni (Kent İçi) <strong className="text-slate-950">{selectedStudent.kardes_uni_kent_ici || 0}</strong></span>
                        <span>Üni (Kent Dışı) <strong className="text-slate-950">{selectedStudent.kardes_uni_kent_disi || 0}</strong></span>
                        <span className="font-bold text-[#003366]">Toplam: {calculateTotalSiblings(selectedStudent)}</span>
                      </div>

                      <div className="grid grid-cols-1 gap-x-6 gap-y-1 border-t border-slate-200/80 pt-2 sm:grid-cols-3">
                        <div>
                          <span className="font-medium text-slate-700">Burs Alıyor mu: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.burs_aliyor_mu || 'HAYIR'}
                            {selectedStudent.burs_aliyor_mu === 'EVET' && Array.isArray(selectedStudent.burslar) && selectedStudent.burslar.length > 0
                              ? ` (${selectedStudent.burslar.map((b) => `${b.kurum}: ${formatCurrencyDisplay(b.miktar)} TL`).join(', ')})`
                              : selectedStudent.burs_aliyor_mu === 'EVET'
                                ? ` (${formatCurrencyDisplay(selectedStudent.burs_miktari)} TL/Ay)`
                                : ''}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700">Öğrenim Kredisi: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.ogrenim_kredisi_aliyor_mu || 'HAYIR'}
                            {selectedStudent.ogrenim_kredisi_aliyor_mu === 'EVET' ? ` (${formatCurrencyDisplay(selectedStudent.ogrenim_kredisi_miktari)} TL/Ay)` : ''}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700">Çalışıyor mu: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.calisiyor_musunuz || 'HAYIR'}
                            {selectedStudent.calisiyor_musunuz === 'EVET' ? ` (${formatCurrencyDisplay(selectedStudent.calisma_gelir_miktari)} TL/Ay)` : ''}
                          </span>
                        </div>
                      </div>

                      {(() => {
                        const score = calculateScholarshipScore(selectedStudent, scholarshipCriteria);
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 text-xs">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700">
                              <span className="font-bold text-[#003366]">Burs Puanı Dökümü:</span>
                              <span>Ekonomik: <strong>{score.detay.ekonomik}</strong></span>
                              <span>Aile: <strong>{score.detay.aile}</strong></span>
                              <span>Barınma: <strong>{score.detay.barinma}</strong></span>
                              <span>Kardeş: <strong>{score.detay.kardes}</strong></span>
                              <span>Burs/İş: <strong>{score.detay.gelir_burs}</strong></span>
                              <span>GANO: <strong>{score.detay.akademik}</strong></span>
                              {score.oncelikli_ek_puan > 0 && (
                                <span className="font-semibold text-amber-700">
                                  Öncelikli: +{score.oncelikli_ek_puan} ({score.oncelikli_nedenler.join(', ')})
                                </span>
                              )}
                            </div>
                            <span className="rounded-full bg-[#FFF7D6] px-3 py-0.5 font-bold text-[#003366]">
                              Toplam: {score.toplam} Puan
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {activeDrawerTab === 'notes' && (
                    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                      <div className="mb-4 border-b border-[#F2C94C]/70 pb-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-base font-bold text-[#003366]">
                              Danışman Notları — {selectedStudent.ad_soyad}
                            </h4>
                            <p className="mt-1 text-xs text-slate-500">
                              Bu notları öğrenci göremez. Danışman değişse bile notu oluşturan danışman bilgisi korunur.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const currentNo = selectedStudent.ogrenci_no;
                              setSelectedStudent(null);
                              setNotesInitialSelected([currentNo]);
                              setAdvisorView('notes');
                            }}
                            className="rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50"
                          >
                            Toplu Not Paneline Git
                          </button>
                        </div>
                      </div>

                      <form onSubmit={handleSaveStudentNote} className="space-y-3">
                        <label className="block text-sm font-semibold text-slate-700">
                          Not türü
                          <SelectField
                            value={noteType}
                            onChange={(event) => setNoteType(event.target.value)}
                            disabled={notesSaving}
                            className="mt-1"
                          >
                            <option value="GENEL">Genel</option>
                            <option value="AKADEMIK">Akademik</option>
                            <option value="BURSLAR">Burs</option>
                            <option value="GORUSME">Görüşme</option>
                          </SelectField>
                        </label>
                        <label className="block text-sm font-semibold text-slate-700">
                          Not
                          <textarea
                            required
                            maxLength={5000}
                            rows={4}
                            value={noteContent}
                            onChange={(event) => setNoteContent(event.target.value)}
                            disabled={notesSaving}
                            placeholder="Öğrenciyle ilgili danışman notunu yazın."
                            className="mt-1 block w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30 disabled:bg-slate-50"
                          />
                        </label>
                        {notesError && <p role="alert" className="text-sm text-red-700">{notesError}</p>}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={notesSaving || !noteContent.trim()}
                            className="rounded-lg bg-[#003366] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {notesSaving ? 'Kaydediliyor...' : editingNoteId ? 'Notu güncelle' : 'Not ekle'}
                          </button>
                          {editingNoteId && (
                            <button
                              type="button"
                              disabled={notesSaving}
                              onClick={() => {
                                setEditingNoteId(null);
                                setNoteContent('');
                                setNoteType('GENEL');
                              }}
                              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                            >
                              Düzenlemekten vazgeç
                            </button>
                          )}
                        </div>
                      </form>

                      <div className="mt-5 space-y-3">
                        {notesLoading ? (
                          <p className="py-6 text-center text-sm text-slate-500">Notlar yükleniyor...</p>
                        ) : studentNotes.length === 0 ? (
                          <p className="py-6 text-center text-sm text-slate-500">Bu öğrenci için henüz not yok.</p>
                        ) : studentNotes.map((note) => (
                          <article key={note.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <span className="rounded-full bg-[#FFF7D6] px-2.5 py-1 text-xs font-semibold text-[#6B5300]">
                                {{ GENEL: 'Genel', AKADEMIK: 'Akademik', BURSLAR: 'Burs', GORUSME: 'Görüşme' }[note.not_turu] || note.not_turu}
                              </span>
                              <time className="text-xs text-slate-500" dateTime={note.olusturulma_tarihi}>
                                {new Date(note.olusturulma_tarihi).toLocaleString('tr-TR', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short'
                                })}
                              </time>
                            </div>
                            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-800">{note.icerik}</p>
                            <p className="mt-3 text-xs text-slate-500">
                              Yazan: {note.yazan_danisman_ad_soyad} · Sicil: {note.yazan_danisman_sicil_no}
                            </p>
                            {note.guncelleyen_danisman_sicil_no && (
                              <p className="mt-1 text-xs text-slate-500">
                                Son güncelleyen: {note.guncelleyen_danisman_ad_soyad} · Sicil: {note.guncelleyen_danisman_sicil_no}
                              </p>
                            )}
                            <div className="mt-3 flex gap-2">
                              <button
                                type="button"
                                disabled={notesSaving}
                                onClick={() => {
                                  setEditingNoteId(note.id);
                                  setNoteType(note.not_turu);
                                  setNoteContent(note.icerik);
                                }}
                                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:border-[#F2C94C]"
                              >
                                Düzenle
                              </button>
                              <button
                                type="button"
                                disabled={notesSaving}
                                onClick={() => handleDeleteStudentNote(note.id)}
                                className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                Sil
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
        </section>
      )}
    </div>
  );
}

// ==============================================================================
// 3. ÖĞRENCİ PORTALI (BİLGİ FORMU)
// ==============================================================================
function ReadOnlyField({ label, value, highlight = false }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3">
      <dt className="text-[11px] font-medium tracking-wide text-slate-500">{label}</dt>
      <dd
        className={`mt-1 select-none break-words text-sm font-semibold tracking-[0.01em] cursor-default ${highlight ? 'text-[#003366] tracking-[0.04em]' : 'text-slate-800'
          }`}
      >
        {value ?? '—'}
      </dd>
    </div>
  );
}

function StudentPrintDocument({ formData }) {
  const value = (item) => (item === undefined || item === null || item === '' ? '' : item);
  const choices = (selected, options) =>
    options.map(([option, label]) => `${selected === option ? '☒' : '☐'} ${label}`).join('   ');
  const yesNo = (selected) => choices(selected, [['EVET', 'EVET'], ['HAYIR', 'HAYIR']]);
  const parentStatus = (status, year) =>
    status === 'VEFAT' ? `☐ SAĞ     ☒ VEFAT ETTİ ${value(year)}` : '☒ SAĞ     ☐ VEFAT ETTİ';

  return (
    <article className="student-print-document" aria-hidden="true">
      <header className="student-print-header">
        <img src={selcukLogo} alt="" />
        <div className="student-print-institution">
          <strong>T.C.</strong>
          <strong>SELÇUK ÜNİVERSİTESİ</strong>
          <strong>TEKNOLOJİ FAKÜLTESİ DEKANLIĞI</strong>
        </div>
        <table className="student-print-meta">
          <tbody>
            <tr><th>Doküman No</th><td>TF-ÖİŞL-13</td></tr>
            <tr><th>Revizyon Tarihi</th><td>03.08.2026</td></tr>
            <tr><th>Sayfa No</th><td>1 / 1</td></tr>
          </tbody>
        </table>
      </header>

      <div className="student-print-title">
        <strong>ÖĞRENCİ BİLGİ FORMU</strong>
        <span>TARİH</span>
        <strong>{new Date().toLocaleDateString('tr-TR')}</strong>
      </div>

      <table className="student-print-table student-print-main">
        <colgroup>
          <col className="print-label-col" />
          <col className="print-value-col" />
          <col className="print-label-col" />
          <col className="print-value-col" />
          <col className="print-photo-col" />
        </colgroup>
        <tbody>
          <tr>
            <th>ADI SOYADI</th>
            <td>{value(formData?.ad_soyad)}</td>
            <th>T.C. KİMLİK NO</th>
            <td>{value(formData?.tc_kimlik_no)}</td>
            <td rowSpan="5" className="student-print-photo">
              {formData?.foto ? (
                <img
                  src={formData.foto}
                  alt="Öğrenci Fotoğrafı"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', maxHeight: '115px' }}
                />
              ) : 'FOTO'}
            </td>
          </tr>
          <tr>
            <th>ÖĞRENCİ NO</th><td>{value(formData?.ogrenci_no)}</td>
            <th>KAN GRUBU</th><td>{value(formData?.kan_grubu)}</td>
          </tr>
          <tr>
            <th>BÖLÜMÜ</th><td>{value(formData?.bolum)}</td>
            <th>ÖĞRETİM TÜRÜ</th>
            <td>{choices(formData?.ogretim_turu, [['N.Ö.', 'N.Ö.'], ['İ.Ö.', 'İ.Ö.']])}</td>
          </tr>
          <tr>
            <th>CEP TEL NO</th><td>{value(formData?.cep_tel)}</td>
            <th>E-POSTA</th><td>{value(formData?.eposta)}</td>
          </tr>
          <tr>
            <th>DOĞUM YERİ / TARİHİ</th>
            <td>{[formData?.dogum_yeri, formData?.dogum_tarihi].filter(Boolean).join(' / ') || '—'}</td>
            <th>UYRUĞU</th><td>{value(formData?.uyruk)}</td>
          </tr>
          <tr>
            <th>ADRESİ</th>
            <td colSpan="4">
              {choices(formData?.ikamet_turu || 'KYK Yurdu', [
                ['Ev', 'EV'], ['KYK Yurdu', 'KYK YURDU'], ['Özel Yurt', 'ÖZEL YURT'],
                ['Ailesiyle', 'AİLESİYLE'], ['Diğer', 'DİĞER']
              ])}
              {formData?.ikamet_turu === 'Diğer' && formData?.ikamet_diger_aciklama ? `: ${formData.ikamet_diger_aciklama}` : ''}
              {formData?.adres ? ` — ${formData.adres}` : ''}
            </td>
          </tr>
          <tr>
            <th>AİLENİZİN HALEN OTURMAKTA OLDUĞU EV ADRESİ VE TELEFON NUMARASI</th>
            <td colSpan="4">
              {[formData?.aile_adres, formData?.aile_ili, formData?.aile_telefon].filter(Boolean).join(' / ') || '—'}
            </td>
          </tr>
          <tr>
            <th>ÖNCEKİ MEZUN OLDUĞU OKUL</th>
            <td colSpan="4">{value(formData?.onceki_mezun_okul)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-health">
        <tbody>
          <tr>
            <th>ENGEL DURUMU</th>
            <td colSpan="3">
              {choices(formData?.engel_durumu, [['YOK', 'YOK'], ['VAR', 'VAR']])}
              {formData?.engel_durumu === 'VAR' && `   ${value(formData?.engel_orani)} ${value(formData?.engel_aciklama)}`}
            </td>
          </tr>
          <tr>
            <th>KRONİK HASTALIK DURUMU</th>
            <td colSpan="3">
              {choices(formData?.kronik_hastalik_durumu, [['YOK', 'YOK'], ['VAR', 'VAR']])}
              {formData?.kronik_hastalik_durumu === 'VAR' && `   ${value(formData?.kronik_hastalik_aciklama)}`}
            </td>
          </tr>
          <tr>
            <th>ŞEHİT VEYA GAZİ ÇOCUĞU MUSUNUZ?</th>
            <td colSpan="3">{yesNo(formData?.sehit_gazi_cocugu)}</td>
          </tr>
          <tr>
            <th>YETİŞTİRME YURDUNDA KALDINIZ MI?</th>
            <td colSpan="3">{yesNo(formData?.yetistirme_yurdu)}</td>
          </tr>
          <tr>
            <th>GENEL AKADEMİK NOT ORTALAMASI (GANO)</th>
            <td colSpan="3">{value(formData?.gano)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-parents">
        <colgroup>
          <col className="print-parent-section-col" />
          <col className="print-parent-label-col" />
          <col className="print-parent-value-col" />
          <col className="print-parent-label-col" />
          <col className="print-parent-value-col" />
        </colgroup>
        <tbody>
          <tr>
            <th rowSpan="6" className="student-print-parent-side">ANNE</th>
            <th>ADI SOYADI</th><td colSpan="3">{value(formData?.anne_ad_soyad)}</td>
          </tr>
          <tr>
            <th>CEP TEL NO</th><td colSpan="3">{value(formData?.anne_cep_tel)}</td>
          </tr>
          <tr>
            <th>MESLEĞİ</th><td>{value(formData?.anne_meslek)}</td>
            <th>SOSYAL GÜVENCE</th>
            <td>{choices(formData?.anne_sosyal_guvence || 'VAR', [['VAR', 'VAR'], ['YOK', 'YOK']])}</td>
          </tr>
          <tr>
            <th>İŞ YERİNİN ADI</th><td>{value(formData?.anne_isyeri)}</td>
            <th>AYLIK GELİRİ (TL)</th><td>{formData?.anne_aylik_gelir ? formatCurrencyDisplay(formData.anne_aylik_gelir) : ''}</td>
          </tr>
          <tr>
            <th>ÖĞRENİM DURUMU</th><td colSpan="3">{value(formData?.anne_ogrenim_durumu)}</td>
          </tr>
          <tr>
            <th>HAYATTA OLMA DURUMU</th>
            <td colSpan="3">{parentStatus(formData?.anne_hayatta || 'SAĞ', formData?.anne_vefat_yili)}</td>
          </tr>
          <tr>
            <th rowSpan="6" className="student-print-parent-side">BABA</th>
            <th>ADI SOYADI</th><td colSpan="3">{value(formData?.baba_ad_soyad)}</td>
          </tr>
          <tr>
            <th>CEP TEL NO</th><td colSpan="3">{value(formData?.baba_cep_tel)}</td>
          </tr>
          <tr>
            <th>MESLEĞİ</th><td>{value(formData?.baba_meslek)}</td>
            <th>SOSYAL GÜVENCE</th>
            <td>{choices(formData?.baba_sosyal_guvence || 'VAR', [['VAR', 'VAR'], ['YOK', 'YOK']])}</td>
          </tr>
          <tr>
            <th>İŞ YERİNİN ADI</th><td>{value(formData?.baba_isyeri)}</td>
            <th>AYLIK GELİRİ (TL)</th><td>{formData?.baba_aylik_gelir ? formatCurrencyDisplay(formData.baba_aylik_gelir) : ''}</td>
          </tr>
          <tr>
            <th>ÖĞRENİM DURUMU</th><td colSpan="3">{value(formData?.baba_ogrenim_durumu)}</td>
          </tr>
          <tr>
            <th>HAYATTA OLMA DURUMU</th>
            <td colSpan="3">{parentStatus(formData?.baba_hayatta || 'SAĞ', formData?.baba_vefat_yili)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-family">
        <tbody>
          <tr>
            <th>ANNE-BABA BİRLİKTE Mİ YAŞIYOR?</th>
            <td colSpan="3">{choices(formData?.anne_baba_birlikte_mi || 'BİRLİKTE', [
              ['BİRLİKTE', 'BİRLİKTE'], ['BOŞANMIŞ', 'BOŞANMIŞ'], ['AYRI', 'AYRI']
            ])}</td>
          </tr>
          <tr>
            <th>AİLEDE ENGELLİ BİREY VAR MI?</th>
            <td colSpan="3">
              {choices(formData?.ailede_engelli_birey || 'YOK', [
                ['YOK', 'YOK'], ['ANNE', 'ANNE'], ['BABA', 'BABA'], ['KARDEŞ', 'KARDEŞ'], ['BİRDEN FAZLA', 'BİRDEN FAZLA']
              ])}
              {formData?.ailede_engelli_aciklama ? `   ${formData.ailede_engelli_aciklama}` : ''}
            </td>
          </tr>
          <tr>
            <th>AİLENİN ORTALAMA AYLIK GELİRİ</th><td colSpan="3">{formData?.aile_aylik_gelir ? `${formatCurrencyDisplay(formData.aile_aylik_gelir)} TL` : ''}</td>
          </tr>
          <tr>
            <th>AİLENİZİN OTURDUĞU EV</th>
            <td colSpan="3">{choices(formData?.aile_oturdugu_ev || 'KENDİ EVİ', [
              ['KENDİ EVİ', 'KENDİ EVİ'], ['LOJMAN', 'LOJMAN / YAKININ EVİ'], ['KREDİ ÖDEMELİ KENDİ EVİ', 'KREDİ ÖDEMELİ KENDİ EVİ'], ['KİRA', 'KİRA']
            ])}</td>
          </tr>
          <tr>
            <th>AİLENİZİN SAHİP OLDUĞU MÜLKLER</th>
            <td colSpan="3">
              {FAMILY_PROPERTY_OPTIONS.map((option) => {
                const selected = parseSelectedProperties(formData?.aile_mulkleri).some(
                  (item) => item.toLocaleLowerCase('tr-TR') === option.toLocaleLowerCase('tr-TR')
                );
                return `${selected ? '☒' : '☐'} ${option.toLocaleUpperCase('tr-TR')}`;
              }).join('     ')}
            </td>
          </tr>
          <tr>
            <th rowSpan="4">KARDEŞ SAYISI</th>
            <td>Okul öncesi, ilk ve ortaöğretimde okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_okul_oncesi_ilkogretim)}</td>
          </tr>
          <tr><td>Lise ve açık öğretimde okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_lise)}</td></tr>
          <tr><td>Üniversitede (kent içi) okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_uni_kent_ici)}</td></tr>
          <tr><td>Üniversitede (kent dışı) okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_uni_kent_disi)}</td></tr>
          <tr>
            <th>TOPLAM KARDEŞ SAYISI</th><td colSpan="3">{calculateTotalSiblings(formData)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-support">
        <tbody>
          <tr>
            <th>BURS ALIYOR MUSUNUZ?</th>
            <th>ÖĞRENİM KREDİSİ ALIYOR MUSUNUZ?</th>
            <th>ÇALIŞIYOR MUSUNUZ?</th>
          </tr>
          <tr>
            <td>{yesNo(formData?.burs_aliyor_mu)} {formData?.burs_aliyor_mu === 'EVET' && `${formatCurrencyDisplay(formData?.burs_miktari)} TL`}</td>
            <td>{yesNo(formData?.ogrenim_kredisi_aliyor_mu)} {formData?.ogrenim_kredisi_aliyor_mu === 'EVET' && `${formatCurrencyDisplay(formData?.ogrenim_kredisi_miktari)} TL`}</td>
            <td>{yesNo(formData?.calisiyor_musunuz)} {formData?.calisiyor_musunuz === 'EVET' && `${formatCurrencyDisplay(formData?.calisma_gelir_miktari)} TL`}</td>
          </tr>
        </tbody>
      </table>

      <div className="student-print-declaration">
        <span>Yukarıda yer alan bilgilerin tarafımdan doğru ve eksiksiz olarak doldurulduğunu beyan ederim.</span>
        <strong>İMZA</strong>
      </div>
    </article>
  );
}

function getAcademicUnitLabel(academicUnit) {
  return [
    academicUnit?.fakulte,
    academicUnit?.bolum || academicUnit?.ad
  ].filter(Boolean).join(' ');
}

function StudentPortal({ onAcademicUnitChange }) {
  const { token } = useAuth();
  const [formData, setFormData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [declarationAccepted, setDeclarationAccepted] = useState(true);
  const [portalView, setPortalView] = useState('advisor');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [kvkkModalOpen, setKvkkModalOpen] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [kvkkViewOnly, setKvkkViewOnly] = useState(false);
  const [advisorOfficeHours, setAdvisorOfficeHours] = useState([]);
  const [officeHoursLoading, setOfficeHoursLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setOfficeHoursLoading(true);
    fetch(`${API_BASE_URL}/students/me/advisor-office-hours`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.success && Array.isArray(data.data)) {
          setAdvisorOfficeHours(data.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setOfficeHoursLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!kvkkModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saveLoading) {
        setKvkkModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [kvkkModalOpen, saveLoading]);

  // Aktif form bölümü
  const [activeTab, setActiveTab] = useState('ALL');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const videoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setCameraLoading(false);
  };

  useEffect(() => () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (cameraOpen && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
      videoRef.current.play?.().catch(() => {});
    }
  }, [cameraOpen]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Tarayıcınız kamera erişimini desteklemiyor veya güvenli bağlantı (HTTPS/localhost) gerekiyor.');
      return;
    }
    setCameraLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      cameraStreamRef.current = stream;
      setCameraOpen(true);
    } catch (err) {
      setCameraError('Kameraya erişilemedi. Lütfen tarayıcı kamera iznini kontrol ediniz.');
    } finally {
      setCameraLoading(false);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Kamera görüntüsü henüz hazır değil, lütfen tekrar deneyin.');
      return;
    }
    const targetWidth = 360;
    const targetHeight = 450;
    const targetAspect = targetWidth / targetHeight;
    const sourceAspect = video.videoWidth / video.videoHeight;

    let sx = 0;
    let sy = 0;
    let sWidth = video.videoWidth;
    let sHeight = video.videoHeight;

    if (sourceAspect > targetAspect) {
      sWidth = video.videoHeight * targetAspect;
      sx = (video.videoWidth - sWidth) / 2;
    } else {
      sHeight = video.videoWidth / targetAspect;
      sy = (video.videoHeight - sHeight) / 2;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, sx, sy, sWidth, sHeight, 0, 0, targetWidth, targetHeight);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setError(null);
    setCameraError(null);
    setFormData((prev) => ({ ...prev, foto: dataUrl }));
    stopCamera();
  };

  const totalSiblingCount = useMemo(() => calculateTotalSiblings(formData), [formData]);

  const fetchStudentData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/students/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: Öğrenci verileri alınamadı.`);
      const data = await res.json();
      if (data.success) {
        setFormData(data.data);
        onAcademicUnitChange?.(getAcademicUnitLabel(data.data));
      } else {
        throw new Error(data.error || 'Veri yüklenemedi.');
      }
    } catch (err) {
      setError(err.message);
      onAcademicUnitChange?.('Fakülte ve bölüm bilgisi alınamadı');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, []);

  const handleNumericFocus = (e) => {
    const { name } = e.target;
    setFormData((prev) => (
      prev && (prev[name] === 0 || prev[name] === '0')
        ? { ...prev, [name]: '' }
        : prev
    ));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    let normalizedValue = value;

    if (name === 'tc_kimlik_no') {
      normalizedValue = value.replace(/[^0-9]/g, '').slice(0, 11);
    } else if (PHONE_FORM_FIELDS.has(name)) {
      normalizedValue = formatTurkishPhone(value);
    } else if (name === 'engel_orani') {
      const digits = value.replace(/[^0-9]/g, '').slice(0, 3);
      normalizedValue = digits === '' ? '' : String(Math.min(100, Number(digits)));
    } else if (YEAR_FORM_FIELDS.has(name)) {
      normalizedValue = value.replace(/[^0-9]/g, '').slice(0, 4);
    } else if (SIBLING_COUNT_FIELDS.has(name)) {
      const digits = value.replace(/[^0-9]/g, '').slice(0, 2);
      normalizedValue = digits === '' ? '' : Math.min(20, Number(digits));
    } else if (NUMERIC_AMOUNT_FIELDS.has(name)) {
      normalizedValue = parseCurrencyAmount(value);
    }

    setError(null);
    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: normalizedValue,
        ...(name === 'engel_durumu' && value === 'YOK' ? { engel_orani: '', engel_aciklama: '', engel_belgesi_var_mi: '' } : {}),
        ...(name === 'burs_aliyor_mu' && value === 'HAYIR' ? { burs_miktari: 0, burslar: [] } : {}),
        ...(name === 'ogrenim_kredisi_aliyor_mu' && value === 'HAYIR' ? { ogrenim_kredisi_miktari: 0 } : {}),
        ...(name === 'calisiyor_musunuz' && value === 'HAYIR' ? { calisma_gelir_miktari: 0 } : {}),
        ...(name === 'ikamet_turu' && value !== 'Diğer' ? { ikamet_diger_aciklama: '' } : {}),
        ...(name === 'ailede_engelli_birey' && value === 'YOK' ? { ailede_engelli_aciklama: '' } : {})
      };
      if (SIBLING_COUNT_FIELDS.has(name)) {
        next.toplam_kardes_sayisi = calculateTotalSiblings(next);
      }
      return next;
    });
  };

  const updateScholarshipItem = (index, field, rawValue) => {
    setFormData((prev) => {
      const current = Array.isArray(prev?.burslar) ? [...prev.burslar] : [];
      const nextValue = field === 'miktar'
        ? parseCurrencyAmount(rawValue, 8)
        : rawValue;
      current[index] = { ...(current[index] || { kurum: '', miktar: '' }), [field]: nextValue };
      const total = current.reduce((sum, item) => sum + (Number(item?.miktar) || 0), 0);
      return { ...prev, burslar: current, burs_miktari: total };
    });
  };

  const setStandardScholarshipAmount = (institution, rawValue) => {
    setFormData((prev) => {
      const current = Array.isArray(prev?.burslar) ? [...prev.burslar] : [];
      const numericVal = parseCurrencyAmount(rawValue, 8);
      const idx = current.findIndex((item) => item?.kurum === institution);
      if (idx >= 0) {
        if (numericVal === '' || numericVal === 0) {
          current.splice(idx, 1);
        } else {
          current[idx] = { kurum: institution, miktar: numericVal };
        }
      } else if (numericVal !== '' && numericVal > 0) {
        current.push({ kurum: institution, miktar: numericVal });
      }
      const total = current.reduce((sum, item) => sum + (Number(item?.miktar) || 0), 0);
      return { ...prev, burslar: current, burs_miktari: total };
    });
  };

  const addCustomScholarship = () => {
    setFormData((prev) => {
      const current = Array.isArray(prev?.burslar) ? [...prev.burslar] : [];
      return { ...prev, burslar: [...current, { kurum: '', miktar: '' }] };
    });
  };

  const removeScholarshipItem = (index) => {
    setFormData((prev) => {
      const current = Array.isArray(prev?.burslar) ? prev.burslar.filter((_, i) => i !== index) : [];
      const total = current.reduce((sum, item) => sum + (Number(item?.miktar) || 0), 0);
      return { ...prev, burslar: current, burs_miktari: total };
    });
  };

  const handlePropertyToggle = (propertyLabel) => {
    setFormData((prev) => {
      const current = parseSelectedProperties(prev?.aile_mulkleri);
      const exists = current.some((item) => item.toLocaleLowerCase('tr-TR') === propertyLabel.toLocaleLowerCase('tr-TR'));
      const next = exists
        ? current.filter((item) => item.toLocaleLowerCase('tr-TR') !== propertyLabel.toLocaleLowerCase('tr-TR'))
        : [...current, propertyLabel];
      return {
        ...prev,
        aile_mulkleri: next.join(', ')
      };
    });
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Lütfen geçerli bir görsel dosyası (JPG, PNG vb.) seçiniz.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('Fotoğraf boyutu en fazla 1 MB olabilir.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setError(null);
      setFormData((prev) => ({ ...prev, foto: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleStudentPrint = () => {
    handleStudentFormPrint();
  };

  const submitStudentForm = async (recordNewKvkkApproval = false) => {
    setSaveLoading(true);
    setSaveSuccess(false);
    setError(null);

    const kvkkApprovedAt = recordNewKvkkApproval
      ? new Date().toISOString()
      : formData?.kvkk_onay_tarihi;

    const payload = {
      ...formData,
      ...(recordNewKvkkApproval
        ? { kvkk_onay: 'EVET', kvkk_onay_tarihi: kvkkApprovedAt }
        : {})
    };
    for (const field of [...NUMERIC_AMOUNT_FIELDS, ...SIBLING_COUNT_FIELDS]) {
      if (payload[field] === '' || payload[field] === null || payload[field] === undefined) {
        payload[field] = 0;
      }
    }
    payload.toplam_kardes_sayisi = calculateTotalSiblings(payload);
    if (typeof payload.eposta === 'string') {
      payload.eposta = payload.eposta.trim();
    }

    try {
      const res = await fetch(`${API_BASE_URL}/students/me/form`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.success) {
        if (recordNewKvkkApproval) {
          setFormData((prev) => ({
            ...prev,
            kvkk_onay: 'EVET',
            kvkk_onay_tarihi: kvkkApprovedAt
          }));
        }
        setKvkkModalOpen(false);
        setKvkkAccepted(false);
        setKvkkViewOnly(false);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 5000);
      } else {
        throw new Error(data.error || 'Form kaydedilemedi.');
      }
    } catch (err) {
      setKvkkModalOpen(false);
      setError(err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (!declarationAccepted) {
      setError('Lütfen formun altındaki beyan metnini onaylayınız.');
      return;
    }

    const validationError = validateStudentForm(formData);
    if (validationError) {
      setSaveSuccess(false);
      setError(validationError);
      return;
    }

    if (formData?.kvkk_onay === 'EVET') {
      await submitStudentForm(false);
      return;
    }

    setError(null);
    setKvkkViewOnly(false);
    setKvkkAccepted(false);
    setKvkkModalOpen(true);
  };

  const handleConfirmKvkkAndSave = async () => {
    if (!kvkkAccepted || saveLoading) return;
    await submitStudentForm(true);
  };

  // Form Doluluk Oranı
  const completionPercentage = useMemo(() => {
    if (!formData) return 0;
    const fields = [
      formData.tc_kimlik_no,
      formData.ogretim_turu,
      formData.cep_tel,
      formData.eposta,
      formData.kan_grubu,
      formData.ikamet_turu,
      formData.adres,
      formData.dogum_yeri,
      formData.dogum_tarihi,
      formData.onceki_mezun_okul,
      formData.aile_ili,
      formData.aile_adres,
      formData.aile_telefon,
      formData.anne_ad_soyad,
      formData.baba_ad_soyad,
      formData.aile_oturdugu_ev
    ];
    const filled = fields.filter((f) => f && f.toString().trim().length > 0).length;
    return Math.round((filled / fields.length) * 100);
  }, [formData]);

  const changePortalView = (view) => {
    setPortalView(view);
    setIsMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-base font-medium text-[#666666]">Bilgiler yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="student-portal-container flex w-full flex-1 items-stretch">
      <StudentPrintDocument formData={formData} />
      {isMobileSidebarOpen && (
        <button
          type="button"
          aria-label="Menüyü kapat"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 top-[76px] z-20 bg-slate-950/35 backdrop-blur-[1px] lg:hidden"
        />
      )}
      <aside
        id="student-portal-sidebar"
        className={`fixed left-0 top-[76px] z-30 flex h-[calc(100dvh-76px)] w-[min(84vw,280px)] flex-col overflow-hidden border-r border-slate-200 bg-white shadow-xl transition-[transform,width] duration-200 ease-out lg:relative lg:left-auto lg:top-auto lg:z-auto lg:h-auto lg:min-h-[calc(100dvh-120px)] lg:shrink-0 lg:overflow-visible lg:shadow-none ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isSidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[240px]'}`}
      >
        <div className="flex h-full flex-col overflow-y-auto p-3 lg:sticky lg:top-[76px] lg:h-[calc(100dvh-120px)]">
          <div className={`flex justify-end ${isSidebarCollapsed ? 'lg:justify-center' : ''}`}>
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              aria-label="Menüyü kapat"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#003366] lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={isSidebarCollapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
              aria-expanded={!isSidebarCollapsed}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#003366] lg:flex"
            >
              {isSidebarCollapsed
                ? <ChevronRight className="h-4 w-4" aria-hidden="true" />
                : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>

          <nav aria-label="Öğrenci paneli" className="mt-2 flex flex-col gap-1.5 pb-1">
            {[
              { id: 'advisor', label: 'Danışmanım & Belgeler', Icon: Icons.Users },
              { id: 'form', label: 'Öğrenci Bilgi Formu', Icon: Icons.FileText }
            ].map(({ id, label, Icon }) => {
              const isActive = portalView === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  title={isSidebarCollapsed ? label : undefined}
                  onClick={() => changePortalView(id)}
                  className={`group flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C] focus-visible:ring-offset-2 ${
                    isSidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                  } ${
                    isActive
                      ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366] shadow-sm'
                      : 'border-transparent bg-white text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-[#003366]'
                  }`}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isActive ? 'bg-white text-[#003366]' : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-[#003366]'
                  }`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className={`min-w-0 flex-1 truncate ${isSidebarCollapsed ? 'lg:hidden' : ''}`}>{label}</span>
                  {id === 'form' && (
                    <span className={`rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#31569a] ${
                      isSidebarCollapsed ? 'lg:hidden' : ''
                    }`}>
                      %{completionPercentage}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-[1480px] space-y-4 sm:space-y-5">
      <div className="space-y-5">
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:px-5">
          <div>
            <h1 className="text-base font-bold text-[#003366] sm:text-lg">
              {portalView === 'advisor' ? 'Danışmanım & Belgeler' : 'Öğrenci Bilgi Formu'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {portalView === 'advisor'
                ? 'Danışman bilgilerinizi ve belgelerinizi görüntüleyin.'
                : 'Öğrenci bilgilerinizi görüntüleyip güncelleyebilirsiniz.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-slate-50 px-3 py-1.5 font-medium text-slate-600">
              No: <strong className="font-semibold text-slate-800">{formData?.ogrenci_no}</strong>
            </span>
            <span className="rounded-lg bg-[#FFF7D6] px-3 py-1.5 font-medium text-[#6B5300]">
              <strong className="font-semibold text-slate-800">{formData?.sinif}. Sınıf</strong>
              <span className="ml-1">· {formData?.ogrenim_durumu}</span>
            </span>
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-expanded={isMobileSidebarOpen}
              aria-controls="student-portal-sidebar"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-[#003366] shadow-sm transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              Menü
            </button>
          </div>
        </section>

        {portalView === 'advisor' ? (
          <StudentAdvisorHub
            token={token}
            apiBaseUrl={API_BASE_URL}
            studentData={formData}
            officeHours={advisorOfficeHours}
            officeHoursLoading={officeHoursLoading}
          />
        ) : (
        <>
        <section className="rounded-2xl border border-l-4 border-slate-200 border-l-[#F2C94C] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 rounded-xl border border-[#F2C94C]/50 bg-[#FFFDF5] p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF1B8] text-[#6B5300]">
                <Icons.User className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A6B00]">
                  Akademik Danışman
                </p>
                <p className="truncate text-sm font-bold text-[#003366] sm:text-base">
                  {formData?.danisman || 'Danışman bilgisi bulunamadı'}
                </p>
              </div>
            </div>
            {getAcademicUnitLabel(formData) && (
              <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-600 sm:text-right">
                <Icons.Building className="h-4 w-4 shrink-0 text-[#8A6B00]" />
                <span className="truncate">{getAcademicUnitLabel(formData)}</span>
              </div>
            )}
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-medium text-slate-600">Form durumu</span>
              <span className="font-semibold text-[#31569a]">%{completionPercentage}</span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Form tamamlanma oranı"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={completionPercentage}
            >
              <div
                className="h-full rounded-full bg-[#F2C94C] transition-all duration-500"
                style={{ width: `${completionPercentage}%` }}
              ></div>
            </div>
          </div>

          <nav className="mt-5 overflow-x-auto border-t border-slate-100 pt-4" aria-label="Form bölümleri">
            <div className="flex min-w-max items-center gap-2">
              {[
                { id: 'ALL', label: 'Tümü' },
                { id: '1', label: 'Akademik' },
                { id: '2', label: 'Kişisel bilgiler' },
                { id: '3', label: 'Sağlık' },
                { id: '4', label: 'Aile' },
                { id: '5', label: 'Sosyo-ekonomik' },
                { id: '6', label: 'Burs ve çalışma' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-pressed={activeTab === tab.id}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${activeTab === tab.id
                    ? 'bg-[#FFF4CC] text-[#003366]'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </nav>
        </section>

        {error && (
          <div className="p-4 bg-red-50 border border-red-300 text-red-700 rounded-md text-sm flex items-center space-x-2">
            <Icons.AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSaveForm} className="space-y-4 sm:space-y-6">
          {/* ==================================================================== */}
          {/* 1. AKADEMİK KAYITLAR */}
          {/* ==================================================================== */}
          {(activeTab === 'ALL' || activeTab === '1') && (
            <section className="bg-white rounded-md border border-slate-200 p-4 shadow-sm space-y-4 sm:p-6">
              <div className="border-b-2 border-[#F2C94C] pb-2">
                <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
                  <Icons.ShieldCheck className="h-5 w-5 shrink-0 text-[#B08A00]" />
                  <span>1. Akademik Kayıt Bilgileri</span>
                </h2>
                
              </div>

              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 md:grid-cols-4">
                <ReadOnlyField label="Adı Soyadı" value={formData?.ad_soyad} />
                <ReadOnlyField label="Öğrenci No" value={formData?.ogrenci_no} highlight />
                <ReadOnlyField label="Fakülte" value={formData?.fakulte} />
                <ReadOnlyField label="Bölümü" value={formData?.bolum} />
                <ReadOnlyField label="Sınıf" value={formData?.sinif} />
                <ReadOnlyField label="GANO" value={formData?.gano} />
                <ReadOnlyField label="Öğrenim durumu" value={formData?.ogrenim_durumu} />
                <ReadOnlyField label="Mezun olabilir" value={formData?.mezun_olabilir ? 'Evet' : 'Hayır'} />
                <ReadOnlyField label="Uyruk" value={formData?.uyruk} />
              </dl>
            </section>
          )}

          {/* ==================================================================== */}
          {/* 2. KİŞİSEL & İKAMETGAH BİLGİLERİ */}
          {/* ==================================================================== */}
          {(activeTab === 'ALL' || activeTab === '2') && (
            <section className="bg-white rounded-md border border-slate-200 p-4 shadow-sm space-y-4 sm:p-6">
              <div className="border-b-2 border-[#F2C94C] pb-2">
                <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
                  <Icons.User className="h-5 w-5 shrink-0 text-[#B08A00]" />
                  <span>2. Kişisel & İkametgah Bilgileri</span>
                </h2>
              </div>

              <div className="space-y-3 rounded-lg border border-slate-200 bg-[#F8F9FA] p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-400">
                    {formData?.foto ? (
                      <img
                        src={formData.foto}
                        alt="Öğrenci Fotoğrafı"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>FOTO</span>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="text-sm font-semibold text-[#333333]">Öğrenci Fotoğrafı (Vesikalık)</div>
                    <p className="text-xs text-slate-500">
                      JPG veya PNG formatında (maks. 1 MB) dosya yükleyebilir ya da bilgisayar kameranızla doğrudan fotoğraf çekebilirsiniz.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center rounded border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:bg-[#F0F8FF]">
                        <span>{formData?.foto ? 'Fotoğrafı Değiştir' : 'Fotoğraf Yükle'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoChange}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={cameraOpen ? stopCamera : startCamera}
                        disabled={cameraLoading}
                        className="inline-flex items-center gap-1.5 rounded border border-[#B08A00] bg-[#FFF7D6] px-3 py-1.5 text-xs font-semibold text-[#6B5300] transition-colors hover:bg-[#FFEFB3] disabled:opacity-50"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>{cameraLoading ? 'Kamera Açılıyor...' : cameraOpen ? 'Kamerayı Kapat' : 'Kamera ile Çek'}</span>
                      </button>
                      {formData?.foto && (
                        <button
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, foto: '' }))}
                          className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-red-300 hover:text-red-600"
                        >
                          Kaldır
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {cameraError && (
                  <div className="flex items-center gap-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <Icons.AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                    <span>{cameraError}</span>
                  </div>
                )}

                {cameraOpen && (
                  <div className="flex flex-col items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
                    <div className="relative overflow-hidden rounded-lg border border-slate-300 bg-slate-900">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="h-64 w-52 object-cover -scale-x-100"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={capturePhoto}
                        className="rounded bg-[#003366] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#002244]"
                      >
                        Fotoğraf Çek
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="rounded border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                      >
                        İptal
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">T.C. Kimlik No</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    name="tc_kimlik_no"
                    value={formData?.tc_kimlik_no || ''}
                    onChange={handleChange}
                    placeholder="11 haneli T.C. Kimlik No"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Öğretim Türü</label>
                  <SelectField
                    name="ogretim_turu"
                    value={formData?.ogretim_turu || ''}
                    onChange={handleChange}
                  >
                    <option value="">Seçiniz</option>
                    <option value="N.Ö.">N.Ö. (Normal Öğretim)</option>
                    <option value="İ.Ö.">İ.Ö. (İkinci Öğretim)</option>
                  </SelectField>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Kan Grubu</label>
                  <SelectField
                    name="kan_grubu"
                    value={formData?.kan_grubu || 'A Rh+'}
                    onChange={handleChange}
                    className="app-select--accent"
                  >
                    <option value="A Rh+">A Rh(+)</option>
                    <option value="A Rh-">A Rh(-)</option>
                    <option value="B Rh+">B Rh(+)</option>
                    <option value="B Rh-">B Rh(-)</option>
                    <option value="AB Rh+">AB Rh(+)</option>
                    <option value="AB Rh-">AB Rh(-)</option>
                    <option value="0 Rh+">0 Rh(+)</option>
                    <option value="0 Rh-">0 Rh(-)</option>
                  </SelectField>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Cep Tel No <span className="text-xs font-normal text-slate-500">(Başında 0 olmadan 10 hane)</span></label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={13}
                    name="cep_tel"
                    value={formData?.cep_tel || ''}
                    onChange={handleChange}
                    placeholder="5XX XXX XX XX"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">E-Posta</label>
                  <input
                    type="email"
                    name="eposta"
                    value={formData?.eposta || ''}
                    onChange={handleChange}
    
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">İkametgah Türü</label>
                  <SelectField
                    name="ikamet_turu"
                    value={formData?.ikamet_turu || 'KYK Yurdu'}
                    onChange={handleChange}
                  >
                    <option value="Ev">Kendi / Öğrenci Evi</option>
                    <option value="KYK Yurdu">KYK Devlet Yurdu</option>
                    <option value="Özel Yurt">Özel Yurt / Apart</option>
                    <option value="Ailesiyle">Ailesiyle Birlikte</option>
                    <option value="Diğer">Diğer</option>
                  </SelectField>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Öğrencinin Konya'daki İkametgah Adresi</label>
                  <input
                    type="text"
                    name="adres"
                    value={formData?.adres || ''}
                    onChange={handleChange}
                    placeholder="Mahalle, cadde, sokak, no, ilçe / KONYA"
                    className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              {formData?.ikamet_turu === 'Diğer' && (
                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Diğer İkametgah Açıklaması</label>
                  <input
                    type="text"
                    name="ikamet_diger_aciklama"
                    value={formData?.ikamet_diger_aciklama || ''}
                    onChange={handleChange}
                    placeholder="Kaldığınız yerin türünü belirtiniz"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <CountryCityFields
                  countryLabel="Ailenizin Yaşadığı Ülke"
                  cityLabel="Ailenizin Yaşadığı Şehir / İl"
                  countryName="aile_ulke"
                  cityName="aile_ili"
                  countryValue={formData?.aile_ulke}
                  cityValue={formData?.aile_ili}
                  onFieldChange={handleChange}
                />

                <label className="block text-sm font-semibold text-[#333333]">
                  Ailenizin Telefon Numarası <span className="text-xs font-normal text-slate-500">(Başında 0 olmadan)</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={13}
                    name="aile_telefon"
                    value={formData?.aile_telefon || ''}
                    onChange={handleChange}
                    placeholder="5XX XXX XX XX"
                    className="mt-1 w-full rounded border border-slate-300 bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-normal text-[#333333] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                </label>

                <label className="block text-sm font-semibold text-[#333333] sm:col-span-3">
                  Ailenizin Halen Oturmakta Olduğu Ev Adresi
                  <input
                    type="text"
                    name="aile_adres"
                    value={formData?.aile_adres || ''}
                    onChange={handleChange}
                    placeholder="Mahalle, cadde, sokak, no, ilçe / il"
                    className="mt-1 w-full rounded border border-slate-300 bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-normal text-[#333333] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003366]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <CountryCityFields
                  countryLabel="Doğum Ülkesi"
                  cityLabel="Doğum Yeri (Şehir)"
                  countryName="dogum_ulke"
                  cityName="dogum_yeri"
                  countryValue={formData?.dogum_ulke}
                  cityValue={formData?.dogum_yeri}
                  onFieldChange={handleChange}
                />

                {[
                  { name: 'dogum_tarihi', label: 'Doğum Tarihi', type: 'date', min: '1940-01-01', max: new Date().toISOString().slice(0, 10) },
                  { name: 'onceki_mezun_okul', label: 'Önceki Mezun Olduğu Okul', type: 'text' }
                ].map((field) => (
                  <label key={field.name} className="block text-sm font-semibold text-[#333333]">
                    {field.label}
                    <input
                      type={field.type}
                      name={field.name}
                      value={formData?.[field.name] || ''}
                      onChange={handleChange}
                      placeholder={field.placeholder}
                      min={field.min}
                      max={field.max}
                      className="mt-1 w-full rounded border border-slate-300 bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-normal text-[#333333] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  </label>
                ))}
              </div>
            </section>
          )}

          {/* ==================================================================== */}
          {/* 3. ÖZEL & SAĞLIK DURUMLARI */}
          {/* ==================================================================== */}
          {(activeTab === 'ALL' || activeTab === '3') && (
            <section className="bg-white rounded-md border border-slate-200 p-4 shadow-sm space-y-4 sm:p-6">
              <div className="border-b-2 border-[#F2C94C] pb-2">
                <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
                  <Icons.Heart className="h-5 w-5 shrink-0 text-[#B08A00]" />
                  <span>3. Özel & Sağlık Durumları</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md space-y-2">
                  <label className="block font-semibold text-sm text-[#333333]">Engel Durumu</label>
                  <div className="flex items-center space-x-6 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="engel_durumu"
                        value="YOK"
                        checked={formData?.engel_durumu === 'YOK'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Yok</span>
                    </label>
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="engel_durumu"
                        value="VAR"
                        checked={formData?.engel_durumu === 'VAR'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Var</span>
                    </label>
                  </div>
                  {formData?.engel_durumu === 'VAR' && (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={3}
                        name="engel_orani"
                        value={formData?.engel_orani || ''}
                        onChange={handleChange}
                        placeholder="Oran (% 1-100, örn: 40)"
                        className="px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                      <input
                        type="text"
                        name="engel_aciklama"
                        value={formData?.engel_aciklama || ''}
                        onChange={handleChange}
                        placeholder="Engelli olunan durum"
                        className="px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                  )}
                </div>

                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md space-y-2">
                  <label className="block font-semibold text-sm text-[#333333]">Kronik Hastalık Durumu</label>
                  <div className="flex items-center space-x-6 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="kronik_hastalik_durumu"
                        value="YOK"
                        checked={formData?.kronik_hastalik_durumu === 'YOK'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Yok</span>
                    </label>
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="kronik_hastalik_durumu"
                        value="VAR"
                        checked={formData?.kronik_hastalik_durumu === 'VAR'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Var</span>
                    </label>
                  </div>
                  {formData?.kronik_hastalik_durumu === 'VAR' && (
                    <input
                      type="text"
                      name="kronik_hastalik_aciklama"
                      value={formData?.kronik_hastalik_aciklama || ''}
                      onChange={handleChange}
                      placeholder="Hastalık türü (Astım, Diyabet, Kalp vb.)"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded mt-2 text-sm"
                    />
                  )}
                </div>

                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md space-y-1">
                  <label className="block font-semibold text-sm text-[#333333]">Şehit veya Gazi Çocuğu musunuz?</label>
                  <div className="flex items-center space-x-6 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="sehit_gazi_cocugu"
                        value="EVET"
                        checked={formData?.sehit_gazi_cocugu === 'EVET'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Evet</span>
                    </label>
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="sehit_gazi_cocugu"
                        value="HAYIR"
                        checked={formData?.sehit_gazi_cocugu === 'HAYIR'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Hayır</span>
                    </label>
                  </div>
                </div>

                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md space-y-1">
                  <label className="block font-semibold text-sm text-[#333333]">Yetiştirme Yurdunda Kaldınız mı?</label>
                  <div className="flex items-center space-x-6 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="yetistirme_yurdu"
                        value="EVET"
                        checked={formData?.yetistirme_yurdu === 'EVET'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Evet</span>
                    </label>
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="yetistirme_yurdu"
                        value="HAYIR"
                        checked={formData?.yetistirme_yurdu === 'HAYIR'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Hayır</span>
                    </label>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ==================================================================== */}
          {/* 4. ANNE & BABA BİLGİLERİ */}
          {/* ==================================================================== */}
          {(activeTab === 'ALL' || activeTab === '4') && (
            <section className="bg-white rounded-md border border-slate-200 p-4 shadow-sm space-y-5 sm:p-6">
              <div className="border-b-2 border-[#F2C94C] pb-2">
                <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
                  <Icons.Users className="h-5 w-5 shrink-0 text-[#B08A00]" />
                  <span>4. Anne ve Baba Bilgileri</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Anne Formu */}
                <div className="bg-[#F8F9FA] p-4 sm:p-5 rounded-md border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="font-bold text-[#003366] text-sm uppercase">ANNE BİLGİLERİ</h3>
                    <div className="flex items-center space-x-2">
                      <label className="text-xs text-[#666666]">Durum:</label>
                      <SelectField
                        name="anne_hayatta"
                        value={formData?.anne_hayatta || 'SAĞ'}
                        onChange={handleChange}
                        className="app-select--compact"
                        wrapperClassName="w-auto shrink-0"
                      >
                        <option value="SAĞ">Sağ</option>
                        <option value="VEFAT">Vefat Etti</option>
                      </SelectField>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Adı Soyadı</label>
                    <input
                      type="text"
                      name="anne_ad_soyad"
                      value={formData?.anne_ad_soyad || ''}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Cep Tel No <span className="font-normal text-slate-400">(0 olmadan)</span></label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={13}
                      name="anne_cep_tel"
                      value={formData?.anne_cep_tel || ''}
                      onChange={handleChange}
                      placeholder="5XX XXX XX XX"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Mesleği</label>
                    <input
                      type="text"
                      name="anne_meslek"
                      value={formData?.anne_meslek || ''}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Sosyal Güvence</label>
                      <SelectField
                        name="anne_sosyal_guvence"
                        value={formData?.anne_sosyal_guvence || 'VAR'}
                        onChange={handleChange}
                      >
                        <option value="VAR">Var (SGK/Bağkur)</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Aylık Geliri (TL)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        name="anne_aylik_gelir"
                        value={formatCurrencyInput(formData?.anne_aylik_gelir)}
                        onFocus={handleNumericFocus}
                        onKeyDown={blockInvalidNumberKeys}
                        onChange={handleChange}
                        placeholder="Örn: 22.104"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">İş Yerinin Adı</label>
                      <input
                        type="text"
                        name="anne_isyeri"
                        value={formData?.anne_isyeri || ''}
                        onChange={handleChange}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Öğrenim Durumu</label>
                      <input
                        type="text"
                        name="anne_ogrenim_durumu"
                        value={formData?.anne_ogrenim_durumu || ''}
                        onChange={handleChange}
                        placeholder="İlkokul, Lise vb."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                  </div>

                  {formData?.anne_hayatta === 'VEFAT' && (
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Vefat Yılı</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        name="anne_vefat_yili"
                        value={formData?.anne_vefat_yili || ''}
                        onChange={handleChange}
                        placeholder="Örn: 2018"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                  )}
                </div>

                {/* Baba Formu */}
                <div className="bg-[#F8F9FA] p-4 sm:p-5 rounded-md border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="font-bold text-[#003366] text-sm uppercase">BABA BİLGİLERİ</h3>
                    <div className="flex items-center space-x-2">
                      <label className="text-xs text-[#666666]">Durum:</label>
                      <SelectField
                        name="baba_hayatta"
                        value={formData?.baba_hayatta || 'SAĞ'}
                        onChange={handleChange}
                        className="app-select--compact"
                        wrapperClassName="w-auto shrink-0"
                      >
                        <option value="SAĞ">Sağ</option>
                        <option value="VEFAT">Vefat Etti</option>
                      </SelectField>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Adı Soyadı</label>
                    <input
                      type="text"
                      name="baba_ad_soyad"
                      value={formData?.baba_ad_soyad || ''}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Cep Tel No <span className="font-normal text-slate-400">(0 olmadan)</span></label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={13}
                      name="baba_cep_tel"
                      value={formData?.baba_cep_tel || ''}
                      onChange={handleChange}
                      placeholder="5XX XXX XX XX"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Mesleği</label>
                    <input
                      type="text"
                      name="baba_meslek"
                      value={formData?.baba_meslek || ''}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Sosyal Güvence</label>
                      <SelectField
                        name="baba_sosyal_guvence"
                        value={formData?.baba_sosyal_guvence || 'VAR'}
                        onChange={handleChange}
                      >
                        <option value="VAR">Var (SGK/Bağkur)</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Aylık Geliri (TL)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        name="baba_aylik_gelir"
                        value={formatCurrencyInput(formData?.baba_aylik_gelir)}
                        onFocus={handleNumericFocus}
                        onKeyDown={blockInvalidNumberKeys}
                        onChange={handleChange}
                        placeholder="Örn: 25.000"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">İş Yerinin Adı</label>
                      <input
                        type="text"
                        name="baba_isyeri"
                        value={formData?.baba_isyeri || ''}
                        onChange={handleChange}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Öğrenim Durumu</label>
                      <input
                        type="text"
                        name="baba_ogrenim_durumu"
                        value={formData?.baba_ogrenim_durumu || ''}
                        onChange={handleChange}
                        placeholder="İlkokul, Lisans vb."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                  </div>

                  {formData?.baba_hayatta === 'VEFAT' && (
                    <div>
                      <label className="block text-xs font-semibold text-[#666666] mb-1">Vefat Yılı</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        name="baba_vefat_yili"
                        value={formData?.baba_vefat_yili || ''}
                        onChange={handleChange}
                        placeholder="Örn: 2015"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ==================================================================== */}
          {/* 5. AİLE SOSYO-EKONOMİK DURUMU & KARDEŞLER */}
          {/* ==================================================================== */}
          {(activeTab === 'ALL' || activeTab === '5') && (
            <section className="bg-white rounded-md border border-slate-200 p-4 shadow-sm space-y-4 sm:p-6">
              <div className="border-b-2 border-[#F2C94C] pb-2">
                <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
                  <Icons.Building className="h-5 w-5 shrink-0 text-[#B08A00]" />
                  <span>5. Aile Sosyo-Ekonomik Durumu & Kardeşler</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Anne-Baba Birlikte mi Yaşıyor?</label>
                  <SelectField
                    name="anne_baba_birlikte_mi"
                    value={formData?.anne_baba_birlikte_mi || 'BİRLİKTE'}
                    onChange={handleChange}
                  >
                    <option value="BİRLİKTE">Birlikte</option>
                    <option value="BOŞANMIŞ">Boşanmış</option>
                    <option value="AYRI">Ayrı Yaşıyor</option>
                  </SelectField>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Ailede Engelli Birey Var mı?</label>
                  <SelectField
                    name="ailede_engelli_birey"
                    value={formData?.ailede_engelli_birey || 'YOK'}
                    onChange={handleChange}
                  >
                    <option value="YOK">Yok</option>
                    <option value="ANNE">Anne</option>
                    <option value="BABA">Baba</option>
                    <option value="KARDEŞ">Kardeş</option>
                    <option value="BİRDEN FAZLA">Birden Fazla</option>
                  </SelectField>
                  {formData?.ailede_engelli_birey && formData.ailede_engelli_birey !== 'YOK' && (
                    <input
                      type="text"
                      name="ailede_engelli_aciklama"
                      value={formData?.ailede_engelli_aciklama || ''}
                      onChange={handleChange}
                      placeholder="Detay / Kardeş açıklaması"
                      className="mt-2 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366]"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Ailenin Ortalama Aylık Geliri (TL)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    name="aile_aylik_gelir"
                    value={formatCurrencyInput(formData?.aile_aylik_gelir)}
                    onFocus={handleNumericFocus}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={handleChange}
                    placeholder="Örn: 45.000"
                    className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#333333] mb-1">Ailenizin Oturduğu Ev</label>
                  <SelectField
                    name="aile_oturdugu_ev"
                    value={formData?.aile_oturdugu_ev || 'KENDİ EVİ'}
                    onChange={handleChange}
                  >
                    <option value="KENDİ EVİ">Kendi Evi (Borçsuz)</option>
                    <option value="KREDİ ÖDEMELİ KENDİ EVİ">Kredi Ödemeli Kendi Evi</option>
                    <option value="KİRA">Kira</option>
                    <option value="LOJMAN">Lojman / Yakının Evi (Kira Ödenmiyor)</option>
                  </SelectField>
                </div>

                <div>
                  <span className="block text-sm font-semibold text-[#333333] mb-2">
                    Ailenizin Sahip Olduğu (Hisseli ya da Bütün) Mülkler
                  </span>
                  <div className="flex flex-wrap gap-3 rounded border border-slate-200 bg-[#F8F9FA] p-3">
                    {FAMILY_PROPERTY_OPTIONS.map((option) => {
                      const selected = parseSelectedProperties(formData?.aile_mulkleri).some(
                        (item) => item.toLocaleLowerCase('tr-TR') === option.toLocaleLowerCase('tr-TR')
                      );
                      return (
                        <label key={option} className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#333333]">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => handlePropertyToggle(option)}
                            className="rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md text-sm space-y-3">
                <span className="inline-flex items-center gap-2 font-bold text-[#003366]">
                  <span className="h-2 w-2 rounded-full bg-[#F2C94C]"></span>
                  Okuyan Kardeş Sayıları
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Okul Öncesi, İlk & Orta</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      inputMode="numeric"
                      name="kardes_okul_oncesi_ilkogretim"
                      value={numericInputValue(formData?.kardes_okul_oncesi_ilkogretim)}
                      onFocus={handleNumericFocus}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={handleChange}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Lise ve Açık Öğretim</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      inputMode="numeric"
                      name="kardes_lise"
                      value={numericInputValue(formData?.kardes_lise)}
                      onFocus={handleNumericFocus}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={handleChange}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Üniversite (Kent İçi)</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      inputMode="numeric"
                      name="kardes_uni_kent_ici"
                      value={numericInputValue(formData?.kardes_uni_kent_ici)}
                      onFocus={handleNumericFocus}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={handleChange}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Üniversite (Kent Dışı)</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      inputMode="numeric"
                      name="kardes_uni_kent_disi"
                      value={numericInputValue(formData?.kardes_uni_kent_disi)}
                      onFocus={handleNumericFocus}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={handleChange}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2 border-t border-slate-200">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-[#666666] font-semibold">Toplam Kardeş Sayısı:</span>
                    <span
                      aria-live="polite"
                      className="inline-flex min-w-[3.5rem] items-center justify-center rounded border border-slate-200 bg-white px-3 py-1.5 text-center font-bold text-base text-[#003366]"
                    >
                      {totalSiblingCount}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ==================================================================== */}
          {/* 6. BURS, KREDİ & ÇALIŞMA DURUMU */}
          {/* ==================================================================== */}
          {(activeTab === 'ALL' || activeTab === '6') && (
            <section className="bg-white rounded-md border border-slate-200 p-4 shadow-sm space-y-4 sm:p-6">
              <div className="border-b-2 border-[#F2C94C] pb-2">
                <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
                  <Icons.FileText className="h-5 w-5 shrink-0 text-[#B08A00]" />
                  <span>6. Burs, Kredi ve Çalışma Durumu</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md space-y-2">
                  <label className="block font-semibold text-sm text-[#333333]">Burs Alıyor musunuz?</label>
                  <div className="flex items-center space-x-6 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="burs_aliyor_mu"
                        value="EVET"
                        checked={formData?.burs_aliyor_mu === 'EVET'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Evet</span>
                    </label>
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="burs_aliyor_mu"
                        value="HAYIR"
                        checked={formData?.burs_aliyor_mu === 'HAYIR'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Hayır</span>
                    </label>
                  </div>
                  {formData?.burs_aliyor_mu === 'EVET' && (
                    <div className="mt-2 space-y-2 border-t border-slate-200 pt-2">
                      <div className="text-[11px] font-semibold text-slate-500">Standart Burslar (TL/Ay)</div>
                      {STANDARD_SCHOLARSHIP_INSTITUTIONS.map((institution) => {
                        const existing = (formData?.burslar || []).find((b) => b?.kurum === institution);
                        return (
                          <div key={institution} className="flex items-center gap-2">
                            <span className="flex-1 text-xs font-medium text-slate-700">{institution}</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              value={formatCurrencyInput(existing?.miktar)}
                              onKeyDown={blockInvalidNumberKeys}
                              onChange={(e) => setStandardScholarshipAmount(institution, e.target.value)}
                              placeholder="Örn: 3.000 TL"
                              className="w-28 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-right text-xs"
                            />
                          </div>
                        );
                      })}

                      {(formData?.burslar || []).map((item, idx) => {
                        if (STANDARD_SCHOLARSHIP_INSTITUTIONS.includes(item?.kurum)) return null;
                        return (
                          <div key={`custom-burs-${idx}`} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={item?.kurum || ''}
                              onChange={(e) => updateScholarshipItem(idx, 'kurum', e.target.value)}
                              placeholder="Kurum / Vakıf adı"
                              className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              value={formatCurrencyInput(item?.miktar)}
                              onKeyDown={blockInvalidNumberKeys}
                              onChange={(e) => updateScholarshipItem(idx, 'miktar', e.target.value)}
                              placeholder="TL"
                              className="w-24 rounded border border-slate-300 bg-white px-2 py-1.5 text-right text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeScholarshipItem(idx)}
                              aria-label="Bursu kaldır"
                              className="rounded border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-500 hover:border-red-200 hover:text-red-600"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={addCustomScholarship}
                          className="text-xs font-semibold text-[#003366] hover:underline"
                        >
                          + Başka Burs Ekle
                        </button>
                        <span className="text-xs font-bold text-emerald-700">
                          Toplam: {formatCurrencyDisplay(formData?.burs_miktari)} TL
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md space-y-2">
                  <label className="block font-semibold text-sm text-[#333333]">Öğrenim Kredisi Alıyor musunuz?</label>
                  <div className="flex items-center space-x-6 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="ogrenim_kredisi_aliyor_mu"
                        value="EVET"
                        checked={formData?.ogrenim_kredisi_aliyor_mu === 'EVET'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Evet</span>
                    </label>
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="ogrenim_kredisi_aliyor_mu"
                        value="HAYIR"
                        checked={formData?.ogrenim_kredisi_aliyor_mu === 'HAYIR'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Hayır</span>
                    </label>
                  </div>
                  {formData?.ogrenim_kredisi_aliyor_mu === 'EVET' && (
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      name="ogrenim_kredisi_miktari"
                      value={formatCurrencyInput(formData?.ogrenim_kredisi_miktari)}
                      onFocus={handleNumericFocus}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={handleChange}
                      placeholder="Örn: 3.000 (TL/Ay)"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded mt-1 text-sm"
                    />
                  )}
                </div>

                <div className="p-4 bg-[#F8F9FA] border border-slate-200 rounded-md space-y-2">
                  <label className="block font-semibold text-sm text-[#333333]">Çalışıyor musunuz?</label>
                  <div className="flex items-center space-x-6 pt-1">
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="calisiyor_musunuz"
                        value="EVET"
                        checked={formData?.calisiyor_musunuz === 'EVET'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Evet</span>
                    </label>
                    <label className="inline-flex items-center space-x-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="calisiyor_musunuz"
                        value="HAYIR"
                        checked={formData?.calisiyor_musunuz === 'HAYIR'}
                        onChange={handleChange}
                        className="text-[#003366] focus:ring-[#003366]"
                      />
                      <span>Hayır</span>
                    </label>
                  </div>
                  {formData?.calisiyor_musunuz === 'EVET' && (
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      name="calisma_gelir_miktari"
                      value={formatCurrencyInput(formData?.calisma_gelir_miktari)}
                      onFocus={handleNumericFocus}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={handleChange}
                      placeholder="Örn: 12.000 (TL/Ay)"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded mt-1 text-sm"
                    />
                  )}
                </div>
              </div>
            </section>
          )}

          {saveSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-md text-sm flex items-center space-x-2">
              <Icons.CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-600" />
              <span className="font-semibold">
                Bilgi formunuz başarıyla kaydedildi ve danışman sistemine aktarıldı.
              </span>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 border border-red-300 text-red-700 rounded-md text-sm flex items-center space-x-2">
              <Icons.AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Beyan ve Kaydet Butonu */}
          <div className="border-l-4 border-l-[#F2C94C] bg-[#003366] text-white p-4 sm:p-6 rounded-md shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <label className="flex items-start space-x-3 cursor-pointer text-sm text-blue-100 leading-relaxed">
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  onChange={(e) => setDeclarationAccepted(e.target.checked)}
                  className="mt-1 rounded border-blue-300 text-[#F2C94C] focus:ring-[#F2C94C]"
                />
                <span>
                  "Öğrenci Bilgi Formunda yer alan tüm bilgilerin tarafımdan doğru, eksiksiz ve güncel olarak doldurulduğunu beyan ederim."
                </span>
              </label>
              {formData?.kvkk_onay === 'EVET' && (
                <div className="flex flex-wrap items-center gap-2 pl-7 text-xs text-emerald-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Icons.ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      KVKK onayı alındı
                      {formData?.kvkk_onay_tarihi ? ` (${new Date(formData.kvkk_onay_tarihi).toLocaleString('tr-TR')})` : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setKvkkViewOnly(true);
                      setKvkkModalOpen(true);
                    }}
                    className="underline decoration-emerald-300/70 underline-offset-2 transition-colors hover:text-white"
                  >
                    Metni Görüntüle
                  </button>
                </div>
              )}
            </div>
            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center">
              {/* İkincil Buton Stili (Header ile uyumlu beyaz kenarlıklı) */}
              <button
                type="button"
                onClick={handleStudentPrint}
                className="inline-flex w-full items-center justify-center space-x-2 rounded border border-white px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 sm:w-auto"
              >
                <Icons.Printer className="w-4 h-4" />
                <span>Yazdır</span>
              </button>
              {/* Birincil Eylem Butonu */}
              <button
                type="submit"
                disabled={saveLoading || !declarationAccepted}
                className="w-full rounded bg-[#F2C94C] px-4 py-2.5 text-sm font-bold text-[#003366] shadow transition-colors hover:bg-[#E9B93F] disabled:opacity-50 sm:w-auto sm:px-8"
              >
                {saveLoading ? 'Kaydediliyor...' : 'Bilgi Formunu Kaydet'}
              </button>
            </div>
          </div>
        </form>
        </>
        )}
      </div>

      {/* KVKK Aydınlatma Metni ve Açık Rıza Onay Modalı */}
      {kvkkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kvkk-modal-title"
          onClick={() => {
            if (!saveLoading) setKvkkModalOpen(false);
          }}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-4 border-[#F2C94C] bg-[#003366] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <Icons.ShieldCheck className="h-5 w-5 shrink-0 text-[#F2C94C]" />
                <div>
                  <h2 id="kvkk-modal-title" className="text-base font-bold text-white">
                    6698 Sayılı KVKK Aydınlatma Metni ve Açık Rıza Onayı
                  </h2>
                  <p className="text-xs text-blue-100">
                    T.C. Selçuk Üniversitesi Teknoloji Fakültesi Öğrenci Bilgi Formu (TF-ÖİŞL-13)
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saveLoading}
                onClick={() => setKvkkModalOpen(false)}
                aria-label="Kapat"
                className="rounded-lg p-1.5 text-blue-100 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <Icons.X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-slate-700 sm:text-sm">
              <p>
                <strong>1. Veri Sorumlusu:</strong> 6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) uyarınca kişisel verileriniz; veri sorumlusu sıfatıyla <strong>T.C. Selçuk Üniversitesi</strong> adına Teknoloji Fakültesi Dekanlığı tarafından aşağıda açıklanan kapsamda işlenebilecektir.
              </p>
              <p>
                <strong>2. İşlenen Kişisel Veriler:</strong> Öğrenci Bilgi Formu kapsamında beyan ettiğiniz kimlik, iletişim, ikamet, aile ve sosyo-ekonomik durum, burs/kredi/çalışma bilgileri ile <em>özel nitelikli kişisel veri</em> niteliğindeki kan grubu, engel durumu ve kronik hastalık bilgileriniz işlenmektedir.
              </p>
              <p>
                <strong>3. Kişisel Verilerin İşlenme Amaçları:</strong> Toplanan verileriniz; akademik danışmanlık ve rehberlik faaliyetlerinin yürütülmesi, burs ve sosyal destek değerlendirmelerinin yapılması, öğrenciyle veya acil durumlarda ailesiyle iletişim kurulması ve yükseköğretim mevzuatından doğan yükümlülüklerin yerine getirilmesi amaçlarıyla sınırlı olarak işlenmektedir.
              </p>
              <p>
                <strong>4. Veri Aktarımı ve Güvenliği:</strong> Kişisel verileriniz yalnızca yetkili akademik danışmanınız ve ilgili fakülte/üniversite birimleri tarafından erişilebilecek şekilde saklanır; kanunen yetkili kamu kurum ve kuruluşları dışında üçüncü kişilerle paylaşılmaz.
              </p>
              <p>
                <strong>5. KVKK Kapsamındaki Haklarınız:</strong> Kanun’un 11. maddesi uyarınca veri sorumlusuna başvurarak verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, eksik veya yanlış işlenmişse düzeltilmesini ve şartları oluştuğunda silinmesini isteme haklarına sahipsiniz.
              </p>
            </div>

            <div className="space-y-4 border-t border-slate-200 bg-slate-50 px-5 py-4">
              {kvkkViewOnly ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <Icons.ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>
                      Onaylandı
                      {formData?.kvkk_onay_tarihi ? `: ${new Date(formData.kvkk_onay_tarihi).toLocaleString('tr-TR')}` : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setKvkkModalOpen(false);
                      setKvkkViewOnly(false);
                    }}
                    className="rounded-lg bg-[#003366] px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244] sm:text-sm"
                  >
                    Kapat
                  </button>
                </div>
              ) : (
                <>
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-800 sm:text-sm">
                    <input
                      type="checkbox"
                      checked={kvkkAccepted}
                      onChange={(e) => setKvkkAccepted(e.target.checked)}
                      disabled={saveLoading}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#003366]"
                    />
                    <span>
                      6698 sayılı KVKK kapsamındaki Aydınlatma Metni&apos;ni okudum, anladım; formda paylaştığım kişisel ve özel nitelikli kişisel verilerimin belirtilen amaçlarla işlenmesine <strong>açık rıza gösteriyorum</strong>.
                    </span>
                  </label>

                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      disabled={saveLoading}
                      onClick={() => setKvkkModalOpen(false)}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 sm:text-sm"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="button"
                      disabled={!kvkkAccepted || saveLoading}
                      onClick={handleConfirmKvkkAndSave}
                      className="rounded-lg bg-[#003366] px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                    >
                      {saveLoading ? 'Kaydediliyor...' : "KVKK'yı Onayla ve Kaydet"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

// ==============================================================================
// 4. KÖK UYGULAMA (APP - SOL SİDEBARSIZ, ÜST NAVBAR DÜZENİ)
// ==============================================================================
export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('selcuk_token'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('selcuk_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [academicUnitLabel, setAcademicUnitLabel] = useState('');
  const [activeRoleView, setActiveRoleView] = useState('advisor');
  const [scholarshipCriteria, setScholarshipCriteria] = useState(DEFAULT_SCHOLARSHIP_CRITERIA);
  const [criteriaMeta, setCriteriaMeta] = useState(null);

  useEffect(() => {
    if (!token || !user || (user.rol !== 'DANISMAN' && user.rol !== 'BOLUM_BASKANI' && !user.is_department_head)) {
      return;
    }
    let cancelled = false;
    fetch(`${API_BASE_URL}/scholarship-criteria`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.success && data.data) {
          setScholarshipCriteria(mergeScholarshipCriteria(data.data));
          setCriteriaMeta(data.meta || null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, user]);

  const login = async (username, password, expectedRole) => {
    const email = expectedRole === 'OGRENCI' && /^\d+$/.test(username)
      ? `${username}@ogr.selcuk.edu.tr`
      : username.trim();
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: email, password })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      const msg = data.error || 'Giriş başarısız.';
      const detail = data.details ? ` (${data.details})` : '';
      throw new Error(`${msg}${detail}`);
    }

    const matchesExpected =
      expectedRole === 'DANISMAN'
        ? (data.user.rol === 'DANISMAN' || data.user.rol === 'BOLUM_BASKANI')
        : data.user.rol === expectedRole;
    if (!matchesExpected) {
      throw new Error('Bu hesap seçtiğiniz giriş türüne ait değil.');
    }

    localStorage.setItem('selcuk_token', data.token);
    localStorage.setItem('selcuk_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setActiveRoleView('advisor');
    setAcademicUnitLabel('');
  };

  const logout = () => {
    localStorage.removeItem('selcuk_token');
    localStorage.removeItem('selcuk_user');
    setToken(null);
    setUser(null);
    setActiveRoleView('advisor');
    setAcademicUnitLabel('');
  };

  const isDepartmentHeadAccount = Boolean(user && (user.is_department_head || user.rol === 'BOLUM_BASKANI'));
  const isAdvisorAccount = Boolean(user && (user.is_advisor || user.rol === 'DANISMAN' || user.rol === 'BOLUM_BASKANI'));
  const showingDepartmentHeadView = Boolean(
    user && isDepartmentHeadAccount && (activeRoleView === 'department_head' || !isAdvisorAccount)
  );

  const authValue = { token, user, login, logout };

  return (
    <AuthContext.Provider value={authValue}>
      <div className={`${user
        ? isAdvisorAccount && !showingDepartmentHeadView
          ? 'h-[100dvh] overflow-hidden'
          : 'min-h-screen'
        : 'login-shell'} bg-[#F8F9FA] text-[#333333] flex flex-col font-sans`}>
        {/* Üst Navbar: Arka plan #003366, yazılar ve linkler white, Kesinlikle Sol Sidebar Yok! */}
        {user && (
          <header className="sticky top-0 z-40 border-b-4 border-[#F2C94C] bg-[#003366] text-white shadow-sm">
            <div className="relative mx-auto flex h-18 w-full max-w-[1480px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
              {/* Sol: Selçuk Üniversitesi Logosu & Başlık */}
              <div className="flex shrink-0 items-center space-x-2 sm:space-x-3">
                <div className={`flex shrink-0 items-center justify-center ${isAdvisorAccount ? 'h-10 w-10 sm:h-12 sm:w-12' : 'h-10 w-10 sm:h-16 sm:w-16'}`}>
                  <img
                    src={selcukLogo}
                    alt="Selçuk Üniversitesi"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <span className={`font-bold tracking-tight text-white ${isAdvisorAccount
                    ? 'text-sm sm:text-base'
                    : 'max-w-[88px] text-xs leading-tight sm:max-w-none sm:text-base'
                    }`}>
                    {showingDepartmentHeadView ? 'Bölüm Başkanı Paneli' : isAdvisorAccount ? 'Danışman Portalı' : (
                      <>
                        <span className="sm:hidden">Öğrenci</span>
                        <span className="hidden sm:inline">Öğrenci Portalı</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              {/* Sağ: Panel Geçişi, Kullanıcı Bilgisi & Çıkış Yap */}
              <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                {isDepartmentHeadAccount && isAdvisorAccount && (
                  <div
                    role="group"
                    aria-label="Panel Seçimi"
                    className="inline-flex shrink-0 items-center rounded-full border border-[#F2C94C]/40 bg-white/10 p-0.5 text-xs font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveRoleView('advisor')}
                      className={`rounded-full px-2.5 py-1.5 transition-colors sm:px-3 ${!showingDepartmentHeadView
                        ? 'bg-[#F2C94C] text-[#003366] shadow-sm'
                        : 'text-blue-100 hover:text-white'
                        }`}
                    >
                      <span className="sm:hidden">Danışman</span>
                      <span className="hidden sm:inline">Danışman Paneli</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveRoleView('department_head')}
                      className={`rounded-full px-2.5 py-1.5 transition-colors sm:px-3 ${showingDepartmentHeadView
                        ? 'bg-[#F2C94C] text-[#003366] shadow-sm'
                        : 'text-blue-100 hover:text-white'
                        }`}
                    >
                      <span className="sm:hidden">Bölüm Bşk.</span>
                      <span className="hidden sm:inline">Bölüm Başkanı</span>
                    </button>
                  </div>
                )}

                {user ? (
                  <>
                    <div className="flex min-w-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 py-1 pl-1 pr-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F2C94C] text-xs font-bold tracking-wide text-[#003366]">
                        {user.ad_soyad
                          ?.trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part.charAt(0))
                          .join('')
                          .toLocaleUpperCase('tr-TR') || <Icons.User className="h-4 w-4" />}
                      </span>
                      <span className="max-w-[96px] truncate text-xs font-semibold text-white sm:max-w-[180px] sm:text-sm">
                        {user.ad_soyad}
                      </span>
                    </div>

                    <button
                      onClick={logout}
                      aria-label="Güvenli Çıkış"
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 py-1 pl-1 pr-1 text-xs font-semibold text-white transition-colors hover:bg-white/15 sm:pr-3"
                      title="Güvenli Çıkış"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10">
                        <Icons.Logout className="h-3.5 w-3.5" />
                      </span>
                      <span className="hidden sm:inline">Çıkış Yap</span>
                    </button>
                  </>
                ) : (
                  <div className="text-xs text-blue-100 font-medium hidden sm:block">
                    Öğrenci & Danışman Portalı
                  </div>
                )}
              </div>
            </div>
          </header>
        )}

        {/* Ana İçerik Alanı */}
        <main className={isAdvisorAccount && !showingDepartmentHeadView
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
          : showingDepartmentHeadView
            ? 'flex flex-1 flex-col'
            : 'flex min-h-0 flex-1 flex-col'}>
          {!user ? (
            <LoginPage />
          ) : showingDepartmentHeadView ? (
            <DepartmentHeadDashboard
              token={token}
              apiBaseUrl={API_BASE_URL}
              departmentName={user.baskan_bolum || ''}
              criteria={scholarshipCriteria}
              criteriaMeta={criteriaMeta}
              onCriteriaUpdated={(nextCriteria, nextMeta) => {
                setScholarshipCriteria(mergeScholarshipCriteria(nextCriteria));
                setCriteriaMeta(nextMeta || null);
              }}
            />
          ) : isAdvisorAccount ? (
            <AdvisorDashboard
              onAcademicUnitChange={setAcademicUnitLabel}
              scholarshipCriteria={scholarshipCriteria}
              criteriaMeta={criteriaMeta}
            />
          ) : (
            <StudentPortal onAcademicUnitChange={setAcademicUnitLabel} />
          )}
        </main>

        {/* Alt Bilgi Alanı (Footer) */}
        {user && (
          <footer className="mt-auto h-11 shrink-0 border-t border-slate-200 bg-white">
            <div className="mx-auto flex h-full w-full max-w-[1480px] items-center justify-between gap-2 px-4 text-xs leading-relaxed text-[#666666] sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center space-x-2">
                <img
                  src={selcukLogo}
                  alt="Selçuk Üniversitesi"
                  className="h-6 w-6 flex-shrink-0 object-contain"
                />
                <span className="font-semibold text-[#003366]">Selçuk Üniversitesi</span>
                <span className="hidden sm:inline">—</span>
                <span className="hidden min-w-0 truncate sm:inline">
                  {academicUnitLabel || 'Fakülte ve bölüm bilgisi yükleniyor...'}
                </span>
              </div>
              <div className="hidden shrink-0 text-[10px] text-slate-500 sm:block">
                &copy; {new Date().getFullYear()} Öğrenci Danışmanlık ve Bilgi Portalı. Tüm Hakları Saklıdır.
              </div>
            </div>
          </footer>
        )}
      </div>
    </AuthContext.Provider>
  );
}
