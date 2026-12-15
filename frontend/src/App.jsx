import React, { useState, useEffect } from 'react';
import DepartmentHeadDashboard from './AdminDashboard.jsx';
import { ToastProvider } from './ToastContext.jsx';
import {
  DEFAULT_SCHOLARSHIP_CRITERIA,
  mergeScholarshipCriteria
} from './scholarshipScoring.js';
import { API_BASE_URL } from './config.js';
import { AuthContext, useAuth } from './context/AuthContext.jsx';
import { Icons, selcukLogo } from './components/Icons.jsx';
import LoginPage from './components/LoginPage.jsx';
import AdvisorDashboard from './components/AdvisorDashboard.jsx';
import StudentPortal from './components/StudentPortal.jsx';

export { useAuth };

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
    <ToastProvider>
      <AuthContext.Provider value={authValue}>
        <div className={`${user
          ? isAdvisorAccount && !showingDepartmentHeadView
            ? 'h-[100dvh] overflow-hidden'
            : 'min-h-screen'
          : 'login-shell'} bg-[#F8F9FA] text-[#333333] flex flex-col font-sans`}>
          {user && (
            <header className="sticky top-0 z-40 border-b-4 border-[#F2C94C] bg-[#003366] text-white shadow-sm">
              <div className="relative mx-auto flex h-18 w-full max-w-[1480px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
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
                </div>
              </div>
            </header>
          )}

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
    </ToastProvider>
  );
}
