import React, { useState, useEffect, createContext, useContext, useMemo } from 'react';
import selcukLogo from '../img/SelcukLogo.png';
import { ADVANCED_FILTER_FIELDS, filterStudentsByCriteria } from './studentFilters.js';
import { createStudentListWorkbook } from './studentListExport.js';
import { createNotesCsv, createNotesWorkbook } from './studentNotesExport.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1';
const ZIMBRA_WEBMAIL_URL = 'https://ogrposta.selcuk.edu.tr/';
const formatEducationType = (educationType) => {
  if (educationType === 'N.Ö.') return 'Normal Öğretim';
  if (educationType === 'İ.Ö.') return 'İkinci Öğretim';
  return educationType || 'Normal Öğretim';
};

const createZimbraComposeUrl = (recipients) => {
  const url = new URL(ZIMBRA_WEBMAIL_URL);
  url.searchParams.set('view', 'compose');
  url.searchParams.set('to', recipients.join(','));
  return url.toString();
};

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
      await login(username, password, loginType === 'student' ? 'OGRENCI' : 'DANISMAN');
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
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  loginType === 'student'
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
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  loginType === 'personnel'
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
                {loginType === 'personnel' && (
                <>
                <button
                  type="button"
                  onClick={() => handleQuickLogin('ayilmaz@selcuk.edu.tr', 'selcuk123', 'personnel')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Danışman</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickLogin('zeynep.arslan@selcuk.edu.tr', 'selcuk123', 'personnel')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Danışman 2</span>
                  </div>
                </button>
                </>
                )}

                {loginType === 'student' && (
                <>
                <button
                  type="button"
                  onClick={() => handleQuickLogin('213301001', 'selcuk123', 'student')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Öğrenci 1</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('213301002', 'selcuk123', 'student')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Öğrenci 2</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('213301003', 'selcuk123', 'student')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Öğrenci 3</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('223401001', 'selcuk123', 'student')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Öğrenci 4</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('223401002', 'selcuk123', 'student')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Öğrenci 5</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickLogin('223401003', 'selcuk123', 'student')}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-xs font-semibold text-slate-800 transition-colors hover:border-[#31569a] hover:bg-blue-50 sm:text-sm"
                >
                  <div className="font-bold">
                    <span>Öğrenci 6</span>
                  </div>
                </button>
                </>
                )}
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
// 2. DANIŞMAN PORTALI (ADVISOR DASHBOARD - YATAY DÜZEN, SOL SİDEBARSIZ)
// ==============================================================================
function AdvisorDashboard({ onAcademicUnitChange }) {
  const { token } = useAuth();
  const [advisorData, setAdvisorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filtreler
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [educationTypeFilter, setEducationTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [advancedFilters, setAdvancedFilters] = useState([]);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [studentsExporting, setStudentsExporting] = useState(false);
  const [selectedStudentNos, setSelectedStudentNos] = useState([]);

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
        onAcademicUnitChange?.(
          getAcademicUnitLabel({
            fakulte: data.data.bolum?.fakulte?.ad,
            ad: data.data.bolum?.ad
          }) || 'Fakülte ve bölüm bilgisi bulunamadı'
        );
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
    fetchAdvisorData();
  }, []);

  useEffect(() => {
    if (!selectedStudent) return;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedStudent(null);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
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

  const handleExportFilteredStudents = async () => {
    setStudentsExporting(true);
    setError(null);
    try {
      const workbookBytes = await createStudentListWorkbook(filteredStudents);
      const fileUrl = window.URL.createObjectURL(new Blob([workbookBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }));
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = `ogrenci-filtre-sonuclari-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setError(err.message || 'Filtrelenen öğrenciler dışa aktarılamadı.');
    } finally {
      setStudentsExporting(false);
    }
  };

  const updateAdvancedFilter = (index, updates) => {
    setAdvancedFilters((current) => current.map((filter, filterIndex) => (
      filterIndex === index ? { ...filter, ...updates } : filter
    )));
  };

  const clearStudentFilters = () => {
    setSearchTerm('');
    setClassFilter('ALL');
    setEducationTypeFilter('ALL');
    setStatusFilter('ALL');
    setAdvancedFilters([]);
  };

  // İstatistiksel Özet Hesaplamaları
  const stats = useMemo(() => {
    const list = advisorData?.ogrenciler || [];
    const total = list.length;
    const noCount = list.filter((s) => s.ogretim_turu === 'N.Ö.').length;
    const ioCount = list.filter((s) => s.ogretim_turu === 'İ.Ö.').length;
    const specialNeeds = list.filter(
      (s) => (s.engel_durumu && s.engel_durumu !== 'YOK') || (s.kronik_hastalik_durumu && s.kronik_hastalik_durumu !== 'YOK')
    ).length;
    const scholarshipCount = list.filter((s) => s.burs_aliyor_mu === 'EVET').length;

    return { total, noCount, ioCount, specialNeeds, scholarshipCount };
  }, [advisorData]);

  // Filtreleme Mantığı
  const filteredStudents = useMemo(() => {
    if (!advisorData?.ogrenciler) return [];
    const basicFilteredStudents = advisorData.ogrenciler.filter((std) => {
      const term = searchTerm.toLowerCase().trim();
      const matchSearch =
        !term ||
        std.ad_soyad?.toLowerCase().includes(term) ||
        std.ogrenci_no?.toLowerCase().includes(term) ||
        std.tc_kimlik?.toLowerCase().includes(term) ||
        std.cep_tel_no?.toLowerCase().includes(term);

      const matchClass = classFilter === 'ALL' || std.sinif?.toString() === classFilter;
      const matchEducation =
        educationTypeFilter === 'ALL' || std.ogretim_turu === educationTypeFilter;
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'SPECIAL' &&
          ((std.engel_durumu && std.engel_durumu !== 'YOK') ||
            (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK')));

      return matchSearch && matchClass && matchEducation && matchStatus;
    });
    return filterStudentsByCriteria(basicFilteredStudents, advancedFilters);
  }, [advisorData, searchTerm, classFilter, educationTypeFilter, statusFilter, advancedFilters]);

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
    () => [...new Set(selectedStudents.map((student) => student.eposta?.trim()).filter(Boolean))],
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
      <div className="max-w-7xl mx-auto px-4 py-12">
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
    <div className="student-portal-container mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
      {selectedStudent && !drawerLoading && (
        <StudentPrintDocument formData={selectedStudent} />
      )}
      <section className="rounded-2xl border border-l-4 border-slate-200 border-l-[#F2C94C] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FFF7D6] text-base font-bold text-[#6B5300] sm:h-14 sm:w-14">
            {advisorData?.ad_soyad
              ?.trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part.charAt(0))
              .join('')
              .toLocaleUpperCase('tr-TR') || 'D'}
          </div>
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-[#FFF7D6] px-2.5 py-1 text-[11px] font-semibold text-[#6B5300]">
              Akademik Danışman
            </span>
            <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">Öğrenci Danışmanlık Paneli</h1>
            <p className="mt-1 text-sm text-slate-500">
              {advisorData?.bolum?.fakulte?.ad || 'Teknoloji Fakültesi'}
              {advisorData?.bolum?.ad ? ` · ${advisorData.bolum.ad}` : ''}
            </p>
          </div>
        </div>
      </section>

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
            <div className="text-xs font-medium text-slate-500">Öğretim dağılımı</div>
            <div className="mt-1 space-y-0.5 text-xs font-semibold text-slate-700">
              <div><span className="text-[#003366]">{stats.noCount}</span> Normal Öğretim</div>
              <div><span className="text-[#B08A00]">{stats.ioCount}</span> İkinci Öğretim</div>
            </div>
          </div>
          <div className="rounded-xl bg-slate-100 p-2.5 text-[#003366]">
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-4 border-b border-slate-100 p-4 sm:p-6">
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
                placeholder="Ad, öğrenci no, T.C. veya telefonla ara"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#F2C94C] focus:bg-white focus:ring-2 focus:ring-[#F2C94C]/30"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <select
                aria-label="Sınıfa göre filtrele"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30"
              >
                <option value="ALL">Tüm sınıflar</option>
                {['1', '2', '3', '4'].map((cls) => <option key={cls} value={cls}>{cls}. Sınıf</option>)}
              </select>
              <select
                aria-label="Öğretim türüne göre filtrele"
                value={educationTypeFilter}
                onChange={(e) => setEducationTypeFilter(e.target.value)}
                className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30"
              >
                <option value="ALL">Tüm öğretim türleri</option>
                <option value="N.Ö.">Normal Öğretim</option>
                <option value="İ.Ö.">İkinci Öğretim</option>
              </select>
              <select
                aria-label="Özel duruma göre filtrele"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30 sm:col-span-2 lg:col-span-1"
              >
                <option value="ALL">Tüm durumlar</option>
                <option value="SPECIAL">Sağlık / engel bildirimi olanlar</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60">
            <button
              type="button"
              aria-expanded={advancedFiltersOpen}
              onClick={() => setAdvancedFiltersOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span>
                <span className="block text-sm font-semibold text-[#003366]">Gelişmiş filtreler</span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  GANO, aile ili, burs ve diğer form alanlarına göre süzün.
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600">
                {advancedFilters.filter((filter) => filter.field && filter.value.trim()).length} etkin
              </span>
            </button>

            {advancedFiltersOpen && (
              <div className="space-y-3 border-t border-slate-200 px-4 py-4">
                <p className="text-xs text-slate-500">
                  Eklediğiniz koşullar birlikte uygulanır (AND).
                </p>
                {advancedFilters.map((filter, index) => {
                  const selectedField = ADVANCED_FILTER_FIELDS.find(
                    (field) => field.key === filter.field
                  );
                  return (
                    <div
                      key={`advanced-filter-${index}`}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_auto]"
                    >
                      <select
                        aria-label={`Filtre ${index + 1} alanı`}
                        value={filter.field}
                        onChange={(event) => {
                          const field = ADVANCED_FILTER_FIELDS.find(
                            (option) => option.key === event.target.value
                          );
                          updateAdvancedFilter(index, {
                            field: event.target.value,
                            operator: field?.operators[0].value || '',
                            value: ''
                          });
                        }}
                        className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30"
                      >
                        <option value="">Alan seçin</option>
                        {ADVANCED_FILTER_FIELDS.map((field) => (
                          <option key={field.key} value={field.key}>{field.label}</option>
                        ))}
                      </select>

                      {selectedField && (
                        <>
                          <select
                            aria-label={`Filtre ${index + 1} koşulu`}
                            value={filter.operator}
                            onChange={(event) => updateAdvancedFilter(index, {
                              operator: event.target.value
                            })}
                            className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30"
                          >
                            {selectedField.operators.map((operator) => (
                              <option key={operator.value} value={operator.value}>
                                {operator.label}
                              </option>
                            ))}
                          </select>
                          {selectedField.type === 'choice' ? (
                            <select
                              aria-label={`Filtre ${index + 1} değeri`}
                              value={filter.value}
                              onChange={(event) => updateAdvancedFilter(index, {
                                value: event.target.value
                              })}
                              className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30"
                            >
                              <option value="">Değer seçin</option>
                              {selectedField.options.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              aria-label={`Filtre ${index + 1} değeri`}
                              type={selectedField.type === 'number' || selectedField.type === 'date'
                                ? selectedField.type
                                : 'text'}
                              step={selectedField.type === 'number' ? '0.01' : undefined}
                              value={filter.value}
                              onChange={(event) => updateAdvancedFilter(index, {
                                value: event.target.value
                              })}
                              placeholder={selectedField.type === 'number' ? 'Örn. 3,50' : 'Filtre değeri'}
                              className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30"
                            />
                          )}
                        </>
                      )}

                      <button
                        type="button"
                        aria-label={`Filtre ${index + 1} satırını kaldır`}
                        onClick={() => setAdvancedFilters((current) => current.filter(
                          (_, filterIndex) => filterIndex !== index
                        ))}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-500 transition-colors hover:border-red-200 hover:text-red-700"
                      >
                        Kaldır
                      </button>
                    </div>
                  );
                })}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAdvancedFilters((current) => [
                      ...current,
                      { field: '', operator: '', value: '' }
                    ])}
                    className="rounded-lg bg-[#003366] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#002244]"
                  >
                    + Koşul ekle
                  </button>
                  {advancedFilters.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setAdvancedFilters([])}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Gelişmiş filtreleri temizle
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite">
              <p className="text-sm font-semibold text-slate-700">
                {selectedStudents.length > 0
                  ? `${selectedStudents.length} öğrenci seçildi · ${selectedRecipientEmails.length} e-posta adresi`
                  : 'E-posta için öğrenci seçin.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportFilteredStudents}
                disabled={filteredStudents.length === 0 || studentsExporting}
                className="rounded-lg border border-[#003366] px-3 py-2 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {studentsExporting ? 'Excel hazırlanıyor...' : `Filtrelenenleri Excel'e aktar (${filteredStudents.length})`}
              </button>
              <button
                type="button"
                onClick={toggleVisibleStudents}
                disabled={filteredStudents.length === 0}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {allVisibleStudentsSelected ? 'Görünenlerin seçimini kaldır' : 'Görünenleri seç'}
              </button>
              {selectedStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedStudentNos([])}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  Seçimi temizle
                </button>
              )}
              {selectedRecipientEmails.length > 0 && (
                <a
                  href={createZimbraComposeUrl(selectedRecipientEmails)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F2C94C] px-4 py-2 text-xs font-bold text-[#003366] transition-colors hover:bg-[#E9B93F]"
                >
                  <Icons.Mail className="h-4 w-4" />
                  Zimbra'da e-posta oluştur
                </a>
              )}
            </div>
          </div>
        </div>

        {filteredStudents.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Öğrenci</th>
                    <th className="px-5 py-3.5">Akademik bilgi</th>
                    <th className="px-5 py-3.5">Telefon</th>
                    <th className="px-5 py-3.5">Durum</th>
                    <th className="px-5 py-3.5 text-right">Form</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((std) => {
                    const hasSpecial =
                      (std.engel_durumu && std.engel_durumu !== 'YOK') ||
                      (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK');
                    const hasEmail = Boolean(std.eposta?.trim());
                    const isStudentSelected = selectedStudentNos.includes(std.ogrenci_no);

                    return (
                      <tr
                        key={std.ogrenci_no}
                        onClick={() => toggleStudentSelection(std.ogrenci_no)}
                        className={`cursor-pointer transition-colors ${isStudentSelected ? 'bg-[#FFFCF1]' : 'hover:bg-[#FFFCF1]'}`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isStudentSelected}
                              aria-label={`${std.ad_soyad} için alıcı seç`}
                              title={hasEmail ? 'E-posta alıcısı olarak seç' : 'E-posta adresi bulunmuyor'}
                              onClick={(event) => event.stopPropagation()}
                              onChange={() => toggleStudentSelection(std.ogrenci_no)}
                              className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#B08A00] focus:ring-[#F2C94C]"
                            />
                            <div>
                              <div className="font-semibold text-slate-800">{std.ad_soyad}</div>
                              <div className="mt-0.5 text-xs text-slate-500">Öğrenci No: {std.ogrenci_no}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-700">{std.sinif}. Sınıf</div>
                          <div className="mt-0.5 text-xs text-slate-500">{formatEducationType(std.ogretim_turu)}</div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{std.cep_tel_no || std.telefon || '—'}</td>
                        <td className="px-5 py-3.5">
                          {hasSpecial ? (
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

            <div className="divide-y divide-slate-100 lg:hidden">
              {filteredStudents.map((std) => {
                const hasSpecial =
                  (std.engel_durumu && std.engel_durumu !== 'YOK') ||
                  (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK');
                const hasEmail = Boolean(std.eposta?.trim());
                const isStudentSelected = selectedStudentNos.includes(std.ogrenci_no);

                return (
                  <div
                    key={std.ogrenci_no}
                    onClick={() => toggleStudentSelection(std.ogrenci_no)}
                    className={`flex cursor-pointer gap-3 p-4 transition-colors ${isStudentSelected ? 'bg-[#FFFCF1]' : 'hover:bg-[#FFFCF1]'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isStudentSelected}
                      aria-label={`${std.ad_soyad} için alıcı seç`}
                      title={hasEmail ? 'E-posta alıcısı olarak seç' : 'E-posta adresi bulunmuyor'}
                      onClick={(event) => event.stopPropagation()}
                      onChange={() => toggleStudentSelection(std.ogrenci_no)}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#B08A00] focus:ring-[#F2C94C]"
                    />
                    <div className="min-w-0 flex-1">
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
                        <span>{formatEducationType(std.ogretim_turu)}</span>
                        <span>{std.cep_tel_no || std.telefon || 'Telefon belirtilmemiş'}</span>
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
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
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

        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500 sm:px-5">
          {filteredStudents.length} / {advisorData?.ogrenciler?.length || 0} öğrenci gösteriliyor
        </div>
      </section>

      {/* 4. Öğrenci Bilgi Formu Penceresi */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center overflow-hidden p-3 sm:p-6">
          <button
            type="button"
            onClick={() => setSelectedStudent(null)}
            aria-label="Öğrenci formu penceresini kapat"
            className="advisor-modal-backdrop absolute inset-0 z-0 h-full w-full cursor-default bg-slate-950/45 backdrop-blur-sm"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="advisor-student-form-title"
            className="advisor-modal-panel relative z-10 flex h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:h-[min(94vh,1040px)] sm:max-h-[94vh] sm:rounded-2xl"
          >
              <div className="flex shrink-0 items-center justify-between gap-3 border-t-2 border-[#F2C94C] border-b border-slate-200 bg-white px-4 py-3.5 text-[#003366] sm:px-6 sm:py-4">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <div className="h-9 w-9 shrink-0 sm:h-10 sm:w-10">
                    <img
                      src={selcukLogo}
                      alt="Selçuk Logo"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Öğrenci Bilgi Formu
                    </div>
                    <h3 id="advisor-student-form-title" className="truncate text-base font-bold leading-tight text-[#003366] sm:text-lg">
                      {selectedStudent.ad_soyad}
                    </h3>
                    <div className="mt-0.5 truncate text-[11px] text-slate-500 sm:text-xs">
                      Öğrenci No: {selectedStudent.ogrenci_no} · {selectedStudent.sinif || '1'}. Sınıf · {formatEducationType(selectedStudent.ogretim_turu)}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={() => setSelectedStudent(null)}
                    aria-label="Öğrenci formunu kapat"
                    className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#003366]"
                  >
                    <Icons.X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Form Bölümleri */}
              <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 sm:gap-2 sm:px-6">
                <button
                  onClick={() => setActiveDrawerTab('all')}
                  className={`whitespace-nowrap rounded-full px-3 py-2 transition-colors ${
                    activeDrawerTab === 'all'
                      ? 'bg-[#FFF7D6] text-[#6B5300]'
                      : 'hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  Tüm Form Bilgileri
                </button>
                <button
                  onClick={() => setActiveDrawerTab('health')}
                  className={`whitespace-nowrap rounded-full px-3 py-2 transition-colors ${
                    activeDrawerTab === 'health'
                      ? 'bg-[#FFF7D6] text-[#6B5300]'
                      : 'hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  Sağlık & Özel Durumlar
                </button>
                <button
                  onClick={() => setActiveDrawerTab('family')}
                  className={`whitespace-nowrap rounded-full px-3 py-2 transition-colors ${
                    activeDrawerTab === 'family'
                      ? 'bg-[#FFF7D6] text-[#6B5300]'
                      : 'hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  Anne & Baba & Kardeşler
                </button>
                <button
                  onClick={() => setActiveDrawerTab('finance')}
                  className={`whitespace-nowrap rounded-full px-3 py-2 transition-colors ${
                    activeDrawerTab === 'finance'
                      ? 'bg-[#FFF7D6] text-[#6B5300]'
                      : 'hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  Sosyo-Ekonomik & Burs
                </button>
                <button
                  onClick={() => setActiveDrawerTab('notes')}
                  className={`whitespace-nowrap rounded-full px-3 py-2 transition-colors ${
                    activeDrawerTab === 'notes'
                      ? 'bg-[#FFF7D6] text-[#6B5300]'
                      : 'hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  Danışman Notları ({studentNotes.length})
                </button>
              </div>

              {/* Çekmece İçeriği */}
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#F8F9FA] p-3 text-sm leading-relaxed text-slate-700 sm:space-y-5 sm:p-6">
                {drawerLoading ? (
                  <div className="py-24 text-center space-y-3">
                    <div className="w-8 h-8 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin mx-auto"></div>
                    <div className="text-slate-500 font-medium">Öğrenci Bilgi Formu yükleniyor...</div>
                  </div>
                ) : (
                  <>
                    {/* 1. ÖBS Bilgileri (Salt Okunur) */}
                    {(activeDrawerTab === 'all' || activeDrawerTab === 'academic') && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center border-b border-[#F2C94C]/70 pb-2">
                          <span className="flex items-center space-x-1.5 text-sm font-bold text-[#003366]">
                            <Icons.ShieldCheck className="w-4 h-4 text-[#B08A00]" />
                            <span>1. Akademik Kayıt Bilgileri</span>
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-[#666666] block">Bölüm:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.akademik_bolum?.ad || 'Bilgisayar Mühendisliği'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Öğretim Türü:</span>
                            <strong className="text-[#333333] text-sm">{formatEducationType(selectedStudent.ogretim_turu)}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Sınıf:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.sinif}. Sınıf</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">GANO:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.genel_akademik_not_ortalamasi ?? '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Doğum Yeri:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.dogum_yeri || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Doğum Tarihi:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.dogum_tarihi || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Uyruğu:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.uyruk || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Önceki Mezun Okul:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.onceki_mezun_okul || '-'}</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 2. Kişisel & İletişim Bilgileri */}
                    {(activeDrawerTab === 'all' || activeDrawerTab === 'contact') && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center gap-1.5 border-b border-[#F2C94C]/70 pb-2 text-sm font-bold text-[#003366]">
                          <Icons.User className="h-4 w-4 text-[#B08A00]" />
                          <span>2. İletişim & İkametgah Bilgileri</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-3 text-xs">
                          <div>
                            <span className="text-[#666666] block">Kan Grubu:</span>
                            <strong className="text-rose-700 text-base">{selectedStudent.kan_grubu || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Cep Tel No:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.cep_tel_no || selectedStudent.telefon || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">E-Posta:</span>
                            <strong className="text-[#333333] text-sm truncate block">{selectedStudent.eposta || '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">İkamet Türü:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.ikamet_turu || '-'}</strong>
                          </div>
                        </div>
                        <div className="space-y-2 mt-2 text-xs">
                          <div>
                            <span className="text-[#666666] block mb-1">Öğrencinin Konya'daki İkamet Adresi:</span>
                            <span className="block rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-[#333333]">{selectedStudent.adres || 'Belirtilmedi'}</span>
                          </div>
                          <div>
                            <span className="text-[#666666] block mb-1">Ailenin Halen Oturmakta Olduğu Adres ve Tel:</span>
                            <span className="block rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-[#333333]">{selectedStudent.aile_adres_telefon || 'Belirtilmedi'}</span>
                          </div>
                          <div>
                            <span className="text-[#666666] block mb-1">Ailenin Yaşadığı İl:</span>
                            <span className="block rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-[#333333]">{selectedStudent.aile_ili || 'Belirtilmedi'}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 3. Özel & Sağlık Durumları */}
                    {(activeDrawerTab === 'all' || activeDrawerTab === 'health') && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center gap-1.5 border-b border-[#F2C94C]/70 pb-2 text-sm font-bold text-[#003366]">
                          <Icons.Heart className="h-4 w-4 text-[#B08A00]" />
                          <span>3. Özel & Sağlık Durumları</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-xs">
                          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                            <span className="text-[#666666] block">Engel Durumu:</span>
                            <strong className="text-[#003366] text-sm">{selectedStudent.engel_durumu || 'YOK'}</strong>
                            {selectedStudent.engel_orani && <span className="ml-1 text-slate-700 font-semibold">(%{selectedStudent.engel_orani})</span>}
                            {selectedStudent.engel_aciklama && <div className="text-xs text-slate-700 mt-1 italic">"{selectedStudent.engel_aciklama}"</div>}
                            {selectedStudent.engel_durumu === 'VAR' && (
                              <div className="mt-1 text-xs text-slate-600">
                                Belge: {selectedStudent.engel_belgesi_var_mi === 'EVET'
                                  ? 'Var'
                                  : selectedStudent.engel_belgesi_var_mi === 'HAYIR' ? 'Yok' : 'Belirtilmemiş'}
                              </div>
                            )}
                          </div>
                          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                            <span className="text-[#666666] block">Kronik Hastalık Durumu:</span>
                            <strong className="text-[#003366] text-sm">{selectedStudent.kronik_hastalik_durumu || 'YOK'}</strong>
                            {selectedStudent.kronik_hastalik_aciklama && <div className="text-xs text-slate-700 mt-1 italic">"{selectedStudent.kronik_hastalik_aciklama}"</div>}
                          </div>
                          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                            <span className="text-[#666666] block">Şehit / Gazi Çocuğu:</span>
                            <strong className="text-[#003366] text-sm">{selectedStudent.sehit_gazi_cocugu || 'HAYIR'}</strong>
                          </div>
                          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                            <span className="text-[#666666] block">Yetiştirme Yurdunda Kalma:</span>
                            <strong className="text-[#003366] text-sm">{selectedStudent.yetistirme_yurdu || 'HAYIR'}</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 4. Anne ve Baba Bilgileri */}
                    {(activeDrawerTab === 'all' || activeDrawerTab === 'family') && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center gap-1.5 border-b border-[#F2C94C]/70 pb-2 text-sm font-bold text-[#003366]">
                          <Icons.Users className="h-4 w-4 text-[#B08A00]" />
                          <span>4. Anne ve Baba Bilgileri</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                          <div className="bg-[#F8F9FA] p-4 rounded border border-slate-200 space-y-1.5">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                              <span className="font-bold text-[#003366] text-sm">ANNE BİLGİLERİ</span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${selectedStudent.anne_hayatta === 'SAĞ' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                                {selectedStudent.anne_hayatta || 'SAĞ'} {selectedStudent.anne_vefat_yili ? `(${selectedStudent.anne_vefat_yili})` : ''}
                              </span>
                            </div>
                            <p><strong>Ad Soyad:</strong> {selectedStudent.anne_ad_soyad || '-'}</p>
                            <p><strong>Telefon:</strong> {selectedStudent.anne_tel || '-'}</p>
                            <p><strong>Meslek:</strong> {selectedStudent.anne_meslek || '-'}</p>
                            <p><strong>İşyeri:</strong> {selectedStudent.anne_isyeri || '-'}</p>
                            <p><strong>Öğrenim:</strong> {selectedStudent.anne_ogrenim_durumu || '-'}</p>
                            <p><strong>Sosyal Güvence:</strong> {selectedStudent.anne_sosyal_guvence || '-'}</p>
                            <p><strong>Aylık Gelir:</strong> {selectedStudent.anne_aylik_gelir ? `${selectedStudent.anne_aylik_gelir} TL` : '0 TL'}</p>
                          </div>

                          <div className="bg-[#F8F9FA] p-4 rounded border border-slate-200 space-y-1.5">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                              <span className="font-bold text-[#003366] text-sm">BABA BİLGİLERİ</span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${selectedStudent.baba_hayatta === 'SAĞ' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                                {selectedStudent.baba_hayatta || 'SAĞ'} {selectedStudent.baba_vefat_yili ? `(${selectedStudent.baba_vefat_yili})` : ''}
                              </span>
                            </div>
                            <p><strong>Ad Soyad:</strong> {selectedStudent.baba_ad_soyad || '-'}</p>
                            <p><strong>Telefon:</strong> {selectedStudent.baba_tel || '-'}</p>
                            <p><strong>Meslek:</strong> {selectedStudent.baba_meslek || '-'}</p>
                            <p><strong>İşyeri:</strong> {selectedStudent.baba_isyeri || '-'}</p>
                            <p><strong>Öğrenim:</strong> {selectedStudent.baba_ogrenim_durumu || '-'}</p>
                            <p><strong>Sosyal Güvence:</strong> {selectedStudent.baba_sosyal_guvence || '-'}</p>
                            <p><strong>Aylık Gelir:</strong> {selectedStudent.baba_aylik_gelir ? `${selectedStudent.baba_aylik_gelir} TL` : '0 TL'}</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 5. Sosyo-Ekonomik Durum & Kardeşler */}
                    {(activeDrawerTab === 'all' || activeDrawerTab === 'family' || activeDrawerTab === 'finance') && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center gap-1.5 border-b border-[#F2C94C]/70 pb-2 text-sm font-bold text-[#003366]">
                          <Icons.Building className="h-4 w-4 text-[#B08A00]" />
                          <span>5. Aile Sosyo-Ekonomik Durumu & Kardeşler</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 mb-3 text-xs">
                          <div>
                            <span className="text-[#666666] block">Anne-Baba Birlikteliği:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.anne_baba_birlikte_mi || 'BİRLİKTE'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Ailede Engelli Birey:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.ailede_engelli_birey || 'YOK'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Ailenin Ortalama Aylık Geliri:</span>
                            <strong className="text-emerald-700 text-sm">{selectedStudent.aile_aylik_gelir ? `${selectedStudent.aile_aylik_gelir} TL` : '-'}</strong>
                          </div>
                          <div>
                            <span className="text-[#666666] block">Ailenin Oturduğu Ev:</span>
                            <strong className="text-[#333333] text-sm">{selectedStudent.aile_oturdugu_ev || 'KENDİ EVİ'}</strong>
                          </div>
                          <div className="col-span-2">
                            <span className="text-[#666666] block">Ailenin Sahip Olduğu Mülkler:</span>
                            <span className="bg-[#F8F9FA] p-2 rounded block border border-slate-200 text-[#333333]">{selectedStudent.aile_mulkleri || 'Belirtilmedi'}</span>
                          </div>
                        </div>

                        <div className="bg-[#F8F9FA] p-3 rounded border border-slate-200">
                          <span className="font-bold text-slate-700 block mb-1 text-xs">Okuyan Kardeş Durumu</span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            <div>Okul Öncesi / İlk: <strong>{selectedStudent.kardes_okul_oncesi_ilkogretim || 0}</strong></div>
                            <div>Lise / Açık: <strong>{selectedStudent.kardes_lise || 0}</strong></div>
                            <div>Üniversite (Kent İçi): <strong>{selectedStudent.kardes_uni_kent_ici || 0}</strong></div>
                            <div>Üniversite (Kent Dışı): <strong>{selectedStudent.kardes_uni_kent_disi || 0}</strong></div>
                          </div>
                          <div className="mt-2 text-right font-bold text-[#003366] text-sm">
                            Toplam Kardeş Sayısı: {selectedStudent.toplam_kardes_sayisi || 0}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 6. Burs, Kredi ve Çalışma Durumu */}
                    {(activeDrawerTab === 'all' || activeDrawerTab === 'finance') && (
                      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="mb-3 flex items-center gap-1.5 border-b border-[#F2C94C]/70 pb-2 text-sm font-bold text-[#003366]">
                          <Icons.FileText className="h-4 w-4 text-[#B08A00]" />
                          <span>6. Burs, Kredi ve Çalışma Durumu</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                            <span className="text-[#666666] block">Burs Durumu:</span>
                            <strong className="text-[#003366] text-sm">{selectedStudent.burs_aliyor_mu || 'HAYIR'}</strong>
                            {selectedStudent.burs_aliyor_mu === 'EVET' && (
                              <div className="text-emerald-700 font-semibold mt-0.5">{selectedStudent.burs_miktari} TL / Ay</div>
                            )}
                          </div>
                          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                            <span className="text-[#666666] block">Öğrenim Kredisi:</span>
                            <strong className="text-[#003366] text-sm">{selectedStudent.ogrenim_kredisi_aliyor_mu || 'HAYIR'}</strong>
                            {selectedStudent.ogrenim_kredisi_aliyor_mu === 'EVET' && (
                              <div className="text-blue-700 font-semibold mt-0.5">{selectedStudent.ogrenim_kredisi_miktari} TL / Ay</div>
                            )}
                          </div>
                          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                            <span className="text-[#666666] block">Çalışma Durumu:</span>
                            <strong className="text-[#003366] text-sm">{selectedStudent.calisiyor_musunuz || 'HAYIR'}</strong>
                            {selectedStudent.calisiyor_musunuz === 'EVET' && (
                              <div className="text-slate-700 font-semibold mt-0.5">Gelir: {selectedStudent.calisma_gelir_miktari} TL / Ay</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {activeDrawerTab === 'notes' && (
                      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                        <div className="mb-4 border-b border-[#F2C94C]/70 pb-3">
                          <h4 className="text-base font-bold text-[#003366]">Danışman Notları</h4>
                          <p className="mt-1 text-xs text-slate-500">
                            Bu notları öğrenci göremez. Notu oluşturan danışman bilgisi korunur.
                          </p>
                          <div className="mt-4 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                            <label className="block text-xs font-semibold text-slate-600">
                              Dışa aktarılacak notlar
                              <select
                                value={notesExportScope}
                                onChange={(event) => setNotesExportScope(event.target.value)}
                                disabled={notesExporting}
                                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-700"
                              >
                                <option value="STUDENT">Bu öğrencinin notları</option>
                                <option value="ALL">Tüm öğrencilerin notları</option>
                              </select>
                            </label>
                            <label className="block text-xs font-semibold text-slate-600">
                              Dosya formatı
                              <select
                                value={notesExportFormat}
                                onChange={(event) => setNotesExportFormat(event.target.value)}
                                disabled={notesExporting}
                                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-700"
                              >
                                <option value="xlsx">Excel (.xlsx)</option>
                                <option value="csv">CSV (.csv)</option>
                              </select>
                            </label>
                            <button
                              type="button"
                              onClick={handleExportStudentNotes}
                              disabled={notesExporting || notesLoading}
                              className="rounded-lg border border-[#003366] px-4 py-2 text-sm font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {notesExporting ? 'Hazırlanıyor...' : 'Dışa aktar'}
                            </button>
                          </div>
                        </div>

                        <form onSubmit={handleSaveStudentNote} className="space-y-3">
                          <label className="block text-sm font-semibold text-slate-700">
                            Not türü
                            <select
                              value={noteType}
                              onChange={(event) => setNoteType(event.target.value)}
                              disabled={notesSaving}
                              className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30"
                            >
                              <option value="GENEL">Genel</option>
                              <option value="AKADEMIK">Akademik</option>
                              <option value="BURSLAR">Burs</option>
                              <option value="GORUSME">Görüşme</option>
                            </select>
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

              {/* Çekmece Alt Eylem Çubuğu: Kurumsal Butonlar */}
              <div className="flex shrink-0 flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:p-4">
                <div className="text-center text-xs text-slate-500 sm:text-left">
                  Selçuk Üniversitesi · Öğrenci Bilgi Formu
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleStudentFormPrint}
                    disabled={drawerLoading}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                  >
                    <Icons.Printer className="h-4 w-4" />
                    <span>Yazdır</span>
                  </button>
                  <button
                    onClick={() => setSelectedStudent(null)}
                    className="flex-1 rounded-lg bg-[#F2C94C] px-4 py-2.5 text-sm font-semibold text-[#003366] transition-colors hover:bg-[#E9B93F] sm:flex-none"
                  >
                    Kapat
                  </button>
                </div>
              </div>
          </section>
        </div>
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
        className={`mt-1 select-none break-words text-sm font-semibold tracking-[0.01em] cursor-default ${
          highlight ? 'text-[#003366] tracking-[0.04em]' : 'text-slate-800'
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
            <td colSpan="3">{value(formData?.ad_soyad)}</td>
            <td rowSpan="6" className="student-print-photo">FOTO</td>
          </tr>
          <tr>
            <th>ÖĞRENCİ NO</th><td>{value(formData?.ogrenci_no)}</td>
            <th>T.C. KİMLİK NO</th><td>{value(formData?.tc_kimlik)}</td>
          </tr>
          <tr>
            <th>BÖLÜMÜ</th><td>{value(formData?.akademik_bolum?.ad)}</td>
            <th>ÖĞRETİM TÜRÜ</th>
            <td>{formatEducationType(formData?.ogretim_turu)}{formData?.sinif ? ` · ${formData.sinif}. Sınıf` : ''}</td>
          </tr>
          <tr>
            <th>CEP TEL NO</th><td>{value(formData?.cep_tel_no)}</td>
            <th>KAN GRUBU</th><td>{value(formData?.kan_grubu || 'A Rh+')}</td>
          </tr>
          <tr>
            <th>E-POSTA</th><td colSpan="3">{value(formData?.eposta)}</td>
          </tr>
          <tr>
            <th>DOĞUM YERİ</th><td>{value(formData?.dogum_yeri)}</td>
            <th>DOĞUM TARİHİ</th><td>{value(formData?.dogum_tarihi)}</td>
          </tr>
          <tr>
            <th>ADRESİ</th><td colSpan="4">{value(formData?.adres)}</td>
          </tr>
          <tr>
            <th>İKAMET TÜRÜ</th>
            <td colSpan="4">
              {choices(formData?.ikamet_turu || 'KYK Yurdu', [
                ['Ev', 'EV'], ['KYK Yurdu', 'KYK YURDU'], ['Özel Yurt', 'ÖZEL YURT'],
                ['Ailesiyle', 'AİLESİYLE'], ['Diğer', 'DİĞER']
              ])}
            </td>
          </tr>
          <tr>
            <th>AİLENİZİN HALEN OTURMAKTA OLDUĞU EV ADRESİ VE TELEFON NUMARASI</th>
            <td colSpan="4">{value(formData?.aile_adres_telefon)}</td>
          </tr>
          <tr>
            <th>AİLENİZİN YAŞADIĞI İL</th><td colSpan="4">{value(formData?.aile_ili)}</td>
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
            <th>ENGEL BELGESİ</th>
            <td colSpan="3">{formData?.engel_durumu === 'VAR' ? yesNo(formData?.engel_belgesi_var_mi) : 'UYGULANMAZ'}</td>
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
            <td colSpan="3">{value(formData?.genel_akademik_not_ortalamasi)}</td>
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
            <th>CEP TEL NO</th><td colSpan="3">{value(formData?.anne_tel)}</td>
          </tr>
          <tr>
            <th>MESLEĞİ</th><td>{value(formData?.anne_meslek)}</td>
            <th>SOSYAL GÜVENCE</th>
            <td>{choices(formData?.anne_sosyal_guvence || 'VAR', [['VAR', 'VAR'], ['YOK', 'YOK']])}</td>
          </tr>
          <tr>
            <th>İŞ YERİNİN ADI</th><td>{value(formData?.anne_isyeri)}</td>
            <th>AYLIK GELİRİ (TL)</th><td>{value(formData?.anne_aylik_gelir)}</td>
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
            <th>CEP TEL NO</th><td colSpan="3">{value(formData?.baba_tel)}</td>
          </tr>
          <tr>
            <th>MESLEĞİ</th><td>{value(formData?.baba_meslek)}</td>
            <th>SOSYAL GÜVENCE</th>
            <td>{choices(formData?.baba_sosyal_guvence || 'VAR', [['VAR', 'VAR'], ['YOK', 'YOK']])}</td>
          </tr>
          <tr>
            <th>İŞ YERİNİN ADI</th><td>{value(formData?.baba_isyeri)}</td>
            <th>AYLIK GELİRİ (TL)</th><td>{value(formData?.baba_aylik_gelir)}</td>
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
            <th>AİLENİN ORTALAMA AYLIK GELİRİ</th><td colSpan="3">{value(formData?.aile_aylik_gelir)} TL</td>
          </tr>
          <tr>
            <th>AİLENİZİN OTURDUĞU EV</th>
            <td colSpan="3">{choices(formData?.aile_oturdugu_ev || 'KENDİ EVİ', [
              ['KENDİ EVİ', 'KENDİ EVİ'], ['LOJMAN', 'LOJMAN / YAKININ EVİ'], ['KREDİ ÖDEMELİ KENDİ EVİ', 'KREDİ ÖDEMELİ KENDİ EVİ'], ['KİRA', 'KİRA']
            ])}</td>
          </tr>
          <tr>
            <th>AİLENİZİN SAHİP OLDUĞU MÜLKLER</th><td colSpan="3">{value(formData?.aile_mulkleri)}</td>
          </tr>
          <tr>
            <th rowSpan="4">KARDEŞ SAYISI</th>
            <td>Okul öncesi, ilk ve ortaöğretimde okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_okul_oncesi_ilkogretim)}</td>
          </tr>
          <tr><td>Lise ve açık öğretimde okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_lise)}</td></tr>
          <tr><td>Üniversitede (kent içi) okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_uni_kent_ici)}</td></tr>
          <tr><td>Üniversitede (kent dışı) okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_uni_kent_disi)}</td></tr>
          <tr>
            <th>TOPLAM KARDEŞ SAYISI</th><td colSpan="3">{value(formData?.toplam_kardes_sayisi)}</td>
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
            <td>{yesNo(formData?.burs_aliyor_mu)} {formData?.burs_aliyor_mu === 'EVET' && `${value(formData?.burs_miktari)} TL`}</td>
            <td>{yesNo(formData?.ogrenim_kredisi_aliyor_mu)} {formData?.ogrenim_kredisi_aliyor_mu === 'EVET' && `${value(formData?.ogrenim_kredisi_miktari)} TL`}</td>
            <td>{yesNo(formData?.calisiyor_musunuz)} {formData?.calisiyor_musunuz === 'EVET' && `${value(formData?.calisma_gelir_miktari)} TL`}</td>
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
    academicUnit?.ad ? `${academicUnit.ad} Bölümü` : null
  ].filter(Boolean).join(' ');
}

function StudentPortal({ activePortalTab, onAcademicUnitChange }) {
  const { token } = useAuth();
  const [formData, setFormData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [declarationAccepted, setDeclarationAccepted] = useState(true);

  // Aktif form bölümü
  const [activeTab, setActiveTab] = useState('ALL');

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
        onAcademicUnitChange?.(
          getAcademicUnitLabel(data.data.akademik_bolum) || 'Fakülte ve bölüm bilgisi bulunamadı'
        );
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

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? 0 : Number(value)) : value,
      ...(name === 'engel_durumu' && value === 'YOK' ? { engel_belgesi_var_mi: '' } : {})
    }));
  };

  const handleStudentPrint = () => {
    handleStudentFormPrint();
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (!declarationAccepted) {
      alert('Lütfen formun altındaki beyan metnini onaylayınız.');
      return;
    }
    setSaveLoading(true);
    setSaveSuccess(false);
    setError(null);

    try {
      const res = await fetch(`${API_BASE_URL}/students/me/form`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();
      if (data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 5000);
      } else {
        throw new Error(data.error || 'Form kaydedilemedi.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  // Form Doluluk Oranı
  const completionPercentage = useMemo(() => {
    if (!formData) return 0;
    const fields = [
      formData.kan_grubu,
      formData.cep_tel_no,
      formData.eposta,
      formData.ikamet_turu,
      formData.adres,
      formData.aile_adres_telefon,
      formData.dogum_yeri,
      formData.dogum_tarihi,
      formData.uyruk,
      formData.onceki_mezun_okul,
      formData.aile_ili,
      formData.anne_ad_soyad,
      formData.anne_tel,
      formData.baba_ad_soyad,
      formData.baba_tel,
      formData.aile_oturdugu_ev
    ];
    const filled = fields.filter((f) => f && f.toString().trim().length > 0).length;
    return Math.round((filled / fields.length) * 100);
  }, [formData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-base font-medium text-[#666666]">Bilgiler yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="student-portal-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
      <StudentPrintDocument formData={formData} />
      <div className={activePortalTab === 'form' ? 'space-y-5' : 'hidden'}>
      <section className="rounded-2xl border border-l-4 border-slate-200 border-l-[#F2C94C] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">Öğrenci Bilgi Formu</h1>
            <p className="mt-1 text-sm text-slate-500">Merhaba, {formData?.ad_soyad}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg bg-slate-50 px-3 py-2 font-medium text-slate-600">
              No: <strong className="font-semibold text-slate-800">{formData?.ogrenci_no}</strong>
            </span>
            <span className="rounded-lg bg-[#FFF7D6] px-3 py-2 font-medium text-[#6B5300]">
              <strong className="font-semibold text-slate-800">{formData?.sinif}. Sınıf</strong>
              <span className="ml-1">· {formatEducationType(formData?.ogretim_turu)}</span>
            </span>
          </div>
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
              { id: '2', label: 'İletişim' },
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
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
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

      <form onSubmit={handleSaveForm} className="space-y-4 sm:space-y-6">
        {/* ==================================================================== */}
        {/* 1. AKADEMİK KAYITLAR VE ÖĞRENCİ GİRİŞ BİLGİLERİ */}
        {/* ==================================================================== */}
        {(activeTab === 'ALL' || activeTab === '1') && (
          <section className="bg-white rounded-md border border-slate-200 p-4 shadow-sm space-y-4 sm:p-6">
            <div className="border-b-2 border-[#F2C94C] pb-2">
              <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
                <Icons.ShieldCheck className="h-5 w-5 shrink-0 text-[#B08A00]" />
                <span>1. Akademik Kayıt ve Kişisel Bilgiler</span>
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Kurumsal kayıt ve GANO bilgileri görüntülenir; diğer alanları öğrenci güncelleyebilir.
              </p>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 md:grid-cols-4">
              <ReadOnlyField label="Adı Soyadı" value={formData?.ad_soyad} />
              <ReadOnlyField label="T.C. Kimlik No" value={formData?.tc_kimlik} />
              <ReadOnlyField label="Öğrenci No" value={formData?.ogrenci_no} highlight />
              <ReadOnlyField label="Bölümü" value={formData?.akademik_bolum?.ad || 'Bilgisayar Mühendisliği'} />
              <ReadOnlyField label="Öğretim Türü" value={formatEducationType(formData?.ogretim_turu)} />
              <ReadOnlyField label="GANO" value={formData?.genel_akademik_not_ortalamasi} />
              {[
                { name: 'dogum_yeri', label: 'Doğum Yeri', type: 'text', placeholder: 'Örn. Ankara' },
                { name: 'dogum_tarihi', label: 'Doğum Tarihi', type: 'date' },
                { name: 'uyruk', label: 'Uyruğu', type: 'text', placeholder: 'Örn. T.C.' },
                { name: 'onceki_mezun_okul', label: 'Önceki Mezun Olduğu Okul', type: 'text' }
              ].map((field) => (
                <label key={field.name} className="min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3">
                  <span className="block text-[11px] font-medium tracking-wide text-slate-500">
                    {field.label}
                  </span>
                  <input
                    type={field.type}
                    name={field.name}
                    value={formData?.[field.name] || ''}
                    onChange={handleChange}
                    placeholder={field.placeholder}
                    className="mt-1 w-full min-w-0 bg-transparent text-sm font-semibold text-slate-800 outline-none focus:text-[#003366]"
                  />
                </label>
              ))}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">Kan Grubu</label>
                <select
                  name="kan_grubu"
                  value={formData?.kan_grubu || 'A Rh+'}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded font-bold text-rose-700 focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                >
                  <option value="A Rh+">A Rh(+)</option>
                  <option value="A Rh-">A Rh(-)</option>
                  <option value="B Rh+">B Rh(+)</option>
                  <option value="B Rh-">B Rh(-)</option>
                  <option value="AB Rh+">AB Rh(+)</option>
                  <option value="AB Rh-">AB Rh(-)</option>
                  <option value="0 Rh+">0 Rh(+)</option>
                  <option value="0 Rh-">0 Rh(-)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">Cep Telefonu</label>
                <input
                  type="text"
                  name="cep_tel_no"
                  value={formData?.cep_tel_no || ''}
                  onChange={handleChange}
                  placeholder="+90 555 000 0000"
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white text-[#333333] transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">E-Posta Adresi</label>
                <input
                  type="email"
                  name="eposta"
                  value={formData?.eposta || ''}
                  onChange={handleChange}
                  placeholder="ogrenci@ogr.selcuk.edu.tr"
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white text-[#333333] transition-colors"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">İkametgah Türü</label>
                <select
                  name="ikamet_turu"
                  value={formData?.ikamet_turu || 'KYK Yurdu'}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                >
                  <option value="Ev">Kendi / Öğrenci Evi</option>
                  <option value="KYK Yurdu">KYK Devlet Yurdu</option>
                  <option value="Özel Yurt">Özel Yurt / Apart</option>
                  <option value="Ailesiyle">Ailesiyle Birlikte</option>
                  <option value="Diğer">Diğer</option>
                </select>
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

            <div>
              <label className="block text-sm font-semibold text-[#333333] mb-1">
                Ailenizin Halen Oturmakta Olduğu Ev Adresi ve Telefon Numarası
              </label>
              <input
                type="text"
                name="aile_adres_telefon"
                value={formData?.aile_adres_telefon || ''}
                onChange={handleChange}
                placeholder="Adres ve sabit/cep telefon numarası"
                className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
              />
            </div>
            <label className="block text-sm font-semibold text-[#333333] sm:max-w-sm">
              Ailenizin Yaşadığı İl
              <input
                type="text"
                name="aile_ili"
                value={formData?.aile_ili || ''}
                onChange={handleChange}
                placeholder="Örn. Ankara"
                className="mt-1 w-full rounded border border-slate-300 bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-normal text-[#333333] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#003366]"
              />
            </label>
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
                  <div className="mt-2 space-y-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        name="engel_orani"
                        value={formData?.engel_orani || ''}
                        onChange={handleChange}
                        placeholder="Oran (% örn: 40)"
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
                    <fieldset>
                      <legend className="text-xs font-semibold text-slate-600">Engellilik belgesi</legend>
                      <div className="mt-1 flex flex-wrap gap-4">
                        {[
                          { value: 'EVET', label: 'Belgem var' },
                          { value: 'HAYIR', label: 'Belgem yok' }
                        ].map((option) => (
                          <label key={option.value} className="inline-flex cursor-pointer items-center gap-2 text-sm">
                            <input
                              type="radio"
                              name="engel_belgesi_var_mi"
                              value={option.value}
                              checked={formData?.engel_belgesi_var_mi === option.value}
                              onChange={handleChange}
                              className="text-[#003366] focus:ring-[#003366]"
                            />
                            <span>{option.label}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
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
                    <select
                      name="anne_hayatta"
                      value={formData?.anne_hayatta || 'SAĞ'}
                      onChange={handleChange}
                      className="px-2.5 py-1 bg-white border border-slate-300 rounded font-semibold text-xs"
                    >
                      <option value="SAĞ">Sağ</option>
                      <option value="VEFAT">Vefat Etti</option>
                    </select>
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

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Cep Tel No</label>
                    <input
                      type="text"
                      name="anne_tel"
                      value={formData?.anne_tel || ''}
                      onChange={handleChange}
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
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Sosyal Güvence</label>
                    <select
                      name="anne_sosyal_guvence"
                      value={formData?.anne_sosyal_guvence || 'VAR'}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    >
                      <option value="VAR">Var (SGK/Bağkur)</option>
                      <option value="YOK">Yok</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Aylık Geliri (TL)</label>
                    <input
                      type="number"
                      name="anne_aylik_gelir"
                      value={formData?.anne_aylik_gelir || 0}
                      onChange={handleChange}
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
                    <select
                      name="baba_hayatta"
                      value={formData?.baba_hayatta || 'SAĞ'}
                      onChange={handleChange}
                      className="px-2.5 py-1 bg-white border border-slate-300 rounded font-semibold text-xs"
                    >
                      <option value="SAĞ">Sağ</option>
                      <option value="VEFAT">Vefat Etti</option>
                    </select>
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

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Cep Tel No</label>
                    <input
                      type="text"
                      name="baba_tel"
                      value={formData?.baba_tel || ''}
                      onChange={handleChange}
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
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Sosyal Güvence</label>
                    <select
                      name="baba_sosyal_guvence"
                      value={formData?.baba_sosyal_guvence || 'VAR'}
                      onChange={handleChange}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    >
                      <option value="VAR">Var (SGK/Bağkur)</option>
                      <option value="YOK">Yok</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">Aylık Geliri (TL)</label>
                    <input
                      type="number"
                      name="baba_aylik_gelir"
                      value={formData?.baba_aylik_gelir || 0}
                      onChange={handleChange}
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
                <select
                  name="anne_baba_birlikte_mi"
                  value={formData?.anne_baba_birlikte_mi || 'BİRLİKTE'}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                >
                  <option value="BİRLİKTE">Birlikte</option>
                  <option value="BOŞANMIŞ">Boşanmış</option>
                  <option value="AYRI">Ayrı Yaşıyor</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">Ailede Engelli Birey Var mı?</label>
                <select
                  name="ailede_engelli_birey"
                  value={formData?.ailede_engelli_birey || 'YOK'}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                >
                  <option value="YOK">Yok</option>
                  <option value="ANNE">Anne</option>
                  <option value="BABA">Baba</option>
                  <option value="KARDEŞ">Kardeş</option>
                  <option value="BİRDEN FAZLA">Birden Fazla</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">Ailenin Ortalama Aylık Geliri (TL)</label>
                <input
                  type="number"
                  name="aile_aylik_gelir"
                  value={formData?.aile_aylik_gelir || 0}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">Ailenizin Oturduğu Ev</label>
                <select
                  name="aile_oturdugu_ev"
                  value={formData?.aile_oturdugu_ev || 'KENDİ EVİ'}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                >
                  <option value="KENDİ EVİ">Kendi Evi (Borçsuz)</option>
                  <option value="KREDİ ÖDEMELİ KENDİ EVİ">Kredi Ödemeli Kendi Evi</option>
                  <option value="KİRA">Kira</option>
                  <option value="LOJMAN">Lojman / Yakının Evi (Kira Ödenmiyor)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#333333] mb-1">
                  Ailenizin Sahip Olduğu Mülkler (Yazlık, Dükkân, Araba vb.)
                </label>
                <input
                  type="text"
                  name="aile_mulkleri"
                  value={formData?.aile_mulkleri || ''}
                  onChange={handleChange}
                  placeholder="Örn: Araba, Yazlık Ev, Dükkân"
                  className="w-full px-3.5 py-2.5 text-base bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:bg-white transition-colors"
                />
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
                    name="kardes_okul_oncesi_ilkogretim"
                    value={formData?.kardes_okul_oncesi_ilkogretim || 0}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#666666] mb-1">Lise ve Açık Öğretim</label>
                  <input
                    type="number"
                    name="kardes_lise"
                    value={formData?.kardes_lise || 0}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#666666] mb-1">Üniversite (Kent İçi)</label>
                  <input
                    type="number"
                    name="kardes_uni_kent_ici"
                    value={formData?.kardes_uni_kent_ici || 0}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#666666] mb-1">Üniversite (Kent Dışı)</label>
                  <input
                    type="number"
                    name="kardes_uni_kent_disi"
                    value={formData?.kardes_uni_kent_disi || 0}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-center text-sm font-semibold"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2 border-t border-slate-200">
                <div className="flex items-center space-x-2">
                  <label className="text-sm text-[#666666] font-semibold">Toplam Kardeş Sayısı:</label>
                  <input
                    type="number"
                    name="toplam_kardes_sayisi"
                    value={formData?.toplam_kardes_sayisi || 0}
                    onChange={handleChange}
                    className="w-20 px-3 py-1.5 bg-white border border-slate-300 rounded text-center font-bold text-base text-[#003366]"
                  />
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
                  <input
                    type="number"
                    name="burs_miktari"
                    value={formData?.burs_miktari || 0}
                    onChange={handleChange}
                    placeholder="Miktar (TL/Ay)"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded mt-1 text-sm"
                  />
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
                    type="number"
                    name="ogrenim_kredisi_miktari"
                    value={formData?.ogrenim_kredisi_miktari || 0}
                    onChange={handleChange}
                    placeholder="Miktar (TL/Ay)"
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
                    type="number"
                    name="calisma_gelir_miktari"
                    value={formData?.calisma_gelir_miktari || 0}
                    onChange={handleChange}
                    placeholder="Aylık Gelir (TL)"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded mt-1 text-sm"
                  />
                )}
              </div>
            </div>
          </section>
        )}

        {/* Beyan ve Kaydet Butonu */}
        <div className="border-l-4 border-l-[#F2C94C] bg-[#003366] text-white p-4 sm:p-6 rounded-md shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <label className="flex items-start space-x-3 cursor-pointer text-sm text-blue-100 max-w-xl leading-relaxed">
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
      </div>

      {activePortalTab === 'advisor' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-l-4 border-slate-200 border-l-[#F2C94C] bg-white p-4 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF1B8] text-[#6B5300]">
                <Icons.Building className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A6B00]">
                  Öğrenci danışmanlık sayfası
                </p>
                <h1 className="text-base font-bold text-slate-900 sm:text-2xl">
                  {getAcademicUnitLabel(formData?.akademik_bolum) || 'Fakülte ve bölüm bilgisi bulunamadı'}
                </h1>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#F2C94C]/50 bg-[#FFFDF5] p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF1B8] text-[#6B5300]">
                  <Icons.User className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A6B00]">
                    Akademik Danışman
                  </p>
                  <p className="truncate text-sm font-bold text-[#003366] sm:text-base">
                    {[formData?.danisman?.unvan, formData?.danisman?.ad_soyad].filter(Boolean).join(' ')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-[52px] text-xs sm:justify-end sm:pl-0">
                {formData?.danisman?.telefon && (
                  <a
                    href={`tel:${formData.danisman.telefon}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-medium text-slate-600 transition-colors hover:border-[#F2C94C] hover:text-[#003366]"
                  >
                    <Icons.Phone className="h-4 w-4 text-[#8A6B00]" />
                    {formData.danisman.telefon}
                  </a>
                )}
                {formData?.danisman?.eposta && (
                  <a
                    href={createZimbraComposeUrl([formData.danisman.eposta])}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-medium text-slate-600 transition-colors hover:border-[#F2C94C] hover:text-[#003366] sm:max-w-[260px]"
                  >
                    <Icons.Mail className="h-4 w-4 shrink-0 text-[#8A6B00]" />
                    <span className="break-all">{formData.danisman.eposta}</span>
                  </a>
                )}
              </div>
            </div>
          </section>

        </div>
      )}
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
  const [activeStudentPage, setActiveStudentPage] = useState('advisor');
  const [isStudentMenuOpen, setIsStudentMenuOpen] = useState(false);

  useEffect(() => {
    if (!isStudentMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsStudentMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isStudentMenuOpen]);

  const login = async (username, password, expectedRole) => {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      const msg = data.error || 'Giriş başarısız.';
      const detail = data.details ? ` (${data.details})` : '';
      throw new Error(`${msg}${detail}`);
    }

    if (data.user.rol !== expectedRole) {
      throw new Error('Bu hesap seçtiğiniz giriş türüne ait değil.');
    }

    localStorage.setItem('selcuk_token', data.token);
    localStorage.setItem('selcuk_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setAcademicUnitLabel('');
    setActiveStudentPage('advisor');
    setIsStudentMenuOpen(false);
  };

  const logout = () => {
    localStorage.removeItem('selcuk_token');
    localStorage.removeItem('selcuk_user');
    setToken(null);
    setUser(null);
    setAcademicUnitLabel('');
    setActiveStudentPage('advisor');
    setIsStudentMenuOpen(false);
  };

  const authValue = { token, user, login, logout };

  return (
    <AuthContext.Provider value={authValue}>
      <div className={`${user ? 'min-h-screen' : 'login-shell'} bg-[#F8F9FA] text-[#333333] flex flex-col font-sans`}>
        {/* Üst Navbar: Arka plan #003366, yazılar ve linkler white, Kesinlikle Sol Sidebar Yok! */}
        {user && (
        <header className="sticky top-0 z-40 border-b-4 border-[#F2C94C] bg-[#003366] text-white shadow-sm">
          <div className="relative mx-auto flex h-18 max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6 lg:px-8">
            <div className={user.rol === 'OGRENCI' ? 'flex shrink-0 items-center gap-1 sm:contents' : 'contents'}>
            {user.rol === 'OGRENCI' && (
              <button
                type="button"
                onClick={() => setIsStudentMenuOpen((isOpen) => !isOpen)}
                aria-label={isStudentMenuOpen ? 'Navigasyonu kapat' : 'Navigasyonu aç'}
                aria-expanded={isStudentMenuOpen}
                aria-controls="student-mobile-navigation"
                className="inline-flex h-9 w-9 shrink-0 flex-col items-center justify-center gap-1 rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2C94C] sm:hidden"
              >
                <span className={`h-0.5 w-5 rounded-full bg-current transition-transform duration-200 ${isStudentMenuOpen ? 'translate-y-1.5 rotate-45' : ''}`} />
                <span className={`h-0.5 w-5 rounded-full bg-current transition-opacity duration-200 ${isStudentMenuOpen ? 'opacity-0' : ''}`} />
                <span className={`h-0.5 w-5 rounded-full bg-current transition-transform duration-200 ${isStudentMenuOpen ? '-translate-y-1.5 -rotate-45' : ''}`} />
              </button>
            )}

            {/* Sol: Selçuk Üniversitesi Logosu & Başlık */}
            <div className="flex items-center space-x-2 sm:space-x-4">
              <div className={`flex shrink-0 items-center justify-center ${user.rol === 'DANISMAN' ? 'h-10 w-10 sm:h-12 sm:w-12' : 'h-10 w-10 sm:h-16 sm:w-16'}`}>
                <img
                  src={selcukLogo}
                  alt="Selçuk Üniversitesi"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <span className={`font-bold tracking-tight text-white ${
                  user.rol === 'DANISMAN'
                    ? 'text-sm sm:text-base'
                    : 'max-w-[88px] text-xs leading-tight sm:max-w-none sm:text-base'
                }`}>
                  {user.rol === 'DANISMAN' ? 'Danışman Portalı' : (
                      <>
                        <span className="sm:hidden">Öğrenci</span>
                        <span className="hidden sm:inline">Öğrenci Portalı</span>
                      </>
                  )}
                </span>
              </div>
            </div>
            </div>

            {user.rol === 'OGRENCI' && (
              <nav
                id="student-mobile-navigation"
                aria-label="Öğrenci portalı"
                className={`${isStudentMenuOpen ? 'block' : 'hidden'} absolute left-4 right-4 top-full z-50 mt-2 space-y-1 rounded-2xl border border-slate-200 bg-white p-2 text-[#003366] shadow-xl sm:hidden`}
              >
                {[
                  { id: 'advisor', label: 'Danışman' },
                  { id: 'form', label: 'Form' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveStudentPage(tab.id);
                      setIsStudentMenuOpen(false);
                    }}
                    aria-current={activeStudentPage === tab.id ? 'page' : undefined}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-semibold transition-colors ${
                      activeStudentPage === tab.id
                        ? 'bg-[#FFF7D6] text-[#003366]'
                        : 'text-slate-600 hover:bg-[#F8FAFC] hover:text-[#003366]'
                    }`}
                  >
                    {tab.label}
                    {activeStudentPage === tab.id && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#B08A00]" />
                    )}
                  </button>
                ))}
              </nav>
            )}

            {user.rol === 'OGRENCI' && (
              <nav
                aria-label="Öğrenci portalı"
                className="hidden shrink-0 items-center justify-center gap-0.5 rounded-full border border-white/10 bg-white/5 p-1 sm:flex sm:flex-1 xl:absolute xl:left-1/2 xl:flex-none xl:-translate-x-1/2"
              >
                {[
                  { id: 'advisor', label: 'Danışman', mobileLabel: 'Danışman' },
                  { id: 'form', label: 'Form', mobileLabel: 'Form' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveStudentPage(tab.id);
                      setIsStudentMenuOpen(false);
                    }}
                    aria-current={activeStudentPage === tab.id ? 'page' : undefined}
                    className={`relative whitespace-nowrap rounded-full px-1.5 py-2 text-[10px] font-semibold transition-all duration-200 ease-out hover:-translate-y-px hover:shadow-sm sm:px-3 sm:text-xs ${
                      activeStudentPage === tab.id
                        ? 'bg-white/15 text-white shadow-sm ring-1 ring-inset ring-[#F2C94C]/45 after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-[#F2C94C]'
                        : 'text-blue-100 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="sm:hidden">{tab.mobileLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </nav>
            )}

            {/* Sağ: Kullanıcı Bilgisi & Çıkış Yap Butonu veya Giriş Durumu */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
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

        {/* Ana İçerik Alanı (Sol sidebar yok - Tam genişlik / Ortalı max-w-7xl) */}
        <main className="flex-1">
          {!user ? (
            <LoginPage />
          ) : user.rol === 'DANISMAN' ? (
            <AdvisorDashboard onAcademicUnitChange={setAcademicUnitLabel} />
          ) : (
            <StudentPortal
              activePortalTab={activeStudentPage}
              onAcademicUnitChange={setAcademicUnitLabel}
            />
          )}
        </main>

        {/* Alt Bilgi Alanı (Footer) */}
        {user && (
        <footer className="bg-white border-t border-slate-200 py-6 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-sm text-[#666666] leading-relaxed gap-3">
            <div className="flex items-center space-x-2">
              <img
                src={selcukLogo}
                alt="Selçuk Üniversitesi"
                className="h-8 w-8 flex-shrink-0 object-contain"
              />
              <span className="font-semibold text-[#003366]">Selçuk Üniversitesi</span>
              <span>—</span>
              <span>
                {academicUnitLabel || 'Fakülte ve bölüm bilgisi yükleniyor...'}
              </span>
            </div>
            <div className="text-xs text-slate-500">
              &copy; {new Date().getFullYear()} Öğrenci Danışmanlık ve Bilgi Portalı. Tüm Hakları Saklıdır.
            </div>
          </div>
        </footer>
        )}
      </div>
    </AuthContext.Provider>
  );
}
