import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { ToastCard } from '../ToastContext.jsx';
import { Icons, selcukLogo } from './Icons.jsx';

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

export default function LoginPage() {
  const { login } = useAuth();
  const [loginType, setLoginType] = useState('student');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!error) return undefined;
    const timer = window.setTimeout(() => setError(''), 5500);
    return () => window.clearTimeout(timer);
  }, [error]);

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
        <div className="relative w-full max-w-[540px]">
          {error && (
            <div className="pointer-events-none absolute bottom-full left-0 right-0 z-20 mb-3 flex justify-center">
              <ToastCard
                message={error}
                type="error"
                onClose={() => setError('')}
                className="w-full max-w-full"
              />
            </div>
          )}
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
                        : e.target.value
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
