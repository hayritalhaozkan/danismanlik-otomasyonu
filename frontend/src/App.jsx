import React, { useState, useEffect, createContext, useContext } from 'react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// ==============================================================================
// SVG İKONLARI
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
  Lock: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
  FileText: () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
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
  ShieldCheck: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  )
};

// ==============================================================================
// 1. GİRİŞ SAYFASI (LOGIN PAGE)
// ==============================================================================
function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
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

  const handleQuickLogin = async (user, pass) => {
    setUsername(user);
    setPassword(pass);
    setLoading(true);
    setError('');
    try {
      await login(user, pass);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex p-3 rounded-md bg-[#003366] text-white shadow mb-3">
          <Icons.GraduationCap />
        </div>
        <h2 className="text-2xl font-bold text-[#003366] tracking-tight">
          SELÇUK ÜNİVERSİTESİ
        </h2>
        <p className="text-sm font-semibold text-[#0088CC] mt-0.5">
          Öğrenci Danışmanlık ve Bilgi Otomasyonu
        </p>
        <p className="text-xs text-[#666666] mt-1">
          Öğrenci ve Akademik Danışman Portalı
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-md sm:px-10 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#003366]"></div>

          {error && (
            <div className="mb-4 bg-red-50 border-l-4 border-red-600 p-3 rounded text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#333333] mb-1">
                Öğrenci No veya Danışman E-posta
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Örn: 213301001 veya ayilmaz@selcuk.edu.tr"
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#333333] mb-1">
                Şifre
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#003366]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#003366] text-white text-xs font-bold rounded hover:bg-[#002244] transition-colors disabled:opacity-50"
            >
              {loading ? 'Giriş Yapılıyor...' : 'Sisteme Giriş Yap'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-[11px] font-semibold text-[#666666] uppercase text-center mb-2.5">
              Tek Tıkla Demo Giriş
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
// 2. DANIŞMAN PORTALI (ADVISOR DASHBOARD)
// ==============================================================================
function AdvisorDashboard() {
  const { token } = useAuth();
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
      std.sinif.toString().includes(term) ||
      (std.ogretim_turu && std.ogretim_turu.toLowerCase().includes(term))
    );
  }) || [];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-sm font-medium text-[#666666]">Danışmanlık verileri yükleniyor...</div>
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
              <div>E-Posta: <strong className="text-[#333333]">{advisorData?.eposta}</strong></div>
              <div>Telefon: <strong className="text-[#333333]">{advisorData?.telefon}</strong></div>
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

      {/* Öğrenci Tablosu */}
      <section className="bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#003366]">Danışmanlık Verilen Öğrenciler</h2>
            <p className="text-xs text-[#666666] mt-0.5">
              Öğrencinin detaylı danışmanlık ve bilgi formunu görüntülemek için satıra tıklayınız.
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
              placeholder="Öğrenci adı, no veya sınıf ile ara..."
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
                <th className="py-3.5 px-6 text-center">Öğretim Türü</th>
                <th className="py-3.5 px-6 text-center">Kan Grubu</th>
                <th className="py-3.5 px-6 text-center">İletişim</th>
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
                      <span className="inline-block px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-[#0088CC] border border-blue-200">
                        {std.ogretim_turu || 'N.Ö.'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center font-semibold text-rose-700">
                      {std.kan_grubu || '-'}
                    </td>
                    <td className="py-4 px-6 text-center text-xs text-[#666666]">
                      {std.cep_tel_no || std.telefon || '-'}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenStudentDetail(std.ogrenci_no);
                        }}
                        className="border border-[#003366] text-[#003366] hover:bg-[#F0F8FF] text-xs font-semibold px-3 py-1.5 rounded transition-colors"
                      >
                        Formu Görüntüle
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-[#666666]">
                    Kayıt bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* TF-ÖİŞL-13 Form Görüntüleme Çekmecesi */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            onClick={() => setSelectedStudent(null)}
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
          ></div>
          <div className="fixed inset-y-0 right-0 pl-10 max-w-full flex">
            <div className="w-screen max-w-3xl bg-white shadow-2xl flex flex-col border-l border-slate-200">
              <div className="p-6 bg-[#003366] text-white flex items-center justify-between">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-blue-200 font-semibold">
                    Öğrenci Bilgi ve Danışmanlık Formu
                  </div>
                  <h3 className="text-xl font-bold mt-0.5">{selectedStudent.ad_soyad}</h3>
                  <div className="text-xs font-mono text-blue-100 mt-0.5">
                    Öğrenci No: {selectedStudent.ogrenci_no} | T.C.: {selectedStudent.tc_kimlik}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="p-1 rounded text-white/80 hover:text-white"
                >
                  <Icons.X />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-[#333333]">
                {drawerLoading ? (
                  <div className="py-24 text-center text-slate-500">Form bilgileri yükleniyor...</div>
                ) : (
                  <>
                    {/* 1. ÖBS Bilgileri */}
                    <div className="border border-slate-200 rounded p-4 bg-slate-50">
                      <div className="flex items-center justify-between mb-3 border-b border-slate-200 pb-2">
                        <span className="font-bold text-[#003366] uppercase">1. ÖBS / Akademik Kayıt (Salt Okunur)</span>
                        <span className="text-[10px] bg-blue-100 text-[#003366] px-2 py-0.5 rounded font-semibold">ÖBS Entegrasyonu</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div><span className="text-slate-500 block">Bölüm:</span><strong className="text-slate-800">{selectedStudent.akademik_bolum?.ad || 'Bilgisayar Mühendisliği'}</strong></div>
                        <div><span className="text-slate-500 block">Öğretim Türü:</span><strong className="text-slate-800">{selectedStudent.ogretim_turu || 'N.Ö.'}</strong></div>
                        <div><span className="text-slate-500 block">Sınıf:</span><strong className="text-slate-800">{selectedStudent.sinif}. Sınıf</strong></div>
                        <div><span className="text-slate-500 block">Doğum Yeri/Tarihi:</span><strong className="text-slate-800">{selectedStudent.dogum_yeri_tarihi || '-'}</strong></div>
                        <div><span className="text-slate-500 block">Uyruğu:</span><strong className="text-slate-800">{selectedStudent.uyruk || 'T.C.'}</strong></div>
                        <div><span className="text-slate-500 block">Önceki Mezun Okul:</span><strong className="text-slate-800">{selectedStudent.onceki_mezun_okul || '-'}</strong></div>
                      </div>
                    </div>

                    {/* 2. Kişisel & İletişim */}
                    <div className="border border-slate-200 rounded p-4 bg-white">
                      <div className="font-bold text-[#003366] uppercase mb-3 border-b border-slate-200 pb-2">
                        2. İletişim & İkametgah Bilgileri
                      </div>
                      <div className="grid grid-cols-2 gap-3 mb-2">
                        <div><span className="text-slate-500 block">Kan Grubu:</span><strong className="text-rose-700">{selectedStudent.kan_grubu || '-'}</strong></div>
                        <div><span className="text-slate-500 block">Cep Tel No:</span><strong>{selectedStudent.cep_tel_no || selectedStudent.telefon}</strong></div>
                        <div><span className="text-slate-500 block">E-Posta:</span><strong>{selectedStudent.eposta}</strong></div>
                        <div><span className="text-slate-500 block">İkamet Türü:</span><strong>{selectedStudent.ikamet_turu}</strong></div>
                      </div>
                      <div className="space-y-1 mt-2">
                        <div><span className="text-slate-500 block">Öğrenci Adresi:</span><span className="bg-slate-50 p-2 rounded block">{selectedStudent.adres}</span></div>
                        <div><span className="text-slate-500 block">Ailenin Oturduğu Ev Adresi & Tel:</span><span className="bg-slate-50 p-2 rounded block">{selectedStudent.aile_adres_telefon}</span></div>
                      </div>
                    </div>

                    {/* 3. Özel Durumlar */}
                    <div className="border border-slate-200 rounded p-4 bg-white">
                      <div className="font-bold text-[#003366] uppercase mb-3 border-b border-slate-200 pb-2">
                        3. Özel & Sağlık Durumları
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><span className="text-slate-500 block">Engel Durumu:</span><strong>{selectedStudent.engel_durumu} {selectedStudent.engel_orani ? `(%${selectedStudent.engel_orani})` : ''}</strong> {selectedStudent.engel_aciklama && `— ${selectedStudent.engel_aciklama}`}</div>
                        <div><span className="text-slate-500 block">Kronik Hastalık:</span><strong>{selectedStudent.kronik_hastalik_durumu}</strong> {selectedStudent.kronik_hastalik_aciklama && `— ${selectedStudent.kronik_hastalik_aciklama}`}</div>
                        <div><span className="text-slate-500 block">Şehit/Gazi Çocuğu:</span><strong>{selectedStudent.sehit_gazi_cocugu}</strong></div>
                        <div><span className="text-slate-500 block">Yetiştirme Yurdu:</span><strong>{selectedStudent.yetistirme_yurdu}</strong></div>
                      </div>
                    </div>

                    {/* 4. Anne & Baba Bilgileri */}
                    <div className="border border-slate-200 rounded p-4 bg-white">
                      <div className="font-bold text-[#003366] uppercase mb-3 border-b border-slate-200 pb-2">
                        4. Anne ve Baba Bilgileri
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-slate-50 p-3 rounded">
                          <span className="font-bold text-[#003366] block mb-2">ANNE</span>
                          <p><strong>Ad Soyad:</strong> {selectedStudent.anne_ad_soyad}</p>
                          <p><strong>Tel:</strong> {selectedStudent.anne_tel}</p>
                          <p><strong>Meslek:</strong> {selectedStudent.anne_meslek}</p>
                          <p><strong>Sosyal Güvence:</strong> {selectedStudent.anne_sosyal_guvence}</p>
                          <p><strong>İşyeri:</strong> {selectedStudent.anne_isyeri}</p>
                          <p><strong>Aylık Gelir:</strong> {selectedStudent.anne_aylik_gelir} TL</p>
                          <p><strong>Öğrenim:</strong> {selectedStudent.anne_ogrenim_durumu}</p>
                          <p><strong>Hayatta:</strong> {selectedStudent.anne_hayatta} {selectedStudent.anne_vefat_yili ? `(${selectedStudent.anne_vefat_yili})` : ''}</p>
                        </div>

                        <div className="bg-slate-50 p-3 rounded">
                          <span className="font-bold text-[#003366] block mb-2">BABA</span>
                          <p><strong>Ad Soyad:</strong> {selectedStudent.baba_ad_soyad}</p>
                          <p><strong>Tel:</strong> {selectedStudent.baba_tel}</p>
                          <p><strong>Meslek:</strong> {selectedStudent.baba_meslek}</p>
                          <p><strong>Sosyal Güvence:</strong> {selectedStudent.baba_sosyal_guvence}</p>
                          <p><strong>İşyeri:</strong> {selectedStudent.baba_isyeri}</p>
                          <p><strong>Aylık Gelir:</strong> {selectedStudent.baba_aylik_gelir} TL</p>
                          <p><strong>Öğrenim:</strong> {selectedStudent.baba_ogrenim_durumu}</p>
                          <p><strong>Hayatta:</strong> {selectedStudent.baba_hayatta} {selectedStudent.baba_vefat_yili ? `(${selectedStudent.baba_vefat_yili})` : ''}</p>
                        </div>
                      </div>
                    </div>

                    {/* 5. Sosyo-Ekonomik Durum, Mülkler & Kardeşler */}
                    <div className="border border-slate-200 rounded p-4 bg-white">
                      <div className="font-bold text-[#003366] uppercase mb-3 border-b border-slate-200 pb-2">
                        5. Aile Sosyo-Ekonomik Durumu & Kardeşler
                      </div>
                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <div><span className="text-slate-500 block">Anne-Baba Birlikteliği:</span><strong>{selectedStudent.anne_baba_birlikte_mi}</strong></div>
                        <div><span className="text-slate-500 block">Ailede Engelli Birey:</span><strong>{selectedStudent.ailede_engelli_birey}</strong> {selectedStudent.ailede_engelli_aciklama && `(${selectedStudent.ailede_engelli_aciklama})`}</div>
                        <div><span className="text-slate-500 block">Ailenin Ortalama Aylık Geliri:</span><strong>{selectedStudent.aile_aylik_gelir} TL</strong></div>
                        <div><span className="text-slate-500 block">Ailenin Oturduğu Ev:</span><strong>{selectedStudent.aile_oturdugu_ev}</strong></div>
                        <div className="col-span-2"><span className="text-slate-500 block">Ailenin Sahip Olduğu Mülkler:</span><strong>{selectedStudent.aile_mulkleri || 'Belirtilmedi'}</strong></div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded">
                        <span className="font-bold text-slate-700 block mb-1">Okuyan Kardeş Sayıları</span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div>Okul Öncesi/İlk/Orta: <strong>{selectedStudent.kardes_okul_oncesi_ilkogretim}</strong></div>
                          <div>Lise/Açık: <strong>{selectedStudent.kardes_lise}</strong></div>
                          <div>Üniversite (Kent İçi): <strong>{selectedStudent.kardes_uni_kent_ici}</strong></div>
                          <div>Üniversite (Kent Dışı): <strong>{selectedStudent.kardes_uni_kent_disi}</strong></div>
                        </div>
                        <div className="mt-2 text-right font-bold text-[#003366]">Toplam Kardeş Sayısı: {selectedStudent.toplam_kardes_sayisi}</div>
                      </div>
                    </div>

                    {/* 6. Burs, Kredi & Çalışma */}
                    <div className="border border-slate-200 rounded p-4 bg-white">
                      <div className="font-bold text-[#003366] uppercase mb-3 border-b border-slate-200 pb-2">
                        6. Burs, Kredi ve Çalışma Durumu
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div><span className="text-slate-500 block">Burs:</span><strong>{selectedStudent.burs_aliyor_mu}</strong> {selectedStudent.burs_aliyor_mu === 'EVET' && `(${selectedStudent.burs_miktari} TL)`}</div>
                        <div><span className="text-slate-500 block">Öğrenim Kredisi:</span><strong>{selectedStudent.ogrenim_kredisi_aliyor_mu}</strong> {selectedStudent.ogrenim_kredisi_aliyor_mu === 'EVET' && `(${selectedStudent.ogrenim_kredisi_miktari} TL)`}</div>
                        <div><span className="text-slate-500 block">Çalışıyor mu:</span><strong>{selectedStudent.calisiyor_musunuz}</strong> {selectedStudent.calisiyor_musunuz === 'EVET' && `(${selectedStudent.calisma_gelir_miktari} TL)`}</div>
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
// 3. ÖĞRENCİ PORTALI (TF-ÖİŞL-13 BİLGİ FORMU DOLDURMA & GÜNCELLEME)
// ==============================================================================
function StudentPortal() {
  const { token } = useAuth();
  const [formData, setFormData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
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
        setFormData(data.data);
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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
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

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-sm font-medium text-[#666666]">Öğrenci Bilgi Formu yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Üniversite Form Başlığı */}
      <div className="bg-white border border-slate-200 rounded p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 border-t-4 border-t-[#003366]">
        <div>
          <div className="text-xs uppercase text-slate-500 font-semibold tracking-wider">
            T.C. SELÇUK ÜNİVERSİTESİ REKTÖRLÜĞÜ
          </div>
          <h1 className="text-xl font-bold text-[#003366] mt-0.5">
            ÖĞRENCİ BİLGİ VE DANIŞMANLIK FORMU
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            ÖBS'den gelen kimlik ve bölüm bilgileriniz kilitlidir; kişisel ve ailevi bilgilerinizi eksiksiz güncelleyebilirsiniz.
          </p>
        </div>
        <div className="text-right text-xs bg-slate-50 p-3 rounded border border-slate-200 space-y-0.5">
          <div>Öğrenci: <strong className="text-[#003366]">{formData?.ad_soyad}</strong></div>
          <div>Fakülte: <strong className="text-slate-700">{formData?.akademik_bolum?.fakulte || 'Selçuk Üniversitesi'}</strong></div>
          <div>Bölüm: <strong className="text-slate-700">{formData?.akademik_bolum?.ad || 'Öğrenci Bilgi Sistemi'}</strong></div>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded text-xs flex items-center space-x-2">
          <Icons.CheckCircle />
          <span className="font-semibold">Öğrenci Bilgi Formunuz başarıyla kaydedildi ve danışman sistemine işlendi.</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-300 text-red-700 rounded text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSaveForm} className="space-y-6">
        {/* ==================================================================== */}
        {/* 1. ÖBS BİLGİLERİ (SALT OKUNUR - DEĞİŞTİRİLEMEZ) */}
        {/* ==================================================================== */}
        <section className="bg-white rounded border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-2">
            <h2 className="text-sm font-bold text-[#003366] flex items-center space-x-2">
              <Icons.ShieldCheck />
              <span>1. ÖBS Kayıt Bilgileri (Değiştirilemez / Salt Okunur)</span>
            </h2>
            <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded font-medium">
              Rektörlük / ÖBS Kontrollü
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-slate-500 block">Adı Soyadı</span>
              <input
                type="text"
                value={formData?.ad_soyad || ''}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed font-medium"
              />
            </div>

            <div>
              <span className="text-slate-500 block">T.C. Kimlik No</span>
              <input
                type="text"
                value={formData?.tc_kimlik || ''}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed font-mono"
              />
            </div>

            <div>
              <span className="text-slate-500 block">Öğrenci No</span>
              <input
                type="text"
                value={formData?.ogrenci_no || ''}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed font-mono font-bold"
              />
            </div>

            <div>
              <span className="text-slate-500 block">Bölümü</span>
              <input
                type="text"
                value={formData?.akademik_bolum?.ad || 'Bilgisayar Mühendisliği'}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed"
              />
            </div>

            <div>
              <span className="text-slate-500 block">Öğretim Türü</span>
              <input
                type="text"
                value={formData?.ogretim_turu || 'N.Ö.'}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed font-semibold"
              />
            </div>

            <div>
              <span className="text-slate-500 block">Doğum Yeri / Tarihi</span>
              <input
                type="text"
                value={formData?.dogum_yeri_tarihi || 'Konya / 2002'}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed"
              />
            </div>

            <div>
              <span className="text-slate-500 block">Uyruğu</span>
              <input
                type="text"
                value={formData?.uyruk || 'T.C.'}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed"
              />
            </div>

            <div>
              <span className="text-slate-500 block">Önceki Mezun Olduğu Okul</span>
              <input
                type="text"
                value={formData?.onceki_mezun_okul || 'Konya Lisesi'}
                readOnly
                className="w-full mt-1 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded text-slate-700 cursor-not-allowed"
              />
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 2. KİŞİSEL & İLETİŞİM BİLGİLERİ (GÜNCELLENEBİLİR) */}
        {/* ==================================================================== */}
        <section className="bg-white rounded border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#003366] border-b border-slate-100 pb-2">
            2. Kişisel & İkametgah Bilgileri (Güncellenebilir)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Kan Grubu</label>
              <select
                name="kan_grubu"
                value={formData?.kan_grubu || 'A Rh+'}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded font-bold text-rose-700 focus:ring-2 focus:ring-[#003366]"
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
              <label className="block text-slate-600 mb-1">Cep Telefonu</label>
              <input
                type="text"
                name="cep_tel_no"
                value={formData?.cep_tel_no || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
                required
              />
            </div>

            <div>
              <label className="block text-slate-600 mb-1">E-Posta Adresi</label>
              <input
                type="email"
                name="eposta"
                value={formData?.eposta || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">İkametgah Türü</label>
              <select
                name="ikamet_turu"
                value={formData?.ikamet_turu || 'KYK Yurdu'}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
              >
                <option value="Ev">Ev</option>
                <option value="KYK Yurdu">KYK Yurdu</option>
                <option value="Özel Yurt">Özel Yurt</option>
                <option value="Diğer">Diğer</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-600 mb-1">Öğrencinin İkametgah Adresi</label>
              <input
                type="text"
                name="adres"
                value={formData?.adres || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block text-slate-600 mb-1">
              Ailenizin Halen Oturmakta Olduğu Ev Adresi ve Telefon Numarası
            </label>
            <input
              type="text"
              name="aile_adres_telefon"
              value={formData?.aile_adres_telefon || ''}
              onChange={handleChange}
              placeholder="Adres ve sabit/cep telefon numarası"
              className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
            />
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 3. ÖZEL & SAĞLIK DURUMLARI (GÜNCELLENEBİLİR) */}
        {/* ==================================================================== */}
        <section className="bg-white rounded border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#003366] border-b border-slate-100 pb-2">
            3. Özel & Sağlık Durumları (Güncellenebilir)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
              <label className="block font-semibold text-slate-700">Engel Durumu</label>
              <div className="flex items-center space-x-4">
                <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="engel_durumu"
                    value="YOK"
                    checked={formData?.engel_durumu === 'YOK'}
                    onChange={handleChange}
                  />
                  <span>Yok</span>
                </label>
                <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="engel_durumu"
                    value="VAR"
                    checked={formData?.engel_durumu === 'VAR'}
                    onChange={handleChange}
                  />
                  <span>Var</span>
                </label>
              </div>
              {formData?.engel_durumu === 'VAR' && (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <input
                    type="text"
                    name="engel_orani"
                    value={formData?.engel_orani || ''}
                    onChange={handleChange}
                    placeholder="Oran (% örn: 40)"
                    className="px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="text"
                    name="engel_aciklama"
                    value={formData?.engel_aciklama || ''}
                    onChange={handleChange}
                    placeholder="Engelli olunan durum"
                    className="px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
              )}
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
              <label className="block font-semibold text-slate-700">Kronik Hastalık Durumu</label>
              <div className="flex items-center space-x-4">
                <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="kronik_hastalik_durumu"
                    value="YOK"
                    checked={formData?.kronik_hastalik_durumu === 'YOK'}
                    onChange={handleChange}
                  />
                  <span>Yok</span>
                </label>
                <label className="inline-flex items-center space-x-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="kronik_hastalik_durumu"
                    value="VAR"
                    checked={formData?.kronik_hastalik_durumu === 'VAR'}
                    onChange={handleChange}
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
                  placeholder="Hastalık türü (Astım, Diyabet vb.)"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded mt-2"
                />
              )}
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-1">
              <label className="block font-semibold text-slate-700">Şehit veya Gazi Çocuğu musunuz?</label>
              <div className="flex items-center space-x-4 pt-1">
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="sehit_gazi_cocugu"
                    value="EVET"
                    checked={formData?.sehit_gazi_cocugu === 'EVET'}
                    onChange={handleChange}
                  />
                  <span>Evet</span>
                </label>
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="sehit_gazi_cocugu"
                    value="HAYIR"
                    checked={formData?.sehit_gazi_cocugu === 'HAYIR'}
                    onChange={handleChange}
                  />
                  <span>Hayır</span>
                </label>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-1">
              <label className="block font-semibold text-slate-700">Yetiştirme Yurdunda Kaldınız mı?</label>
              <div className="flex items-center space-x-4 pt-1">
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="yetistirme_yurdu"
                    value="EVET"
                    checked={formData?.yetistirme_yurdu === 'EVET'}
                    onChange={handleChange}
                  />
                  <span>Evet</span>
                </label>
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="yetistirme_yurdu"
                    value="HAYIR"
                    checked={formData?.yetistirme_yurdu === 'HAYIR'}
                    onChange={handleChange}
                  />
                  <span>Hayır</span>
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 4. ANNE & BABA BİLGİLERİ (GÜNCELLENEBİLİR) */}
        {/* ==================================================================== */}
        <section className="bg-white rounded border border-slate-200 p-5 shadow-sm space-y-5">
          <h2 className="text-sm font-bold text-[#003366] border-b border-slate-100 pb-2">
            4. Anne ve Baba Bilgileri (Güncellenebilir)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {/* Anne Formu */}
            <div className="bg-[#F8F9FA] p-4 rounded border border-slate-200 space-y-3">
              <h3 className="font-bold text-[#003366] text-xs uppercase border-b pb-1">ANNE BİLGİLERİ</h3>
              <div>
                <label className="block text-slate-600 mb-0.5">Adı Soyadı</label>
                <input
                  type="text"
                  name="anne_ad_soyad"
                  value={formData?.anne_ad_soyad || ''}
                  onChange={handleChange}
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-0.5">Cep Tel No</label>
                  <input
                    type="text"
                    name="anne_tel"
                    value={formData?.anne_tel || ''}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-0.5">Mesleği</label>
                  <input
                    type="text"
                    name="anne_meslek"
                    value={formData?.anne_meslek || ''}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-0.5">Sosyal Güvence</label>
                  <select
                    name="anne_sosyal_guvence"
                    value={formData?.anne_sosyal_guvence || 'VAR'}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  >
                    <option value="VAR">Var</option>
                    <option value="YOK">Yok</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-0.5">Aylık Geliri (TL)</label>
                  <input
                    type="number"
                    name="anne_aylik_gelir"
                    value={formData?.anne_aylik_gelir || 0}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-0.5">İş Yerinin Adı</label>
                <input
                  type="text"
                  name="anne_isyeri"
                  value={formData?.anne_isyeri || ''}
                  onChange={handleChange}
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-0.5">Öğrenim Durumu</label>
                  <input
                    type="text"
                    name="anne_ogrenim_durumu"
                    value={formData?.anne_ogrenim_durumu || ''}
                    onChange={handleChange}
                    placeholder="İlkokul, Lise vb."
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-0.5">Hayatta Olma Durumu</label>
                  <select
                    name="anne_hayatta"
                    value={formData?.anne_hayatta || 'SAĞ'}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-semibold"
                  >
                    <option value="SAĞ">Sağ</option>
                    <option value="VEFAT">Vefat Etti</option>
                  </select>
                </div>
              </div>
              {formData?.anne_hayatta === 'VEFAT' && (
                <div>
                  <label className="block text-slate-600 mb-0.5">Vefat Yılı</label>
                  <input
                    type="text"
                    name="anne_vefat_yili"
                    value={formData?.anne_vefat_yili || ''}
                    onChange={handleChange}
                    placeholder="Örn: 2018"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
              )}
            </div>

            {/* Baba Formu */}
            <div className="bg-[#F8F9FA] p-4 rounded border border-slate-200 space-y-3">
              <h3 className="font-bold text-[#003366] text-xs uppercase border-b pb-1">BABA BİLGİLERİ</h3>
              <div>
                <label className="block text-slate-600 mb-0.5">Adı Soyadı</label>
                <input
                  type="text"
                  name="baba_ad_soyad"
                  value={formData?.baba_ad_soyad || ''}
                  onChange={handleChange}
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-0.5">Cep Tel No</label>
                  <input
                    type="text"
                    name="baba_tel"
                    value={formData?.baba_tel || ''}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-0.5">Mesleği</label>
                  <input
                    type="text"
                    name="baba_meslek"
                    value={formData?.baba_meslek || ''}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-0.5">Sosyal Güvence</label>
                  <select
                    name="baba_sosyal_guvence"
                    value={formData?.baba_sosyal_guvence || 'VAR'}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  >
                    <option value="VAR">Var</option>
                    <option value="YOK">Yok</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-0.5">Aylık Geliri (TL)</label>
                  <input
                    type="number"
                    name="baba_aylik_gelir"
                    value={formData?.baba_aylik_gelir || 0}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-0.5">İş Yerinin Adı</label>
                <input
                  type="text"
                  name="baba_isyeri"
                  value={formData?.baba_isyeri || ''}
                  onChange={handleChange}
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-0.5">Öğrenim Durumu</label>
                  <input
                    type="text"
                    name="baba_ogrenim_durumu"
                    value={formData?.baba_ogrenim_durumu || ''}
                    onChange={handleChange}
                    placeholder="İlkokul, Lisans vb."
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-0.5">Hayatta Olma Durumu</label>
                  <select
                    name="baba_hayatta"
                    value={formData?.baba_hayatta || 'SAĞ'}
                    onChange={handleChange}
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded font-semibold"
                  >
                    <option value="SAĞ">Sağ</option>
                    <option value="VEFAT">Vefat Etti</option>
                  </select>
                </div>
              </div>
              {formData?.baba_hayatta === 'VEFAT' && (
                <div>
                  <label className="block text-slate-600 mb-0.5">Vefat Yılı</label>
                  <input
                    type="text"
                    name="baba_vefat_yili"
                    value={formData?.baba_vefat_yili || ''}
                    onChange={handleChange}
                    placeholder="Örn: 2015"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 5. AİLE SOSYO-EKONOMİK DURUMU & KARDEŞLER */}
        {/* ==================================================================== */}
        <section className="bg-white rounded border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#003366] border-b border-slate-100 pb-2">
            5. Aile Sosyo-Ekonomik Durumu & Kardeşler (Güncellenebilir)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Anne-Baba Birlikte mi Yaşıyor?</label>
              <select
                name="anne_baba_birlikte_mi"
                value={formData?.anne_baba_birlikte_mi || 'BİRLİKTE'}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
              >
                <option value="BİRLİKTE">Birlikte</option>
                <option value="BOŞANMIŞ">Boşanmış</option>
                <option value="AYRI">Ayrı</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">Ailede Engelli Birey Var mı?</label>
              <select
                name="ailede_engelli_birey"
                value={formData?.ailede_engelli_birey || 'YOK'}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
              >
                <option value="YOK">Yok</option>
                <option value="ANNE">Anne</option>
                <option value="BABA">Baba</option>
                <option value="KARDEŞ">Kardeş</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">Ailenin Ortalama Aylık Geliri (TL)</label>
              <input
                type="number"
                name="aile_aylik_gelir"
                value={formData?.aile_aylik_gelir || 0}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Ailenizin Oturduğu Ev</label>
              <select
                name="aile_oturdugu_ev"
                value={formData?.aile_oturdugu_ev || 'KENDİ EVİ'}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
              >
                <option value="KENDİ EVİ">Kendi Evi</option>
                <option value="LOJMAN">Lojman, Kira Ödemeden Oturulan Yakının Evi</option>
                <option value="KREDİ ÖDEMELİ KENDİ EVİ">Kredi Ödemeli Kendi Evi</option>
                <option value="KİRA">Kira</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-600 mb-1">
                Ailenizin Sahip Olduğu Mülkler (Yazlık, Dükkân, Araba vb.)
              </label>
              <input
                type="text"
                name="aile_mulkleri"
                value={formData?.aile_mulkleri || ''}
                onChange={handleChange}
                placeholder="Örn: Araba, Yazlık Ev, Dükkân"
                className="w-full px-3 py-2 bg-[#F8F9FA] border border-slate-300 rounded focus:ring-2 focus:ring-[#003366]"
              />
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded text-xs space-y-3">
            <span className="font-bold text-[#003366] block">Okuyan Kardeş Sayıları</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Okul Öncesi, İlk & Orta</label>
                <input
                  type="number"
                  name="kardes_okul_oncesi_ilkogretim"
                  value={formData?.kardes_okul_oncesi_ilkogretim || 0}
                  onChange={handleChange}
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Lise ve Açık Öğretim</label>
                <input
                  type="number"
                  name="kardes_lise"
                  value={formData?.kardes_lise || 0}
                  onChange={handleChange}
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Üniversite (Kent İçi)</label>
                <input
                  type="number"
                  name="kardes_uni_kent_ici"
                  value={formData?.kardes_uni_kent_ici || 0}
                  onChange={handleChange}
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Üniversite (Kent Dışı)</label>
                <input
                  type="number"
                  name="kardes_uni_kent_disi"
                  value={formData?.kardes_uni_kent_disi || 0}
                  onChange={handleChange}
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <div className="w-48 text-right">
                <label className="text-slate-600 font-semibold mr-2">Toplam Kardeş Sayısı:</label>
                <input
                  type="number"
                  name="toplam_kardes_sayisi"
                  value={formData?.toplam_kardes_sayisi || 0}
                  onChange={handleChange}
                  className="w-16 px-2 py-1 bg-white border border-slate-300 rounded text-center font-bold"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* 6. BURS, KREDİ & ÇALIŞMA DURUMU */}
        {/* ==================================================================== */}
        <section className="bg-white rounded border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#003366] border-b border-slate-100 pb-2">
            6. Burs, Kredi ve Çalışma Durumu (Güncellenebilir)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
              <label className="block font-semibold text-slate-700">Burs Alıyor musunuz?</label>
              <div className="flex items-center space-x-3">
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="burs_aliyor_mu"
                    value="EVET"
                    checked={formData?.burs_aliyor_mu === 'EVET'}
                    onChange={handleChange}
                  />
                  <span>Evet</span>
                </label>
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="burs_aliyor_mu"
                    value="HAYIR"
                    checked={formData?.burs_aliyor_mu === 'HAYIR'}
                    onChange={handleChange}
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
                  placeholder="Miktar (TL)"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded mt-1"
                />
              )}
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
              <label className="block font-semibold text-slate-700">Öğrenim Kredisi Alıyor musunuz?</label>
              <div className="flex items-center space-x-3">
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="ogrenim_kredisi_aliyor_mu"
                    value="EVET"
                    checked={formData?.ogrenim_kredisi_aliyor_mu === 'EVET'}
                    onChange={handleChange}
                  />
                  <span>Evet</span>
                </label>
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="ogrenim_kredisi_aliyor_mu"
                    value="HAYIR"
                    checked={formData?.ogrenim_kredisi_aliyor_mu === 'HAYIR'}
                    onChange={handleChange}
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
                  placeholder="Miktar (TL)"
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded mt-1"
                />
              )}
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2">
              <label className="block font-semibold text-slate-700">Çalışıyor musunuz?</label>
              <div className="flex items-center space-x-3">
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="calisiyor_musunuz"
                    value="EVET"
                    checked={formData?.calisiyor_musunuz === 'EVET'}
                    onChange={handleChange}
                  />
                  <span>Evet</span>
                </label>
                <label className="inline-flex items-center space-x-1 cursor-pointer">
                  <input
                    type="radio"
                    name="calisiyor_musunuz"
                    value="HAYIR"
                    checked={formData?.calisiyor_musunuz === 'HAYIR'}
                    onChange={handleChange}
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
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded mt-1"
                />
              )}
            </div>
          </div>
        </section>

        {/* Beyan ve Kaydet Butonu */}
        <div className="bg-[#003366] text-white p-5 rounded flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <p className="text-xs text-blue-100 max-w-xl">
            "Yukarıda yer alan bilgilerin tarafımdan doğru ve eksiksiz olarak doldurulduğunu beyan ederim."
          </p>
          <button
            type="submit"
            disabled={saveLoading}
            className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded transition-colors shadow disabled:opacity-50"
          >
            {saveLoading ? 'Kaydediliyor...' : 'Öğrenci Bilgi Formunu Kaydet'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ==============================================================================
// 4. KÖK UYGULAMA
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
                      Danışmanlık Otomasyonu
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-200">
                    Öğrenci ve Akademik Danışman Bilgi Sistemi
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

        <main className="flex-1">
          {!user ? (
            <LoginPage />
          ) : user.rol === 'DANISMAN' ? (
            <AdvisorDashboard />
          ) : (
            <StudentPortal />
          )}
        </main>

        <footer className="bg-white border-t border-slate-200 py-6 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#666666] gap-3">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-[#003366]">Selçuk Üniversitesi</span>
              <span>—</span>
              <span>Öğrenci İşleri Daire Başkanlığı & Bilgi İşlem Daire Başkanlığı</span>
            </div>
            <div>
              &copy; {new Date().getFullYear()} Selçuk Üniversitesi Öğrenci Danışmanlık Otomasyonu. Tüm Hakları Saklıdır.
            </div>
          </div>
        </footer>
      </div>
    </AuthContext.Provider>
  );
}
