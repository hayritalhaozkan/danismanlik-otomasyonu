import React, { useState, useEffect, createContext, useContext } from 'react';

// API Temel URL (Vite ortam değişkeninden veya varsayılan localhost:3000'den)
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1';

// ==============================================================================
// AUTH CONTEXT (Oturum ve Yetki Yönetimi)
// ==============================================================================
const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

// ==============================================================================
// SVG İKONLARI (Bağımsız ve Çakışmasız)
// ==============================================================================
const Icons = {
  GraduationCap: () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-5.825-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5" />
    </svg>
  ),
  User: () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  ),
  Mail: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  Phone: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
    </svg>
  ),
  Building: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  ),
  Door: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 4h8a2 2 0 012 2v14a2 2 0 01-2 2H8a2 2 0 01-2-2V6a2 2 0 012-2zM14 12h.01" />
    </svg>
  ),
  Search: () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  ),
  X: () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
  Refresh: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  ),
  IdCard: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
    </svg>
  ),
  Lock: () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  ),
  CheckCircle: () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Logout: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  ),
  Edit: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  )
};

// ==============================================================================
// 1. GİRİŞ SAYFASI BİLEŞENİ (LOGIN PAGE)
// ==============================================================================
function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Lütfen kullanıcı adı ve şifrenizi giriniz.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Tek Tıkla Hızlı Test Girişi
  const handleQuickLogin = async (quickUser, quickPass) => {
    setUsername(quickUser);
    setPassword(quickPass);
    setLoading(true);
    setError('');
    try {
      await login(quickUser, quickPass);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex p-3 rounded-md bg-[#003366] text-white shadow-md mb-4">
          <Icons.GraduationCap />
        </div>
        <h2 className="text-2xl font-bold text-[#003366] tracking-tight">
          SELÇUK ÜNİVERSİTESİ
        </h2>
        <p className="text-sm font-medium text-[#0088CC] mt-0.5">
          Teknoloji Fakültesi — Öğrenci Danışmanlık Otomasyonu
        </p>
        <p className="text-xs text-[#666666] mt-2">
          Akademik Danışman & Öğrenci Kimlik Doğrulama Portalı
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-md sm:px-10 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#003366]"></div>

          {error && (
            <div className="mb-5 bg-red-50 border-l-4 border-red-600 p-3.5 rounded text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#333333] mb-1.5">
                Kurumsal E-posta veya Öğrenci No
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Icons.User />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Örn: 213301001 veya ayilmaz@selcuk.edu.tr"
                  className="w-full pl-10 pr-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:border-transparent"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#333333] mb-1.5">
                Şifre
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Icons.Lock />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366] focus:border-transparent"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#003366] text-white text-sm font-semibold rounded hover:bg-[#002244] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#003366] transition-colors disabled:opacity-50"
            >
              {loading ? 'Giriş Yapılıyor...' : 'Sisteme Giriş Yap'}
            </button>
          </form>

          {/* Hızlı Demo Girişi (Prototip İçin) */}
          <div className="mt-6 pt-6 border-t border-slate-200">
            <p className="text-[11px] font-semibold text-[#666666] uppercase tracking-wider text-center mb-3">
              Hızlı Test Hesapları (Tek Tıkla Giriş)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin('ayilmaz@selcuk.edu.tr', 'selcuk123')}
                className="p-2 border border-blue-200 bg-blue-50/50 hover:bg-blue-100/60 rounded text-left transition-colors"
              >
                <div className="text-xs font-bold text-[#003366]">Dr. Ahmet Yılmaz</div>
                <div className="text-[10px] text-slate-500">Akademik Danışman</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('213301001', 'selcuk123')}
                className="p-2 border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100/60 rounded text-left transition-colors"
              >
                <div className="text-xs font-bold text-emerald-800">Ali Kaya</div>
                <div className="text-[10px] text-slate-500">Öğrenci (3. Sınıf)</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==============================================================================
// 2. DANIŞMAN PORTALI BİLEŞENİ (ADVISOR DASHBOARD)
// ==============================================================================
function AdvisorDashboard() {
  const { token, user } = useAuth();
  const [advisorData, setAdvisorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const fetchAdvisorData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/advisors/me/students`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: Veriler yüklenemedi.`);
      const data = await res.json();
      if (data.success) {
        setAdvisorData(data.data);
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdvisorData();
  }, []);

  const handleOpenStudentDetail = async (ogrenciNo) => {
    setDrawerLoading(true);
    setSelectedStudent({ ogrenci_no: ogrenciNo });
    try {
      const res = await fetch(`${API_BASE_URL}/students/${ogrenciNo}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setSelectedStudent(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDrawerLoading(false);
    }
  };

  const filteredStudents = advisorData?.ogrenciler?.filter((std) => {
    const term = searchTerm.toLowerCase().trim();
    return (
      std.ad_soyad.toLowerCase().includes(term) ||
      std.ogrenci_no.toLowerCase().includes(term) ||
      std.sinif.toString().includes(term)
    );
  }) || [];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-sm font-medium text-[#666666]">Danışman verileri yükleniyor...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-red-50 border-l-4 border-red-600 p-5 rounded">
          <p className="text-sm font-semibold text-red-800">Veri Hatası: {error}</p>
          <button
            onClick={fetchAdvisorData}
            className="mt-3 bg-[#003366] text-white text-xs px-3 py-1.5 rounded"
          >
            Tekrar Dene
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Danışman Profil Kartı */}
      <section className="bg-white rounded-md border border-slate-200 shadow-sm p-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#003366]"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start space-x-5">
            <div className="w-16 h-16 rounded-md bg-[#003366]/10 text-[#003366] flex items-center justify-center font-bold text-2xl flex-shrink-0 border border-[#003366]/20">
              {advisorData?.ad_soyad ? advisorData.ad_soyad.charAt(0) : 'D'}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-blue-50 text-[#0088CC] border border-blue-200">
                  {advisorData?.unvan}
                </span>
                <span className="text-xs bg-emerald-50 text-emerald-700 font-medium px-2 py-0.5 rounded border border-emerald-200">
                  Akademik Danışman
                </span>
              </div>
              <h1 className="text-2xl font-bold text-[#003366] mt-1">
                {advisorData?.ad_soyad}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#666666] mt-2">
                <div className="flex items-center space-x-1.5">
                  <Icons.Building />
                  <span>
                    {advisorData?.bolum?.fakulte?.ad} — <strong className="text-[#333333]">{advisorData?.bolum?.ad}</strong>
                  </span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <Icons.Door />
                  <span>Oda: <strong>{advisorData?.oda_no || 'D-204'}</strong></span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-6 bg-[#F8F9FA] p-4 rounded-md border border-slate-200">
            <div className="space-y-1 text-xs text-[#666666]">
              <div className="flex items-center space-x-2">
                <Icons.Mail />
                <span>{advisorData?.eposta}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Icons.Phone />
                <span>{advisorData?.telefon}</span>
              </div>
            </div>
            <div className="h-10 w-px bg-slate-300"></div>
            <div className="text-center">
              <div className="text-2xl font-bold text-[#003366]">
                {advisorData?.ogrenciler?.length || 0}
              </div>
              <div className="text-[11px] font-semibold text-[#666666] uppercase">Kayıtlı Öğrenci</div>
            </div>
          </div>
        </div>
      </section>

      {/* Öğrenci Veri Tablosu */}
      <section className="bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#003366]">Danışmanlık Verilen Öğrenciler</h2>
            <p className="text-xs text-[#666666] mt-0.5">
              Öğrencinin güncel iletişim veya akademik kaydını görmek için satıra tıklayınız.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Icons.Search />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Öğrenci adı veya no ile ara..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-[#F1F5F9] text-[#003366] uppercase text-xs font-semibold tracking-wider border-b border-slate-200">
                <th className="py-3.5 px-6">Öğrenci No</th>
                <th className="py-3.5 px-6">Ad Soyad</th>
                <th className="py-3.5 px-6 text-center">Sınıf</th>
                <th className="py-3.5 px-6 text-center">GNO (Ortalama)</th>
                <th className="py-3.5 px-6 text-center">Durum</th>
                <th className="py-3.5 px-6 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredStudents.length > 0 ? (
                filteredStudents.map((std, idx) => (
                  <tr
                    key={std.ogrenci_no}
                    onClick={() => handleOpenStudentDetail(std.ogrenci_no)}
                    className={`${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#F8F9FA]'
                    } hover:bg-blue-50/70 transition-colors cursor-pointer group`}
                  >
                    <td className="py-4 px-6 font-mono font-semibold text-[#003366]">
                      {std.ogrenci_no}
                    </td>
                    <td className="py-4 px-6 font-medium text-[#333333] group-hover:text-[#0088CC]">
                      {std.ad_soyad}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {std.sinif}. Sınıf
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${
                          Number(std.gno) >= 3.5
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-[#003366]'
                        }`}
                      >
                        {Number(std.gno).toFixed(2)}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                        <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-green-500"></span>
                        {std.durum}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenStudentDetail(std.ogrenci_no);
                        }}
                        className="border border-[#003366] text-[#003366] hover:bg-[#F0F8FF] text-xs font-semibold px-3 py-1.5 rounded transition-colors"
                      >
                        Detay Görüntüle
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-[#666666]">
                    Kayıt bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sağ Drawer (Detay Paneli) */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setSelectedStudent(null)}
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
          ></div>
          <div className="fixed inset-y-0 right-0 pl-10 max-w-full flex">
            <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-slate-200">
              <div className="p-6 bg-[#003366] text-white flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase text-blue-200 font-medium">Öğrenci Profili</div>
                  <h3 className="text-lg font-bold">{selectedStudent.ad_soyad}</h3>
                  <div className="text-xs font-mono text-blue-100 mt-0.5">
                    No: {selectedStudent.ogrenci_no}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="p-1 rounded text-white/80 hover:text-white"
                >
                  <Icons.X />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {drawerLoading ? (
                  <div className="py-20 text-center text-xs text-slate-500">Yükleniyor...</div>
                ) : (
                  <>
                    <div className="bg-[#F8F9FA] p-4 rounded border border-slate-200 text-sm grid grid-cols-2 gap-3">
                      <div>
                        <span className="text-xs text-[#666666] block">Sınıf</span>
                        <span className="font-semibold">{selectedStudent.sinif}. Sınıf</span>
                      </div>
                      <div>
                        <span className="text-xs text-[#666666] block">GNO</span>
                        <span className="font-bold text-[#003366]">{selectedStudent.gno} / 4.00</span>
                      </div>
                      <div>
                        <span className="text-xs text-[#666666] block">Öğrenim Durumu</span>
                        <span className="font-medium text-emerald-700">{selectedStudent.durum}</span>
                      </div>
                      <div>
                        <span className="text-xs text-[#666666] block">T.C. Kimlik No</span>
                        <span className="font-mono text-slate-700">{selectedStudent.tc_kimlik || '-'}</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-[#003366] uppercase">İletişim Bilgileri</h4>
                      <div className="p-3 border border-slate-200 rounded flex items-center space-x-3">
                        <Icons.Mail />
                        <div>
                          <div className="text-[11px] text-slate-500">E-Posta</div>
                          <div className="text-sm font-medium">{selectedStudent.eposta}</div>
                        </div>
                      </div>
                      <div className="p-3 border border-slate-200 rounded flex items-center space-x-3">
                        <Icons.Phone />
                        <div>
                          <div className="text-[11px] text-slate-500">Telefon</div>
                          <div className="text-sm font-medium">{selectedStudent.telefon}</div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="p-4 bg-[#F8F9FA] border-t border-slate-200 flex justify-end">
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="px-4 py-2 text-xs font-semibold border border-[#003366] text-[#003366] rounded hover:bg-blue-50"
                >
                  Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==============================================================================
// 3. ÖĞRENCİ PORTALI BİLEŞENİ (STUDENT PORTAL & CONTACT EDIT)
// ==============================================================================
function StudentPortal() {
  const { token, user } = useAuth();
  const [studentData, setStudentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Düzenlenebilir alanlar (Telefon, E-posta)
  const [telefon, setTelefon] = useState('');
  const [eposta, setEposta] = useState('');
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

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
        setStudentData(data.data);
        setTelefon(data.data.telefon || '');
        setEposta(data.data.eposta || '');
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, []);

  // Öğrencinin Kendi İletişim Bilgilerini Güncellemesi (PUT Seam)
  const handleUpdateContact = async (e) => {
    e.preventDefault();
    setSaveLoading(true);
    setSaveSuccess(false);
    setError(null);

    try {
      const res = await fetch(`${API_BASE_URL}/students/me/contact`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ telefon, eposta })
      });

      const data = await res.json();
      if (data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 4000);
      } else {
        throw new Error(data.error || 'Güncelleme yapılamadı.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-sm font-medium text-[#666666]">Öğrenci profiliniz yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Karşılama Kartı */}
      <div className="bg-[#003366] text-white p-6 rounded-md shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase bg-[#0088CC] px-2.5 py-0.5 rounded font-semibold tracking-wider">
            Lisans Öğrenci Portalı
          </span>
          <h1 className="text-2xl font-bold mt-2">
            Hoş Geldiniz, {studentData?.ad_soyad}
          </h1>
          <p className="text-xs text-blue-100 font-mono mt-1">
            Öğrenci No: {studentData?.ogrenci_no} | T.C.: {studentData?.tc_kimlik}
          </p>
        </div>
        <div className="text-right sm:border-l sm:border-blue-400/30 sm:pl-6">
          <div className="text-xs text-blue-200">Kayıtlı Bölüm</div>
          <div className="text-sm font-semibold text-white">
            {studentData?.akademik_bolum?.ad || 'Bilgisayar Mühendisliği'}
          </div>
          <div className="text-xs text-blue-300">
            {studentData?.akademik_bolum?.fakulte || 'Teknoloji Fakültesi'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sol Kolon (2 Birim): Akademik Bilgiler & Danışman */}
        <div className="lg:col-span-2 space-y-8">
          {/* 1. Akademik Durum (Salt Okunur - ÖBS Kontrollü) */}
          <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 relative overflow-hidden">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-[#003366]">
                Akademik Durum Özeti (Salt Okunur)
              </h2>
              <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded border border-slate-200">
                ÖBS / Rektörlük Doğrulamalı
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-[#F8F9FA] p-3.5 rounded border border-slate-200">
                <span className="text-xs text-[#666666] block">Sınıf Düzeyi</span>
                <span className="text-lg font-bold text-[#333333]">
                  {studentData?.sinif}. Sınıf
                </span>
              </div>

              <div className="bg-[#F8F9FA] p-3.5 rounded border border-slate-200">
                <span className="text-xs text-[#666666] block">Genel Ortalama (GNO)</span>
                <span className="text-lg font-bold text-[#003366]">
                  {studentData?.gno} / 4.00
                </span>
              </div>

              <div className="bg-[#F8F9FA] p-3.5 rounded border border-slate-200">
                <span className="text-xs text-[#666666] block">Öğrenim Durumu</span>
                <span className="inline-block mt-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
                  {studentData?.durum}
                </span>
              </div>

              <div className="bg-[#F8F9FA] p-3.5 rounded border border-slate-200">
                <span className="text-xs text-[#666666] block">Kayıt Tarihi</span>
                <span className="text-sm font-medium text-[#333333] block mt-1">
                  {studentData?.kayit_tarihi
                    ? new Date(studentData.kayit_tarihi).toLocaleDateString('tr-TR')
                    : '15.09.2021'}
                </span>
              </div>
            </div>

            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800 flex items-start space-x-2">
              <span className="font-bold">Bilgi:</span>
              <span>
                Akademik kayıtlar (Sınıf, Not Ortalaması ve Ders İntibakları) doğrudan Fakülte Öğrenci İşleri sistemi tarafından işlenmekte olup bu ekrandan değiştirilemez.
              </span>
            </div>
          </div>

          {/* 2. Sorumlu Danışman Bilgileri */}
          <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-bold text-[#003366] mb-4 border-b border-slate-100 pb-3">
              Atanmış Akademik Danışmanınız
            </h2>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#F8F9FA] rounded border border-slate-200">
              <div className="flex items-center space-x-4">
                <div className="w-14 h-14 rounded-md bg-[#003366] text-white flex items-center justify-center font-bold text-xl">
                  {studentData?.danisman?.ad_soyad?.charAt(0) || 'D'}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#0088CC]">
                    {studentData?.danisman?.unvan}
                  </div>
                  <div className="text-base font-bold text-[#333333]">
                    {studentData?.danisman?.ad_soyad}
                  </div>
                  <div className="text-xs text-[#666666] mt-0.5">
                    Oda: <strong>{studentData?.danisman?.oda_no || 'D-204'}</strong>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-[#666666]">
                <div className="flex items-center space-x-2">
                  <Icons.Mail />
                  <a
                    href={`mailto:${studentData?.danisman?.eposta}`}
                    className="hover:text-[#0088CC] transition-colors"
                  >
                    {studentData?.danisman?.eposta}
                  </a>
                </div>
                <div className="flex items-center space-x-2">
                  <Icons.Phone />
                  <span>{studentData?.danisman?.telefon}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sağ Kolon (1 Birim): İletişim Bilgileri Düzenleme Formu */}
        <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-[#003366] flex items-center space-x-2">
              <Icons.Edit />
              <span>İletişim Bilgilerini Güncelle</span>
            </h2>
            <p className="text-xs text-[#666666] mt-1">
              Danışmanınızın ve üniversitenin sizinle iletişim kurabilmesi için bu bilgileri güncel tutunuz.
            </p>
          </div>

          {saveSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded text-xs flex items-center space-x-2">
              <Icons.CheckCircle />
              <span>İletişim bilgileriniz başarıyla güncellendi!</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-300 text-red-700 rounded text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleUpdateContact} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#333333] mb-1">
                İletişim Telefonu
              </label>
              <input
                type="text"
                value={telefon}
                onChange={(e) => setTelefon(e.target.value)}
                placeholder="+90 555 123 4567"
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#333333] mb-1">
                Kurumsal E-posta
              </label>
              <input
                type="email"
                value={eposta}
                onChange={(e) => setEposta(e.target.value)}
                placeholder="ornek@ogr.selcuk.edu.tr"
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={saveLoading}
              className="w-full py-2.5 px-4 bg-[#003366] text-white text-xs font-bold rounded hover:bg-[#002244] transition-colors disabled:opacity-50"
            >
              {saveLoading ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ==============================================================================
// 4. ANA UYGULAMA (ROUTING VE SHELL)
// ==============================================================================
export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('selcuk_token'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('selcuk_user');
    return saved ? JSON.parse(saved) : null;
  });

  const login = async (username, password) => {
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

    localStorage.setItem('selcuk_token', data.token);
    localStorage.setItem('selcuk_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('selcuk_token');
    localStorage.removeItem('selcuk_user');
    setToken(null);
    setUser(null);
  };

  const authValue = { token, user, login, logout };

  return (
    <AuthContext.Provider value={authValue}>
      <div className="min-h-screen bg-[#F8F9FA] text-[#333333] flex flex-col font-sans">
        {/* Ortak Kurumsal Navbar (Giriş yapılmışsa) */}
        {user && (
          <header className="bg-[#003366] text-white shadow-md sticky top-0 z-40">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-white/10 p-2 rounded border border-white/20">
                  <Icons.GraduationCap />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-bold tracking-tight text-base sm:text-lg">SELÇUK ÜNİVERSİTESİ</span>
                    <span className="text-[10px] bg-[#0088CC] px-2 py-0.5 rounded font-medium uppercase">
                      Teknoloji Fakültesi
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-200">
                    Öğrenci Danışmanlık Bilgi ve Otomasyon Sistemi
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <div className="text-right hidden sm:block">
                  <div className="text-xs font-semibold">{user.ad_soyad}</div>
                  <div className="text-[10px] text-blue-200">
                    {user.rol === 'DANISMAN' ? 'Akademik Danışman' : 'Lisans Öğrencisi'}
                  </div>
                </div>
                <button
                  onClick={logout}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium bg-red-600/80 hover:bg-red-700 rounded text-white transition-colors"
                  title="Güvenli Çıkış"
                >
                  <Icons.Logout />
                  <span>Çıkış Yap</span>
                </button>
              </div>
            </div>
          </header>
        )}

        {/* Ana İçerik Yönlendirmesi */}
        <main className="flex-1">
          {!user ? (
            <LoginPage />
          ) : user.rol === 'DANISMAN' ? (
            <AdvisorDashboard />
          ) : (
            <StudentPortal />
          )}
        </main>

        {/* Kurumsal Footer */}
        <footer className="bg-white border-t border-slate-200 py-6 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#666666] gap-3">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-[#003366]">Selçuk Üniversitesi</span>
              <span>—</span>
              <span>Teknoloji Fakültesi Bilgisayar Mühendisliği Bölümü</span>
            </div>
            <div>
              &copy; {new Date().getFullYear()} Öğrenci Danışmanlık Otomasyonu. Tüm Hakları Saklıdır.
            </div>
          </div>
        </footer>
      </div>
    </AuthContext.Provider>
  );
}
