import React, { useState, useEffect, useRef, useMemo } from 'react';
import SelectField from '../SelectField.jsx';
import { StudentAdvisorInfoPanel, StudentDocumentsPanel } from '../StudentAdvisorHub.jsx';
import { useToast } from '../ToastContext.jsx';
import { formatDateTime24 } from '../Time24Inputs.jsx';
import CountryCityFields from '../CountryCityFields.jsx';
import { STANDARD_SCHOLARSHIP_INSTITUTIONS } from '../scholarshipScoring.js';
import {
  formatCurrencyDisplay,
  formatCurrencyInput,
  parseCurrencyAmount
} from '../currencyFormat.js';
import {
  ChevronLeft,
  ChevronRight,
  FileUp,
  Menu,
  X
} from 'lucide-react';
import { API_BASE_URL } from '../config.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Icons } from './Icons.jsx';
import StudentPrintDocument, { ReadOnlyField } from './StudentPrintDocument.jsx';
import {
  FAMILY_PROPERTY_OPTIONS,
  PHONE_FORM_FIELDS,
  NUMERIC_AMOUNT_FIELDS,
  SIBLING_COUNT_FIELDS,
  YEAR_FORM_FIELDS,
  parseSelectedProperties,
  formatTurkishPhone,
  numericInputValue,
  blockInvalidNumberKeys,
  calculateTotalSiblings,
  validateStudentForm,
  handleStudentFormPrint,
  getAcademicUnitLabel
} from '../utils/studentFormHelpers.js';
export default function StudentPortal({ onAcademicUnitChange }) {
  const { token } = useAuth();
  const toast = useToast();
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
  const [unreadCounts, setUnreadCounts] = useState({ normal: 0, document: 0 });
  const contentScrollRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/students/me/document-announcements`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data.success || !Array.isArray(data.data)) return;
        let normal = 0;
        let document = 0;
        for (const item of data.data) {
          if (item.okundu_mu) continue;
          if (Number(item.duyuru_turu_id) === 1) normal += 1;
          else document += 1;
        }
        setUnreadCounts({ normal, document });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAnnouncementRead = (typeId) => {
    setUnreadCounts((prev) => (
      Number(typeId) === 1
        ? { ...prev, normal: Math.max(0, prev.normal - 1) }
        : { ...prev, document: Math.max(0, prev.document - 1) }
    ));
  };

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
    handleStudentFormPrint(formData);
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
        toast.showSuccess('Bilgi formunuz başarıyla kaydedildi ve danışman sistemine aktarıldı.');
        setTimeout(() => setSaveSuccess(false), 5000);
      } else {
        throw new Error(data.error || 'Form kaydedilemedi.');
      }
    } catch (err) {
      setKvkkModalOpen(false);
      setError(err.message);
      toast.showError(err.message);
    } finally {
      setSaveLoading(false);
    }
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (!declarationAccepted) {
      const msg = 'Lütfen formun altındaki beyan metnini onaylayınız.';
      setError(msg);
      toast.showError(msg);
      return;
    }

    const validationError = validateStudentForm(formData);
    if (validationError) {
      setSaveSuccess(false);
      setError(validationError);
      toast.showError(validationError);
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
    contentScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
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
    <div className="student-portal-container flex h-full min-h-0 w-full min-w-0 flex-1 items-stretch overflow-hidden">
      <StudentPrintDocument formData={formData} />
      {isMobileSidebarOpen && (
        <button
          type="button"
          aria-label="Menüyü kapat"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 top-[76px] z-20 bg-[#0a1628]/45 lg:hidden"
        />
      )}
      <aside
        id="student-portal-sidebar"
        className={`fixed left-0 top-[76px] z-30 flex h-[calc(100dvh-76px)] w-[min(84vw,280px)] flex-col overflow-y-auto border-r border-slate-200 bg-white p-3 shadow-lg transition-[transform,width] duration-200 ease-out lg:static lg:h-full lg:shrink-0 lg:shadow-none ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isSidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[240px]'}`}
      >
        <div className="flex h-full flex-col">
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
              { id: 'advisor', label: 'Danışman', Icon: Icons.Users, unread: unreadCounts.normal },
              { id: 'documents', label: 'Belgeler', Icon: FileUp, unread: unreadCounts.document },
              { id: 'form', label: 'Öğrenci Bilgi Formu', Icon: Icons.FileText, unread: 0 }
            ].map(({ id, label, Icon, unread }) => {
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
                  <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isActive ? 'bg-white text-[#003366]' : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-[#003366]'
                  }`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {unread > 0 && isSidebarCollapsed && (
                      <span
                        className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#F2C94C] ring-2 ring-white"
                        aria-label={`${unread} okunmamış duyuru`}
                      />
                    )}
                  </span>
                  <span className={`min-w-0 flex-1 truncate ${isSidebarCollapsed ? 'lg:hidden' : ''}`}>{label}</span>
                  {unread > 0 && (
                    <span
                      className={`inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#F2C94C] px-1.5 py-0.5 text-[10px] font-bold text-[#003366] ${
                        isSidebarCollapsed ? 'lg:hidden' : ''
                      }`}
                      title={`${unread} okunmamış duyuru`}
                    >
                      {unread}
                    </span>
                  )}
                  {id === 'form' && (
                    <span className={`rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-[#003366] ${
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

      <div ref={contentScrollRef} className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8">
        <div className="flex min-h-0 flex-1 flex-col gap-4 sm:gap-5">
      <div className="flex min-h-0 flex-1 flex-col gap-4 sm:gap-5">
        <section className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:px-5">
          <div>
            <h1 className="text-base font-bold text-[#003366] sm:text-lg">
              {portalView === 'advisor'
                ? 'Danışman'
                : portalView === 'documents'
                  ? 'Belgeler'
                  : 'Öğrenci Bilgi Formu'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {portalView === 'advisor'
                ? 'Akademik danışman bilgilerinizi ve görüşme saatlerini görüntüleyin.'
                : portalView === 'documents'
                  ? 'Danışmanınızın açtığı belge yükleme duyurularını takip edip belgenizi yükleyin.'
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
          <StudentAdvisorInfoPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            studentData={formData}
            officeHours={advisorOfficeHours}
            officeHoursLoading={officeHoursLoading}
            onAnnouncementRead={() => handleAnnouncementRead(1)}
          />
        ) : portalView === 'documents' ? (
          <StudentDocumentsPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            onAnnouncementRead={() => handleAnnouncementRead(2)}
          />
        ) : (
        <>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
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
              <span className="font-semibold tabular-nums text-[#003366]">%{completionPercentage}</span>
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

          {/* Beyan ve Kaydet Butonu */}
          <div className="border border-[#F2C94C]/60 bg-[#003366] text-white p-4 sm:p-6 rounded-xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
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
                      {formData?.kvkk_onay_tarihi ? ` (${formatDateTime24(formData.kvkk_onay_tarihi)})` : ''}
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
          className="advisor-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0a1628]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kvkk-modal-title"
          onClick={() => {
            if (!saveLoading) setKvkkModalOpen(false);
          }}
        >
          <div
            className="advisor-modal-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_60px_rgba(10,22,40,0.18)]"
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
                      {formData?.kvkk_onay_tarihi ? `: ${formatDateTime24(formData.kvkk_onay_tarihi)}` : ''}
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
