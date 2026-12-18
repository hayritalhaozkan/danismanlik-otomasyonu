import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  FileText,
  Mail,
  Megaphone,
  Plus,
  Download,
  Archive,
  Calendar,
  Check,
  Pencil,
  Search,
  Trash2,
  Upload,
  CheckCircle2,
  Clock,
  X
} from 'lucide-react';
import { OFFICE_HOUR_DAY_LABELS } from './officeHoursExport.js';
import { createStudentToAdvisorZimbraUrl, createZimbraComposeUrl } from './zimbraCompose.js';
import { DateTime24Input, formatDateTime24 } from './Time24Inputs.jsx';
import { useToast } from './ToastContext.jsx';
import { useConfirm } from './ConfirmContext.jsx';
import { getPersonInitials } from './utils/personInitials.js';

export const ANNOUNCEMENT_TYPE_IDS = {
  NORMAL: 1,
  DOCUMENT: 2
};

export const DOCUMENT_TYPE_OPTIONS = [
  { value: 'TRANSKRIPT', label: 'Transkript / Not Belgesi' },
  { value: 'SAGLIK_ENGEL', label: 'Sağlık / Engel Raporu' },
  { value: 'BURS_GELIR', label: 'Burs / Gelir Belgesi' },
  { value: 'DILEKCE', label: 'Dilekçe / Başvuru' },
  { value: 'DIGER', label: 'Diğer' }
];

export const FILE_TYPE_GROUP_OPTIONS = [
  {
    key: 'PDF',
    label: 'PDF',
    shortLabel: 'PDF',
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf']
  },
  {
    key: 'WORD',
    label: 'Word',
    shortLabel: 'Word',
    extensions: ['.doc', '.docx'],
    mimeTypes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  },
  {
    key: 'EXCEL',
    label: 'Excel',
    shortLabel: 'Excel',
    extensions: ['.xls', '.xlsx'],
    mimeTypes: [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  },
  {
    key: 'IMAGE',
    label: 'Görsel',
    shortLabel: 'Görsel',
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp']
  },
  {
    key: 'ZIP',
    label: 'ZIP',
    shortLabel: 'ZIP',
    extensions: ['.zip'],
    mimeTypes: ['application/zip', 'application/x-zip-compressed']
  }
];

const ALL_FILE_TYPE_KEYS = FILE_TYPE_GROUP_OPTIONS.map((opt) => opt.key);

const FILE_TYPE_GROUP_BY_KEY = Object.fromEntries(
  FILE_TYPE_GROUP_OPTIONS.map((opt) => [opt.key, opt])
);

const DEFAULT_ALLOWED_FILE_TYPES = ['PDF', 'IMAGE', 'WORD'];

function getNormalizedAllowedFileTypes(announcement) {
  const raw = Array.isArray(announcement?.izinli_dosya_turleri)
    ? announcement.izinli_dosya_turleri
    : DEFAULT_ALLOWED_FILE_TYPES;
  const cleaned = [...new Set(
    raw
      .map((item) => String(item || '').trim().toUpperCase())
      .filter((key) => Boolean(FILE_TYPE_GROUP_BY_KEY[key]))
  )];
  return cleaned.length > 0 ? cleaned : DEFAULT_ALLOWED_FILE_TYPES;
}

function getAcceptAttributeForTypes(typeKeys) {
  return typeKeys
    .flatMap((key) => {
      const group = FILE_TYPE_GROUP_BY_KEY[key];
      return group ? [...group.extensions, ...group.mimeTypes] : [];
    })
    .join(',');
}

function formatAllowedTypesSummary(typeKeys) {
  return typeKeys
    .map((key) => FILE_TYPE_GROUP_BY_KEY[key]?.label || key)
    .join(', ');
}

function isFileMatchingAllowedTypes(file, typeKeys) {
  const mime = String(file?.type || '').trim().toLowerCase();
  const name = String(file?.name || '').trim().toLowerCase();
  const dotIdx = name.lastIndexOf('.');
  const ext = dotIdx > 0 ? name.slice(dotIdx) : '';

  for (const key of typeKeys) {
    const group = FILE_TYPE_GROUP_BY_KEY[key];
    if (!group) continue;
    if (mime && group.mimeTypes.includes(mime)) return true;
    if ((!mime || mime === 'application/octet-stream') && ext && group.extensions.includes(ext)) return true;
  }
  return false;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTimeTR(value) {
  return formatDateTime24(value);
}

function toDateTimeLocalInput(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getDefaultAnnouncementRange() {
  const now = new Date();
  now.setSeconds(0, 0);
  const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  end.setHours(23, 59, 0, 0);
  return {
    baslangic_tarihi: toDateTimeLocalInput(now),
    bitis_tarihi: toDateTimeLocalInput(end)
  };
}

export function getAnnouncementStatus(announcement, now = new Date()) {
  const startMs = new Date(announcement?.baslangic_tarihi).getTime();
  const endMs = new Date(announcement?.bitis_tarihi).getTime();
  const nowMs = now.getTime();
  if (Number.isFinite(startMs) && nowMs < startMs) {
    return {
      code: 'UPCOMING',
      label: 'Planlandı',
      studentLabel: 'Yakında Açılacak',
      badgeClass: 'border-[#F2C94C]/70 bg-[#FFF7D6] text-[#6B5300]'
    };
  }
  if (Number.isFinite(endMs) && nowMs > endMs) {
    return {
      code: 'EXPIRED',
      label: 'Süresi Doldu',
      studentLabel: 'Süresi Doldu',
      badgeClass: 'border-slate-200 bg-slate-100 text-slate-600'
    };
  }
  return {
    code: 'ACTIVE',
    label: 'Aktif',
    studentLabel: 'Yüklemeye Açık',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700'
  };
}

function getInitials(name) {
  return getPersonInitials(name, 'D');
}

async function fetchDocumentBlob({ apiBaseUrl, endpointPath, token, method = 'GET', body = null }) {
  const headers = { Authorization: `Bearer ${token}` };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${apiBaseUrl}${endpointPath}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    let errorMsg = 'Belge indirilemedi.';
    try {
      const data = await res.json();
      if (data?.error) errorMsg = data.error;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(errorMsg);
  }
  return {
    blob: await res.blob(),
    contentDisposition: res.headers.get('Content-Disposition') || ''
  };
}

function triggerBlobDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'belge';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}

function StudentAnnouncementCard({
  announcement,
  apiBaseUrl,
  token,
  onUpdated,
  onMarkRead,
  onSuccess,
  onError
}) {
  const status = getAnnouncementStatus(announcement);
  const isActive = status.code === 'ACTIVE';
  const isUnread = !announcement.okundu_mu;
  const doc = announcement.belge || null;
  const allowedTypeKeys = useMemo(
    () => getNormalizedAllowedFileTypes(announcement),
    [announcement]
  );
  const acceptAttr = useMemo(
    () => getAcceptAttributeForTypes(allowedTypeKeys),
    [allowedTypeKeys]
  );
  const allowedTypesLabel = useMemo(
    () => formatAllowedTypesSummary(allowedTypeKeys),
    [allowedTypeKeys]
  );

  const [isReplacing, setIsReplacing] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef(null);
  const { confirm } = useConfirm();

  const showUploadForm = isActive && (!doc || isReplacing);

  const handleFileChange = (e) => {
    onError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!isFileMatchingAllowedTypes(file, allowedTypeKeys)) {
      onError(`Bu duyuru için yalnızca şu dosya türleri yüklenebilir: ${allowedTypesLabel}.`);
      setSelectedFile(null);
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      onError('Dosya boyutu en fazla 5 MB olabilir.');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      onError('Lütfen yüklemek istediğiniz belge dosyasını seçiniz.');
      return;
    }

    setSubmitting(true);
    onError('');
    try {
      const base64Content = await readFileAsDataUrl(selectedFile);
      const res = await fetch(
        `${apiBaseUrl}/students/me/document-announcements/${announcement.id}/documents`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            aciklama: description.trim(),
            dosya_adi: selectedFile.name,
            mime_type: selectedFile.type,
            dosya_base64: base64Content
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Belge yüklenemedi.');
      }

      onUpdated(announcement.id, data.data);
      setSelectedFile(null);
      setDescription('');
      setIsReplacing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onSuccess(`"${announcement.baslik}" duyurusu için belgeniz başarıyla yüklendi.`);
    } catch (err) {
      onError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenOrDownload = async (inline = false) => {
    if (!doc) return;
    onError('');
    try {
      const { blob } = await fetchDocumentBlob({
        apiBaseUrl,
        endpointPath: `/students/me/documents/${doc.id}/download${inline ? '?inline=1' : ''}`,
        token
      });
      if (inline) {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      } else {
        triggerBlobDownload(blob, doc.dosya_adi || 'belge');
      }
    } catch (err) {
      onError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!doc) return;
    const confirmed = await confirm({
      title: 'Belgeyi Sil',
      message: `"${doc.dosya_adi}" belgesini silmek istiyor musunuz? Duyuru süresi içinde yeniden yükleme yapabilirsiniz.`,
      confirmText: 'Sil',
      cancelText: 'Vazgeç',
      tone: 'danger'
    });
    if (!confirmed) return;
    setDeleting(true);
    onError('');
    try {
      const res = await fetch(`${apiBaseUrl}/students/me/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Belge silinemedi.');
      }
      onUpdated(announcement.id, null);
      setIsReplacing(false);
      onSuccess(`"${doc.dosya_adi}" belgesi silindi.`);
    } catch (err) {
      onError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <article
      className={`rounded-xl border p-4 shadow-sm transition-colors ${
        isUnread
          ? 'border-[#F2C94C] bg-[#FFFDF7]'
          : isActive
            ? 'border-slate-200 bg-white'
            : 'border-slate-200 bg-white'
      }`}
    >
      {/* Üst Satır: Başlık + Durum Rozetleri */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isUnread && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#F2C94C]" aria-hidden="true" />
            )}
            <h3 className="text-sm font-bold text-[#003366] sm:text-base">{announcement.baslik}</h3>
            {isUnread && (
              <span className="rounded-full bg-[#FFF7D6] px-2 py-0.5 text-[10px] font-bold text-[#7D5D00]">
                Yeni
              </span>
            )}
          </div>
          {announcement.aciklama && (
            <p className="mt-1 whitespace-pre-line text-xs text-slate-600">{announcement.aciklama}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {isUnread && onMarkRead && (
            <button
              type="button"
              onClick={() => onMarkRead(announcement.id)}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-[#003366] hover:text-[#003366]"
            >
              <Check className="h-3 w-3" aria-hidden="true" />
              Okundu
            </button>
          )}
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${status.badgeClass}`}>
            {status.studentLabel}
          </span>
          {doc ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#003366]">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Yüklendi
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
              <Clock className="h-3 w-3" aria-hidden="true" />
              Bekliyor
            </span>
          )}
        </div>
      </div>

      {/* Simetrik 3 Sütunlu Bilgi Şeridi */}
      <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs sm:grid-cols-3">
        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Başlangıç</span>
          <span className="font-semibold text-slate-700">{formatDateTimeTR(announcement.baslangic_tarihi)}</span>
        </div>
        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Bitiş</span>
          <span className="font-semibold text-slate-700">{formatDateTimeTR(announcement.bitis_tarihi)}</span>
        </div>
        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Dosya Türü</span>
          <span className="font-semibold text-[#003366]">
            {allowedTypeKeys.length === ALL_FILE_TYPE_KEYS.length ? 'Tümü' : allowedTypesLabel}
          </span>
        </div>
      </div>

      {/* Yüklenmiş Belge Satırı */}
      {doc && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#003366]">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-slate-900">{doc.dosya_adi}</div>
              <div className="text-[11px] text-slate-500">
                {formatFileSize(doc.dosya_boyutu)} · {formatDateTimeTR(doc.olusturulma_tarihi)}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {(doc.mime_type === 'application/pdf' || doc.mime_type?.startsWith('image/')) && (
              <button
                type="button"
                onClick={() => handleOpenOrDownload(true)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
              >
                Görüntüle
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenOrDownload(false)}
              className="h-8 rounded-lg border border-[#003366] bg-white px-2.5 text-[11px] font-semibold text-[#003366] hover:bg-blue-50"
            >
              İndir
            </button>
            {isActive && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIsReplacing((prev) => !prev);
                    setSelectedFile(null);
                  }}
                  className="h-8 rounded-lg border border-[#F2C94C] bg-[#FFF7D6] px-2.5 text-[11px] font-semibold text-[#003366] hover:bg-[#FFF1B8]"
                >
                  {isReplacing ? 'Vazgeç' : 'Değiştir'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                >
                  {deleting ? 'Siliniyor...' : 'Sil'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Aktif Tarih Aralığında Tek Satır Simetrik Yükleme Alanı */}
      {showUploadForm && (
        <form
          onSubmit={handleUpload}
          className="mt-3 flex flex-col gap-2.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-3 sm:flex-row sm:items-center"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptAttr}
            onChange={handleFileChange}
            disabled={submitting}
            className="block w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-[#003366] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#002244]"
          />
          <div className="flex shrink-0 items-center justify-end gap-2">
            {isReplacing && (
              <button
                type="button"
                onClick={() => {
                  setIsReplacing(false);
                  setSelectedFile(null);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                İptal
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || !selectedFile}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#003366] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {submitting ? 'Yükleniyor...' : 'Yükle'}
            </button>
          </div>
        </form>
      )}

      {/* Tarih Aralığı Dışı Kısa Bilgi */}
      {!isActive && status.code === 'UPCOMING' && (
        <div className="mt-3 rounded-lg border border-[#F2C94C]/60 bg-[#FFFDF5] px-3 py-2 text-[11px] font-medium text-[#6B5300]">
          Açılış: {formatDateTimeTR(announcement.baslangic_tarihi)}
        </div>
      )}
      {!isActive && status.code === 'EXPIRED' && !doc && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-500">
          Yükleme süresi sona erdi.
        </div>
      )}
    </article>
  );
}

export function StudentAdvisorInfoPanel({
  token,
  apiBaseUrl,
  studentData,
  officeHours = [],
  officeHoursLoading = false,
  onAnnouncementRead
}) {
  const advisorName = studentData?.danisman || 'Atanmış danışman bilgisi yok';
  const advisorEmail = studentData?.danisman_eposta || '';
  const advisorZimbraUrl = createStudentToAdvisorZimbraUrl(advisorEmail);
  const [normalAnnouncements, setNormalAnnouncements] = useState([]);
  const [normalLoading, setNormalLoading] = useState(Boolean(token && apiBaseUrl));
  const toast = useToast();
  const { confirm } = useConfirm();

  useEffect(() => {
    if (!token || !apiBaseUrl) {
      setNormalLoading(false);
      return undefined;
    }
    let cancelled = false;
    setNormalLoading(true);
    fetch(`${apiBaseUrl}/students/me/document-announcements?duyuru_turu_id=${ANNOUNCEMENT_TYPE_IDS.NORMAL}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setNormalAnnouncements(data.data || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setNormalLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, apiBaseUrl]);

  const handleMarkNormalRead = async (announcementId) => {
    try {
      const res = await fetch(
        `${apiBaseUrl}/students/me/document-announcements/${announcementId}/read`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'İşlem tamamlanamadı.');
      }
      setNormalAnnouncements((prev) =>
        prev.map((item) => (item.id === announcementId ? { ...item, okundu_mu: true } : item))
      );
      onAnnouncementRead?.();
    } catch (err) {
      toast.showError(err.message);
    }
  };

  const unreadNormalCount = useMemo(
    () => normalAnnouncements.filter((item) => !item.okundu_mu).length,
    [normalAnnouncements]
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 sm:gap-5">
      {/* Üst Satır: Danışman Bilgileri + Görüşme Saatleri */}
      <div className="grid shrink-0 grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        {/* Sol: Danışman Bilgileri */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FFF7D6] text-lg font-bold text-[#003366]">
              {getInitials(advisorName)}
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#003366]">
                Akademik Danışmanınız
              </span>
              <h2 className="mt-1.5 truncate text-lg font-bold text-[#003366]">
                {advisorName}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {studentData?.fakulte || 'Teknoloji Fakültesi'}
                {studentData?.bolum ? ` · ${studentData.bolum}` : ''}
              </p>
            </div>
          </div>

          <dl className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/70 px-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <dt className="font-medium text-slate-500">Kurumsal E-posta</dt>
              <dd className="flex min-w-0 flex-wrap items-center justify-end gap-2 font-semibold text-slate-800">
                {advisorEmail ? (
                  <>
                    <span className="truncate text-[#003366]">{advisorEmail}</span>
                    {advisorZimbraUrl && (
                      <a
                        href={advisorZimbraUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#003366] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#002244]"
                      >
                        <Mail className="h-3 w-3" aria-hidden="true" />
                        E-posta Gönder
                      </a>
                    )}
                  </>
                ) : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="font-medium text-slate-500">Öğrenci Numaranız</dt>
              <dd className="font-semibold text-slate-800">{studentData?.ogrenci_no || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="font-medium text-slate-500">Sınıf / Öğretim</dt>
              <dd className="font-semibold text-slate-800">
                {studentData?.sinif ? `${studentData.sinif}. Sınıf` : '—'}
                {studentData?.ogretim_turu ? ` · ${studentData.ogretim_turu}` : ''}
              </dd>
            </div>
          </dl>
        </section>

        {/* Sağ: Danışman Görüşme Saatleri */}
        <section className="flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-[#003366]">
                Danışman Görüşme Saatleri
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Haftalık öğrenci görüşme gün ve saatleri
              </p>
            </div>
            {officeHours.length > 0 && (
              <span className="rounded-full bg-[#FFF7D6] px-2.5 py-0.5 text-[11px] font-bold text-[#6B5300]">
                {officeHours.length} saat dilimi
              </span>
            )}
          </div>

          {officeHoursLoading ? (
            <div className="flex flex-1 items-center justify-center py-8 text-xs text-slate-500">
              Görüşme saatleri yükleniyor...
            </div>
          ) : officeHours.length === 0 ? (
            <div className="mt-4 flex min-h-[140px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-6 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-slate-700">Henüz görüşme saati tanımlanmadı</p>
            </div>
          ) : (
            <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
              {officeHours.map((slot) => (
                <div
                  key={`${slot.id || slot.gun}-${slot.baslangic_saati}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="min-w-[88px] font-bold text-[#003366]">
                      {OFFICE_HOUR_DAY_LABELS[slot.gun] || slot.gun}
                    </span>
                    <span className="rounded-full bg-[#FFF7D6] px-3 py-0.5 font-bold text-[#003366]">
                      {slot.baslangic_saati} – {slot.bitis_saati}
                    </span>
                  </div>
                  {slot.aciklama && (
                    <span className="text-slate-600">{slot.aciklama}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Alt Bölüm: Danışmandan Gelen Duyurular */}
      <section className="flex min-h-0 flex-1 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#F2C94C] pb-2.5">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#003366]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#003366]">
              Gelen Duyurular
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {unreadNormalCount > 0 && (
              <span className="rounded-full bg-[#F2C94C] px-2.5 py-0.5 text-[11px] font-bold text-[#003366]">
                {unreadNormalCount} yeni
              </span>
            )}
            {normalAnnouncements.length > 0 && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {normalAnnouncements.length} duyuru
              </span>
            )}
          </div>
        </div>

        {normalLoading ? (
          <div className="flex flex-1 items-center justify-center py-8 text-xs text-slate-500">
            Duyurular yükleniyor...
          </div>
        ) : normalAnnouncements.length === 0 ? (
          <div className="flex min-h-[160px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
              <Megaphone className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-700">Henüz duyuru yok</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Danışmanınız yeni bir duyuru paylaştığında burada listelenecektir.
            </p>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {normalAnnouncements.map((ann) => {
              const isUnread = !ann.okundu_mu;
              return (
                <article
                  key={ann.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    isUnread
                      ? 'border-[#F2C94C] bg-[#FFFDF7]'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      {isUnread && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#F2C94C]" aria-hidden="true" />
                      )}
                      <h3 className="text-sm font-bold text-[#003366]">{ann.baslik}</h3>
                      {isUnread && (
                        <span className="rounded-full bg-[#FFF7D6] px-2 py-0.5 text-[10px] font-bold text-[#7D5D00]">
                          Yeni
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-500">
                        {formatDateTimeTR(ann.olusturulma_tarihi)}
                      </span>
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => handleMarkNormalRead(ann.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 transition-colors hover:border-[#003366] hover:text-[#003366]"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Okundu
                        </button>
                      )}
                    </div>
                  </div>
                  {ann.aciklama && (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                      {ann.aciklama}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function StudentDocumentsPanel({
  token,
  apiBaseUrl,
  onAnnouncementRead
}) {
  const [announcements, setAnnouncements] = useState([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);
  const toast = useToast();
  const { confirm } = useConfirm();

  const fetchAnnouncements = async () => {
    setAnnouncementsLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/students/me/document-announcements?duyuru_turu_id=${ANNOUNCEMENT_TYPE_IDS.DOCUMENT}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Belge duyuruları yüklenemedi.');
      }
      setAnnouncements(data.data || []);
    } catch (err) {
      toast.showError(err.message);
    } finally {
      setAnnouncementsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const sortedAnnouncements = useMemo(() => {
    const order = { ACTIVE: 0, UPCOMING: 1, EXPIRED: 2 };
    return [...announcements].sort((a, b) => {
      const sa = getAnnouncementStatus(a).code;
      const sb = getAnnouncementStatus(b).code;
      if (order[sa] !== order[sb]) return order[sa] - order[sb];
      return new Date(b.bitis_tarihi).getTime() - new Date(a.bitis_tarihi).getTime();
    });
  }, [announcements]);

  const handleAnnouncementDocumentUpdated = (announcementId, newDoc) => {
    const target = announcements.find((ann) => ann.id === announcementId);
    const wasUnread = target && !target.okundu_mu;
    setAnnouncements((prev) =>
      prev.map((ann) => (
        ann.id === announcementId
          ? { ...ann, belge: newDoc, okundu_mu: newDoc ? true : ann.okundu_mu }
          : ann
      ))
    );
    if (newDoc && wasUnread) {
      onAnnouncementRead?.();
    }
  };

  const handleMarkDocumentRead = async (announcementId) => {
    try {
      const res = await fetch(
        `${apiBaseUrl}/students/me/document-announcements/${announcementId}/read`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'İşlem tamamlanamadı.');
      }
      setAnnouncements((prev) =>
        prev.map((item) => (item.id === announcementId ? { ...item, okundu_mu: true } : item))
      );
      onAnnouncementRead?.();
    } catch (err) {
      toast.showError(err.message);
    }
  };

  const showSuccess = (msg) => {
    if (msg) toast.showSuccess(msg);
  };

  const showError = (msg) => {
    if (msg) toast.showError(msg);
  };

  const activeCount = useMemo(
    () => announcements.filter((a) => getAnnouncementStatus(a).code === 'ACTIVE').length,
    [announcements]
  );
  const unreadDocCount = useMemo(
    () => announcements.filter((a) => !a.okundu_mu).length,
    [announcements]
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#F2C94C] pb-2.5">
        <h2 className="text-base font-bold text-[#003366] sm:text-lg">
          Belge Yükleme Duyuruları
        </h2>
        <div className="flex items-center gap-2">
          {unreadDocCount > 0 && (
            <span className="rounded-full bg-[#F2C94C] px-2.5 py-0.5 text-[11px] font-bold text-[#003366]">
              {unreadDocCount} yeni
            </span>
          )}
          {announcements.length > 0 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {activeCount} aktif · {announcements.length} toplam
            </span>
          )}
        </div>
      </div>

      {announcementsLoading ? (
        <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-500">
          Belge duyuruları yükleniyor...
        </div>
      ) : sortedAnnouncements.length === 0 ? (
        <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
            <FileText className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-semibold text-slate-700">Henüz belge duyurusu yok</p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Danışmanınız yeni bir belge duyurusu açtığında burada listelenecektir.
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {sortedAnnouncements.map((ann) => (
            <StudentAnnouncementCard
              key={ann.id}
              announcement={ann}
              apiBaseUrl={apiBaseUrl}
              token={token}
              onUpdated={handleAnnouncementDocumentUpdated}
              onMarkRead={handleMarkDocumentRead}
              onSuccess={showSuccess}
              onError={showError}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function StudentAdvisorHub({
  token,
  apiBaseUrl,
  studentData,
  officeHours = [],
  officeHoursLoading = false
}) {
  return (
    <div className="space-y-4 sm:space-y-5">
      <StudentAdvisorInfoPanel
        studentData={studentData}
        officeHours={officeHours}
        officeHoursLoading={officeHoursLoading}
      />
      <StudentDocumentsPanel token={token} apiBaseUrl={apiBaseUrl} />
    </div>
  );
}

export function AdvisorDocumentsPanel({
  token,
  apiBaseUrl,
  students = [],
  onClose,
  onOpenStudent
}) {
  const [announcements, setAnnouncements] = useState([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);
  const [activeTypeId, setActiveTypeId] = useState(ANNOUNCEMENT_TYPE_IDS.NORMAL);
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState(null);

  const [announcementDocs, setAnnouncementDocs] = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [submissionFilter, setSubmissionFilter] = useState('UPLOADED'); // 'UPLOADED' | 'MISSING' | 'ALL'
  const [searchQuery, setSearchQuery] = useState('');
  const [zipDownloading, setZipDownloading] = useState(false);

  const toast = useToast();
  const { confirm } = useConfirm();

  // Modal state (Create / Edit Announcement)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [formTypeId, setFormTypeId] = useState(ANNOUNCEMENT_TYPE_IDS.NORMAL);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formStart, setFormStart] = useState('');
  const [formEnd, setFormEnd] = useState('');
  const [formAllowedTypes, setFormAllowedTypes] = useState(DEFAULT_ALLOWED_FILE_TYPES);
  const [formTargetStudentNos, setFormTargetStudentNos] = useState([]);
  const [formTargetSearch, setFormTargetSearch] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const showSuccess = (msg) => {
    if (msg) toast.showSuccess(msg);
  };

  const setError = (msg) => {
    if (msg) toast.showError(msg);
  };

  const normalAnnouncements = useMemo(
    () => announcements.filter((a) => Number(a.duyuru_turu_id) === ANNOUNCEMENT_TYPE_IDS.NORMAL),
    [announcements]
  );

  const documentAnnouncements = useMemo(
    () => announcements.filter((a) => Number(a.duyuru_turu_id || ANNOUNCEMENT_TYPE_IDS.DOCUMENT) === ANNOUNCEMENT_TYPE_IDS.DOCUMENT),
    [announcements]
  );

  // Duyuruyu E-posta ile Gönderme durumu
  const [emailAnnouncement, setEmailAnnouncement] = useState(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSelectedStudentNos, setEmailSelectedStudentNos] = useState([]);
  const [emailStudentSearch, setEmailStudentSearch] = useState('');

  const openEmailComposer = (announcement) => {
    if (!announcement) return;
    const isDocAnn = Number(announcement.duyuru_turu_id || ANNOUNCEMENT_TYPE_IDS.DOCUMENT) === ANNOUNCEMENT_TYPE_IDS.DOCUMENT;
    const baseDescription = String(announcement.aciklama || '').trim();
    const dateLine = isDocAnn && announcement.baslangic_tarihi && announcement.bitis_tarihi
      ? `Belge Yükleme Tarihleri: ${formatDateTimeTR(announcement.baslangic_tarihi)} - ${formatDateTimeTR(announcement.bitis_tarihi)}`
      : '';
    const defaultBody = [baseDescription, dateLine].filter(Boolean).join('\n\n');

    setEmailAnnouncement(announcement);
    setEmailSubject(announcement.baslik || '');
    setEmailBody(defaultBody);
    const initialRecipients =
      Array.isArray(announcement.hedef_ogrenciler) && announcement.hedef_ogrenciler.length > 0
        ? announcement.hedef_ogrenciler.map((no) => String(no))
        : students.map((s) => s.ogrenci_no);
    setEmailSelectedStudentNos(initialRecipients);
    setEmailStudentSearch('');
  };

  const filteredEmailStudents = useMemo(() => {
    const q = emailStudentSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return students;
    return students.filter((std) =>
      String(std.ad_soyad || '').toLocaleLowerCase('tr-TR').includes(q) ||
      String(std.ogrenci_no || '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [students, emailStudentSearch]);

  const toggleEmailStudent = (studentNo) => {
    setEmailSelectedStudentNos((prev) =>
      prev.includes(studentNo) ? prev.filter((no) => no !== studentNo) : [...prev, studentNo]
    );
  };

  const allFilteredEmailSelected = useMemo(
    () => filteredEmailStudents.length > 0 && filteredEmailStudents.every((s) => emailSelectedStudentNos.includes(s.ogrenci_no)),
    [filteredEmailStudents, emailSelectedStudentNos]
  );

  const toggleSelectAllEmailStudents = () => {
    if (allFilteredEmailSelected) {
      const visibleSet = new Set(filteredEmailStudents.map((s) => s.ogrenci_no));
      setEmailSelectedStudentNos((prev) => prev.filter((no) => !visibleSet.has(no)));
    } else {
      setEmailSelectedStudentNos((prev) => [
        ...new Set([...prev, ...filteredEmailStudents.map((s) => s.ogrenci_no)])
      ]);
    }
  };

  const handleSendAnnouncementEmail = () => {
    if (emailSelectedStudentNos.length === 0) {
      toast.showError('Lütfen en az bir öğrenci seçin.');
      return;
    }
    const url = createZimbraComposeUrl(
      emailSelectedStudentNos,
      { subject: emailSubject, body: emailBody },
      students
    );
    if (!url) {
      toast.showError('Seçilen öğrenciler için geçerli e-posta adresi oluşturulamadı.');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    toast.showSuccess(`${emailSelectedStudentNos.length} öğrenci için Zimbra e-posta ekranı açıldı.`);
  };

  const fetchAnnouncements = async (preferredId = null) => {
    setAnnouncementsLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiBaseUrl}/advisors/me/document-announcements`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Duyurular alınamadı.');
      }
      const list = data.data || [];
      setAnnouncements(list);
      const docList = list.filter((a) => Number(a.duyuru_turu_id || ANNOUNCEMENT_TYPE_IDS.DOCUMENT) === ANNOUNCEMENT_TYPE_IDS.DOCUMENT);
      setSelectedAnnouncementId((current) => {
        if (preferredId && docList.some((a) => a.id === preferredId)) return preferredId;
        if (current && docList.some((a) => a.id === current)) return current;
        return docList[0]?.id ?? null;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setAnnouncementsLoading(false);
    }
  };

  const fetchAnnouncementDocuments = async (announcementId) => {
    if (!announcementId) {
      setAnnouncementDocs([]);
      setSelectedDocIds([]);
      return;
    }
    setDocsLoading(true);
    setError('');
    try {
      const res = await fetch(
        `${apiBaseUrl}/advisors/me/document-announcements/${announcementId}/documents`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Duyuru belgeleri alınamadı.');
      }
      setAnnouncementDocs(data.data || []);
      setSelectedDocIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setDocsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  useEffect(() => {
    if (selectedAnnouncementId) {
      fetchAnnouncementDocuments(selectedAnnouncementId);
    } else {
      setAnnouncementDocs([]);
      setSelectedDocIds([]);
    }
  }, [selectedAnnouncementId]);

  const selectedAnnouncement = useMemo(
    () => documentAnnouncements.find((a) => a.id === selectedAnnouncementId) || null,
    [documentAnnouncements, selectedAnnouncementId]
  );

  const docsByStudentNo = useMemo(() => {
    const map = new Map();
    for (const doc of announcementDocs) {
      if (!map.has(doc.ogrenci_no)) {
        map.set(doc.ogrenci_no, doc);
      }
    }
    return map;
  }, [announcementDocs]);

  const missingStudents = useMemo(() => {
    const targetList =
      Array.isArray(selectedAnnouncement?.hedef_ogrenciler) && selectedAnnouncement.hedef_ogrenciler.length > 0
        ? students.filter((std) => selectedAnnouncement.hedef_ogrenciler.includes(std.ogrenci_no))
        : students;
    return targetList.filter((std) => !docsByStudentNo.has(std.ogrenci_no));
  }, [students, docsByStudentNo, selectedAnnouncement]);

  const combinedRows = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const uploadedRows = announcementDocs.map((doc) => ({
      key: `doc-${doc.id}`,
      ogrenci_no: doc.ogrenci_no,
      ogrenci_ad_soyad: doc.ogrenci_ad_soyad,
      doc
    }));
    const missingRows = missingStudents.map((std) => ({
      key: `missing-${std.ogrenci_no}`,
      ogrenci_no: std.ogrenci_no,
      ogrenci_ad_soyad: std.ad_soyad,
      doc: null
    }));

    let rows = uploadedRows;
    if (submissionFilter === 'MISSING') {
      rows = missingRows;
    } else if (submissionFilter === 'ALL') {
      rows = [...uploadedRows, ...missingRows];
    }

    if (!query) return rows;
    return rows.filter((row) =>
      String(row.ogrenci_ad_soyad || '').toLocaleLowerCase('tr-TR').includes(query) ||
      String(row.ogrenci_no || '').toLocaleLowerCase('tr-TR').includes(query) ||
      String(row.doc?.dosya_adi || '').toLocaleLowerCase('tr-TR').includes(query)
    );
  }, [announcementDocs, missingStudents, submissionFilter, searchQuery]);

  const visibleSelectableDocIds = useMemo(
    () => combinedRows.filter((row) => row.doc).map((row) => row.doc.id),
    [combinedRows]
  );

  const allVisibleSelected = visibleSelectableDocIds.length > 0 &&
    visibleSelectableDocIds.every((id) => selectedDocIds.includes(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedDocIds((prev) => prev.filter((id) => !visibleSelectableDocIds.includes(id)));
    } else {
      setSelectedDocIds((prev) => [...new Set([...prev, ...visibleSelectableDocIds])]);
    }
  };

  const toggleSelectDoc = (docId) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const openCreateModal = (initialTypeId = activeTypeId) => {
    const defaults = getDefaultAnnouncementRange();
    setEditingAnnouncement(null);
    setFormTypeId(initialTypeId);
    setFormTitle('');
    setFormDescription('');
    setFormStart(defaults.baslangic_tarihi);
    setFormEnd(defaults.bitis_tarihi);
    setFormAllowedTypes([...DEFAULT_ALLOWED_FILE_TYPES]);
    setFormTargetStudentNos(students.map((s) => s.ogrenci_no));
    setFormTargetSearch('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (announcement) => {
    const typeId = Number(announcement.duyuru_turu_id || ANNOUNCEMENT_TYPE_IDS.DOCUMENT);
    const defaults = getDefaultAnnouncementRange();
    setEditingAnnouncement(announcement);
    setFormTypeId(typeId);
    setFormTitle(announcement.baslik || '');
    setFormDescription(announcement.aciklama || '');
    setFormStart(announcement.baslangic_tarihi ? toDateTimeLocalInput(announcement.baslangic_tarihi) : defaults.baslangic_tarihi);
    setFormEnd(announcement.bitis_tarihi ? toDateTimeLocalInput(announcement.bitis_tarihi) : defaults.bitis_tarihi);
    setFormAllowedTypes(getNormalizedAllowedFileTypes(announcement));
    setFormTargetStudentNos(
      Array.isArray(announcement.hedef_ogrenciler) && announcement.hedef_ogrenciler.length > 0
        ? announcement.hedef_ogrenciler.map((no) => String(no))
        : students.map((s) => s.ogrenci_no)
    );
    setFormTargetSearch('');
    setFormError('');
    setIsModalOpen(true);
  };

  const filteredFormTargetStudents = useMemo(() => {
    const q = formTargetSearch.trim().toLocaleLowerCase('tr-TR');
    if (!q) return students;
    return students.filter((std) =>
      String(std.ad_soyad || '').toLocaleLowerCase('tr-TR').includes(q) ||
      String(std.ogrenci_no || '').toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [students, formTargetSearch]);

  const toggleFormTargetStudent = (studentNo) => {
    setFormTargetStudentNos((prev) =>
      prev.includes(studentNo) ? prev.filter((no) => no !== studentNo) : [...prev, studentNo]
    );
  };

  const allFormTargetStudentsSelected =
    students.length > 0 && students.every((s) => formTargetStudentNos.includes(s.ogrenci_no));

  const toggleAllFormTargetStudents = () => {
    if (allFormTargetStudentsSelected) {
      setFormTargetStudentNos([]);
    } else {
      setFormTargetStudentNos(students.map((s) => s.ogrenci_no));
    }
  };

  const toggleFormAllowedType = (typeKey) => {
    setFormAllowedTypes((prev) =>
      prev.includes(typeKey) ? prev.filter((item) => item !== typeKey) : [...prev, typeKey]
    );
  };

  const allFileTypesSelected = ALL_FILE_TYPE_KEYS.every((k) => formAllowedTypes.includes(k));

  const toggleAllFileTypes = () => {
    setFormAllowedTypes(allFileTypesSelected ? [] : [...ALL_FILE_TYPE_KEYS]);
  };

  const handleFormStartChange = (nextStart) => {
    setFormStart(nextStart);
    if (!nextStart) return;
    const startDate = new Date(nextStart);
    const endDate = formEnd ? new Date(formEnd) : null;
    if (!Number.isNaN(startDate.getTime()) && (!endDate || Number.isNaN(endDate.getTime()) || endDate.getTime() <= startDate.getTime())) {
      const bumpedEnd = new Date(startDate.getTime() + 60 * 60 * 1000);
      setFormEnd(toDateTimeLocalInput(bumpedEnd));
    }
  };

  const handleSaveAnnouncement = async (e) => {
    e.preventDefault();
    setFormError('');
    const title = formTitle.trim();
    const isNormal = formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL;

    if (!title) {
      setFormError('Duyuru başlığı zorunludur.');
      return;
    }

    if (students.length > 0 && formTargetStudentNos.length === 0) {
      setFormError('En az bir hedef öğrenci seçmelisiniz.');
      return;
    }

    const hedefOgrencilerPayload =
      students.length === 0 || allFormTargetStudentsSelected
        ? null
        : formTargetStudentNos;

    let payload;
    if (isNormal) {
      const content = formDescription.trim();
      if (!content) {
        setFormError('Duyuru içeriği zorunludur.');
        return;
      }
      payload = {
        duyuru_turu_id: ANNOUNCEMENT_TYPE_IDS.NORMAL,
        baslik: title,
        aciklama: content,
        hedef_ogrenciler: hedefOgrencilerPayload
      };
    } else {
      if (formAllowedTypes.length === 0) {
        setFormError('En az bir izinli dosya türü seçmelisiniz.');
        return;
      }
      if (!formStart || !formEnd) {
        setFormError('Başlangıç ve bitiş tarihlerini eksiksiz giriniz.');
        return;
      }
      const startDate = new Date(formStart);
      const endDate = new Date(formEnd);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        setFormError('Geçerli bir tarih ve saat seçiniz.');
        return;
      }
      if (endDate.getTime() <= startDate.getTime()) {
        setFormError('Bitiş tarihi, başlangıç tarihinden sonra olmalıdır.');
        return;
      }
      payload = {
        duyuru_turu_id: ANNOUNCEMENT_TYPE_IDS.DOCUMENT,
        baslik: title,
        aciklama: formDescription.trim(),
        izinli_dosya_turleri: formAllowedTypes,
        hedef_ogrenciler: hedefOgrencilerPayload,
        baslangic_tarihi: startDate.toISOString(),
        bitis_tarihi: endDate.toISOString()
      };
    }

    setFormSaving(true);
    try {
      const isEdit = Boolean(editingAnnouncement);
      const url = isEdit
        ? `${apiBaseUrl}/advisors/me/document-announcements/${editingAnnouncement.id}`
        : `${apiBaseUrl}/advisors/me/document-announcements`;
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Duyuru kaydedilemedi.');
      }

      setIsModalOpen(false);
      setActiveTypeId(formTypeId);
      await fetchAnnouncements(data.data?.id);
      showSuccess(
        isEdit
          ? 'Duyuru güncellendi.'
          : isNormal
            ? 'Yeni duyuru oluşturuldu.'
            : 'Yeni belge duyurusu oluşturuldu.'
      );
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteAnnouncement = async (announcement) => {
    const isNormal = Number(announcement.duyuru_turu_id) === ANNOUNCEMENT_TYPE_IDS.NORMAL;
    const confirmed = await confirm({
      title: 'Duyuruyu Sil',
      message: isNormal
        ? `"${announcement.baslik}" duyurusunu silmek istiyor musunuz?`
        : `"${announcement.baslik}" duyurusunu ve bağlı belgeleri silmek istiyor musunuz?`,
      confirmText: 'Sil',
      cancelText: 'Vazgeç',
      tone: 'danger'
    });
    if (!confirmed) return;
    setError('');
    try {
      const res = await fetch(
        `${apiBaseUrl}/advisors/me/document-announcements/${announcement.id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Duyuru silinemedi.');
      }
      await fetchAnnouncements();
      showSuccess('Belge duyurusu silindi.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenOrDownload = async (doc, inline = false) => {
    setError('');
    try {
      const { blob } = await fetchDocumentBlob({
        apiBaseUrl,
        endpointPath: `/advisors/me/documents/${doc.id}/download${inline ? '?inline=1' : ''}`,
        token
      });
      if (inline) {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      } else {
        triggerBlobDownload(blob, doc.dosya_adi || 'belge');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDoc = async (doc) => {
    const confirmed = await confirm({
      title: 'Belgeyi Sil',
      message: `"${doc.dosya_adi}" belgesini silmek istiyor musunuz?`,
      confirmText: 'Sil',
      cancelText: 'Vazgeç',
      tone: 'danger'
    });
    if (!confirmed) return;
    setError('');
    try {
      const res = await fetch(`${apiBaseUrl}/advisors/me/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Belge silinemedi.');
      }
      setAnnouncementDocs((prev) => prev.filter((item) => item.id !== doc.id));
      setSelectedDocIds((prev) => prev.filter((id) => id !== doc.id));
      setAnnouncements((prev) =>
        prev.map((a) =>
          a.id === selectedAnnouncementId
            ? { ...a, yukleyen_sayisi: Math.max(0, (a.yukleyen_sayisi || 1) - 1) }
            : a
        )
      );
      showSuccess('Belge silindi.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadZip = async (onlySelected = false) => {
    if (!selectedAnnouncement) return;
    if (onlySelected && selectedDocIds.length === 0) return;

    setZipDownloading(true);
    setError('');
    try {
      const { blob } = await fetchDocumentBlob({
        apiBaseUrl,
        endpointPath: `/advisors/me/document-announcements/${selectedAnnouncement.id}/download-zip`,
        token,
        method: 'POST',
        body: onlySelected ? { document_ids: selectedDocIds } : {}
      });
      const safeTitle = String(selectedAnnouncement.baslik || 'belgeler')
        .replace(/[\\/:*?"<>|]+/g, '_')
        .trim();
      const suffix = onlySelected ? `-secilenler-${selectedDocIds.length}` : '-tumu';
      triggerBlobDownload(blob, `${safeTitle}${suffix}.zip`);
    } catch (err) {
      setError(err.message);
    } finally {
      setZipDownloading(false);
    }
  };

  if (emailAnnouncement) {
    const isCurrentDocAnnouncement =
      Number(emailAnnouncement.duyuru_turu_id || ANNOUNCEMENT_TYPE_IDS.DOCUMENT) === ANNOUNCEMENT_TYPE_IDS.DOCUMENT &&
      emailAnnouncement.id === selectedAnnouncementId;

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        {/* Üst Çubuk */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setEmailAnnouncement(null)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#003366] transition-colors hover:border-[#003366] hover:bg-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Duyurulara Dön
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#003366] sm:text-base">
                Duyuruyu E-posta ile Gönder
              </h2>
              <p className="truncate text-xs text-slate-500">
                {emailAnnouncement.baslik}
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center rounded-lg bg-[#FFF7D6] px-3 py-1 text-xs font-bold tabular-nums text-[#003366]">
            {emailSelectedStudentNos.length} / {students.length} öğrenci seçili
          </span>
        </div>

        {/* Ana İçerik: Sol E-posta İçeriği · Sağ Öğrenci Seçimi */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Sol: Konu ve Mesaj */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 lg:col-span-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#003366]">
              E-posta İçeriği
            </h3>

            <div>
              <label htmlFor="ann-email-subject" className="mb-1 block text-xs font-semibold text-slate-700">
                Konu (Başlık)
              </label>
              <input
                id="ann-email-subject"
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="E-posta konusu"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-[#003366]"
              />
            </div>

            <div className="flex flex-1 flex-col">
              <label htmlFor="ann-email-body" className="mb-1 block text-xs font-semibold text-slate-700">
                Açıklama / Mesaj Metni
              </label>
              <textarea
                id="ann-email-body"
                rows={8}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Öğrencilere iletilecek açıklama..."
                className="min-h-[160px] w-full flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 outline-none focus:border-[#003366]"
              />
            </div>
          </div>

          {/* Sağ: Öğrenci Seçimi */}
          <div className="flex min-h-0 flex-col rounded-xl border border-slate-200 bg-white lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="text"
                  value={emailStudentSearch}
                  onChange={(e) => setEmailStudentSearch(e.target.value)}
                  placeholder="Öğrenci adı veya numarası ara..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSelectAllEmailStudents}
                  disabled={filteredEmailStudents.length === 0}
                  className="rounded-lg border border-[#003366] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:opacity-50"
                >
                  {allFilteredEmailSelected ? 'Seçimi Kaldır' : 'Tümünü Seç'}
                </button>
                {isCurrentDocAnnouncement && missingStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEmailSelectedStudentNos(missingStudents.map((s) => s.ogrenci_no))}
                    className="rounded-lg border border-[#F2C94C] bg-[#FFF7D6] px-2.5 py-1.5 text-[11px] font-semibold text-[#6B5300] transition-colors hover:bg-[#FFF1B8]"
                  >
                    Yüklemeyenleri Seç ({missingStudents.length})
                  </button>
                )}
                {emailSelectedStudentNos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEmailSelectedStudentNos([])}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    Temizle
                  </button>
                )}
              </div>
            </div>

            <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
              {filteredEmailStudents.length === 0 ? (
                <div className="flex h-full min-h-[160px] items-center justify-center p-6 text-xs text-slate-500">
                  Eşleşen öğrenci bulunamadı.
                </div>
              ) : (
                filteredEmailStudents.map((std) => {
                  const checked = emailSelectedStudentNos.includes(std.ogrenci_no);
                  return (
                    <label
                      key={std.ogrenci_no}
                      className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                        checked ? 'bg-[#FFFDF5]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEmailStudent(std.ogrenci_no)}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900">{std.ad_soyad}</div>
                          <div className="truncate text-[11px] tabular-nums text-slate-500">
                            {std.ogrenci_no} · {std.ogrenci_no}@ogr.selcuk.edu.tr
                          </div>
                        </div>
                      </div>
                      {std.sinif && (
                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                          {std.sinif}. Sınıf
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Alt Gönderim Çubuğu */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
          <p className="text-xs text-slate-500">
            Seçilen öğrencilerin kurumsal e-posta adresleri Zimbra ekranına otomatik aktarılır.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEmailAnnouncement(null)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={handleSendAnnouncementEmail}
              disabled={emailSelectedStudentNos.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#003366] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              E-posta Gönder ({emailSelectedStudentNos.length})
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* Üst Başlık Satırı */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-bold text-[#003366] sm:text-lg">
            Duyurular
          </h2>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold" role="tablist" aria-label="Duyuru türü">
            <button
              type="button"
              role="tab"
              aria-selected={activeTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL}
              onClick={() => setActiveTypeId(ANNOUNCEMENT_TYPE_IDS.NORMAL)}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                activeTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL
                  ? 'bg-white text-[#003366] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Duyurular ({normalAnnouncements.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTypeId === ANNOUNCEMENT_TYPE_IDS.DOCUMENT}
              onClick={() => setActiveTypeId(ANNOUNCEMENT_TYPE_IDS.DOCUMENT)}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                activeTypeId === ANNOUNCEMENT_TYPE_IDS.DOCUMENT
                  ? 'bg-white text-[#003366] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Belge Duyuruları ({documentAnnouncements.length})
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal(activeTypeId)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#003366] px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Yeni Duyuru
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
            >
              ← Panele Dön
            </button>
          )}
        </div>
      </div>

      {announcementsLoading ? (
        <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-500">
          Duyurular yükleniyor...
        </div>
      ) : activeTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL ? (
        normalAnnouncements.length === 0 ? (
          <div className="flex min-h-[240px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
              <Megaphone className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-700">Henüz duyuru yok</p>
            <button
              type="button"
              onClick={() => openCreateModal(ANNOUNCEMENT_TYPE_IDS.NORMAL)}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#003366] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#002244]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Duyuru Oluştur
            </button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {normalAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#003366] sm:text-base">{ann.baslik}</h3>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {formatDateTimeTR(ann.olusturulma_tarihi)}
                      </span>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#003366]">
                        {Array.isArray(ann.hedef_ogrenciler) && ann.hedef_ogrenciler.length > 0
                          ? `${ann.hedef_ogrenciler.length} öğrenci`
                          : 'Tüm öğrenciler'}
                      </span>
                    </div>
                    {ann.aciklama && (
                      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                        {ann.aciklama}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEmailComposer(ann)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#003366]/25 bg-blue-50/60 px-2.5 text-[11px] font-semibold text-[#003366] transition-colors hover:border-[#003366] hover:bg-blue-50"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      E-posta Gönder
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(ann)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(ann)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Sil
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : documentAnnouncements.length === 0 ? (
        <div className="flex min-h-[240px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700">Henüz belge duyurusu yok</p>
          <button
            type="button"
            onClick={() => openCreateModal(ANNOUNCEMENT_TYPE_IDS.DOCUMENT)}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#003366] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#002244]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Duyuru Oluştur
          </button>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Sol Sütun: Duyuru Listesi */}
          <aside className="flex min-h-0 flex-col lg:col-span-4">
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {documentAnnouncements.map((ann) => {
                const status = getAnnouncementStatus(ann);
                const isSelected = ann.id === selectedAnnouncementId;
                return (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={() => {
                      setSelectedAnnouncementId(ann.id);
                      setSubmissionFilter('UPLOADED');
                      setSearchQuery('');
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? 'border-[#F2C94C] bg-[#FFFDF5] shadow-sm ring-1 ring-[#F2C94C]/40'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-2 text-xs font-bold text-[#003366]">
                        {ann.baslik}
                      </span>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.badgeClass}`}>
                        {status.label}
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatDateTimeTR(ann.bitis_tarihi)}</span>
                      <span className="font-bold text-[#003366]">
                        {ann.yukleyen_sayisi || 0}
                        {Array.isArray(ann.hedef_ogrenciler) && ann.hedef_ogrenciler.length > 0
                          ? ` / ${ann.hedef_ogrenciler.length}`
                          : students.length > 0
                            ? ` / ${students.length}`
                            : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Sağ Sütun: Seçili Duyuru Detayı ve Yükleyenler */}
          <div className="flex min-h-0 flex-col gap-3 lg:col-span-8">
            {selectedAnnouncement && (
              <>
                {/* Duyuru Özet Kartı */}
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[#003366] sm:text-base">
                          {selectedAnnouncement.baslik}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            getAnnouncementStatus(selectedAnnouncement).badgeClass
                          }`}
                        >
                          {getAnnouncementStatus(selectedAnnouncement).label}
                        </span>
                      </div>
                      {selectedAnnouncement.aciklama && (
                        <p className="mt-1 whitespace-pre-line text-xs text-slate-600">
                          {selectedAnnouncement.aciklama}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEmailComposer(selectedAnnouncement)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#003366]/25 bg-blue-50/60 px-2.5 text-[11px] font-semibold text-[#003366] transition-colors hover:border-[#003366] hover:bg-blue-50"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        E-posta Gönder
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(selectedAnnouncement)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(selectedAnnouncement)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Sil
                      </button>
                    </div>
                  </div>

                  {/* Simetrik 3 Sütunlu Bilgi Şeridi */}
                  <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs sm:grid-cols-3">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Başlangıç</span>
                      <span className="font-semibold text-slate-700">{formatDateTimeTR(selectedAnnouncement.baslangic_tarihi)}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Bitiş</span>
                      <span className="font-semibold text-slate-700">{formatDateTimeTR(selectedAnnouncement.bitis_tarihi)}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Dosya Türü</span>
                      <span className="font-semibold text-[#003366]">
                        {(() => {
                          const keys = getNormalizedAllowedFileTypes(selectedAnnouncement);
                          return keys.length === ALL_FILE_TYPE_KEYS.length ? 'Tümü' : formatAllowedTypesSummary(keys);
                        })()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Filtre ve ZIP İndirme Araç Çubuğu */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'UPLOADED', label: `Yükleyenler (${announcementDocs.length})` },
                      { id: 'MISSING', label: `Yüklemeyenler (${missingStudents.length})` },
                      { id: 'ALL', label: `Tümü (${announcementDocs.length + missingStudents.length})` }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSubmissionFilter(tab.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          submissionFilter === tab.id
                            ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Öğrenci veya dosya ara..."
                      className="w-44 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#003366]"
                    />
                    <button
                      type="button"
                      disabled={zipDownloading || selectedDocIds.length === 0}
                      onClick={() => handleDownloadZip(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Seçilenleri ZIP İndir ({selectedDocIds.length})
                    </button>
                    <button
                      type="button"
                      disabled={zipDownloading || announcementDocs.length === 0}
                      onClick={() => handleDownloadZip(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#003366] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      {zipDownloading ? 'Hazırlanıyor...' : `Tümünü ZIP İndir (${announcementDocs.length})`}
                    </button>
                  </div>
                </div>

                {/* Yükleyen / Yüklemeyen Öğrenciler Tablosu */}
                {docsLoading ? (
                  <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-500">
                    Duyuru belgeleri yükleniyor...
                  </div>
                ) : combinedRows.length === 0 ? (
                  <div className="flex min-h-[200px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7D6] text-[#8A6A00]">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-2.5 text-sm font-semibold text-slate-700">
                      {submissionFilter === 'UPLOADED'
                        ? 'Bu duyuru için henüz belge yükleyen öğrenci yok'
                        : submissionFilter === 'MISSING'
                          ? 'Tüm öğrenciler bu duyuruya belge yüklemiş'
                          : 'Eşleşen kayıt bulunamadı'}
                    </p>
                  </div>
                ) : (
                  <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-slate-200">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="w-10 px-3 py-2.5 text-center">
                            {visibleSelectableDocIds.length > 0 && (
                              <input
                                type="checkbox"
                                checked={allVisibleSelected}
                                onChange={toggleSelectAllVisible}
                                aria-label="Tüm yüklenen belgeleri seç"
                                className="h-3.5 w-3.5 rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                              />
                            )}
                          </th>
                          <th className="px-3 py-2.5">Öğrenci</th>
                          <th className="px-3 py-2.5">Belge</th>
                          <th className="px-3 py-2.5">Tarih / Boyut</th>
                          <th className="px-3 py-2.5 text-right">İşlemler</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {combinedRows.map((row) => {
                          const doc = row.doc;
                          const isChecked = doc ? selectedDocIds.includes(doc.id) : false;
                          return (
                            <tr
                              key={row.key}
                              className={isChecked ? 'bg-[#FFFDF5]' : 'hover:bg-[#FFFCF1]'}
                            >
                              <td className="px-3 py-2.5 text-center">
                                {doc ? (
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleSelectDoc(doc.id)}
                                    aria-label={`${row.ogrenci_ad_soyad} belgesini seç`}
                                    className="h-3.5 w-3.5 rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                                  />
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-semibold text-slate-900">{row.ogrenci_ad_soyad}</div>
                                <div className="text-[11px] text-slate-500">{row.ogrenci_no}</div>
                              </td>
                              <td className="px-3 py-2.5">
                                {doc ? (
                                  <>
                                    <div className="font-semibold text-[#003366]">{doc.dosya_adi}</div>
                                    {doc.aciklama && <div className="text-[11px] text-slate-500">{doc.aciklama}</div>}
                                  </>
                                ) : (
                                  <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                                    Henüz yüklenmedi
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">
                                {doc ? (
                                  <>
                                    <div>{formatDateTimeTR(doc.olusturulma_tarihi)}</div>
                                    <div className="text-[11px] text-slate-400">{formatFileSize(doc.dosya_boyutu)}</div>
                                  </>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {doc && (doc.mime_type === 'application/pdf' || doc.mime_type?.startsWith('image/')) && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenOrDownload(doc, true)}
                                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
                                    >
                                      Görüntüle
                                    </button>
                                  )}
                                  {doc && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenOrDownload(doc, false)}
                                      className="rounded-lg border border-[#003366] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#003366] hover:bg-blue-50"
                                    >
                                      İndir
                                    </button>
                                  )}
                                  {onOpenStudent && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenStudent(row.ogrenci_no)}
                                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                    >
                                      Form
                                    </button>
                                  )}
                                  {doc && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteDoc(doc)}
                                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                    >
                                      Sil
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Belge Duyurusu Oluştur / Düzenle Modalı */}
      {isModalOpen && (
        <div
          className="advisor-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0a1628]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-announcement-modal-title"
        >
          <div className="advisor-modal-panel flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_60px_rgba(10,22,40,0.18)]">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 id="doc-announcement-modal-title" className="text-base font-bold text-[#003366]">
                {editingAnnouncement
                  ? 'Duyuruyu Düzenle'
                  : formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL
                    ? 'Yeni Duyuru'
                    : 'Yeni Belge Duyurusu'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Kapat"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveAnnouncement} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {formError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              {!editingAnnouncement && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Duyuru Türü <span className="text-red-600">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormTypeId(ANNOUNCEMENT_TYPE_IDS.NORMAL)}
                      aria-pressed={formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL}
                      className={`flex h-9 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${
                        formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL
                          ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                      Duyuru
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormTypeId(ANNOUNCEMENT_TYPE_IDS.DOCUMENT)}
                      aria-pressed={formTypeId === ANNOUNCEMENT_TYPE_IDS.DOCUMENT}
                      className={`flex h-9 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${
                        formTypeId === ANNOUNCEMENT_TYPE_IDS.DOCUMENT
                          ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Belge Duyurusu
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Başlık <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={180}
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL ? 'Örn: Ders Kayıt Bilgilendirmesi' : 'Örn: Staj Başvuru Belgesi'}
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs outline-none focus:border-[#003366]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL ? (
                    <>Duyuru İçeriği <span className="text-red-600">*</span></>
                  ) : 'Açıklama'}
                </label>
                <textarea
                  rows={formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL ? 4 : 2}
                  maxLength={2000}
                  required={formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder={formTypeId === ANNOUNCEMENT_TYPE_IDS.NORMAL ? 'Öğrencilere iletmek istediğiniz duyuru metnini yazın' : 'Kısa not (opsiyonel)'}
                  className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#003366]"
                />
              </div>

              {formTypeId === ANNOUNCEMENT_TYPE_IDS.DOCUMENT && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      İzinli Dosya Türleri <span className="text-red-600">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={toggleAllFileTypes}
                        aria-pressed={allFileTypesSelected}
                        className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                          allFileTypesSelected
                            ? 'border-[#003366] bg-[#003366] text-white'
                            : 'border-slate-200 bg-slate-50 text-[#003366] hover:border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <span
                          className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[10px] ${
                            allFileTypesSelected
                              ? 'border-white bg-white text-[#003366]'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {allFileTypesSelected ? '✓' : ''}
                        </span>
                        <span className="truncate">Tümünü Seç</span>
                      </button>
                      {FILE_TYPE_GROUP_OPTIONS.map((opt) => {
                        const checked = formAllowedTypes.includes(opt.key);
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => toggleFormAllowedType(opt.key)}
                            aria-pressed={checked}
                            className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                              checked
                                ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366]'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border text-[10px] ${
                                checked
                                  ? 'border-[#003366] bg-[#003366] text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked ? '✓' : ''}
                            </span>
                            <span className="truncate">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Başlangıç <span className="text-red-600">*</span>
                      </label>
                      <DateTime24Input
                        required
                        value={formStart}
                        onChange={handleFormStartChange}
                        ariaLabel="Başlangıç"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Bitiş <span className="text-red-600">*</span>
                      </label>
                      <DateTime24Input
                        required
                        min={formStart}
                        value={formEnd}
                        onChange={setFormEnd}
                        ariaLabel="Bitiş"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Hedef Öğrenciler Seçimi */}
              {students.length > 0 && (
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Hedef Öğrenciler <span className="text-red-600">*</span>
                    </label>
                    <span className="rounded-md bg-[#FFF7D6] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#003366]">
                      {allFormTargetStudentsSelected
                        ? `Tüm Öğrenciler (${students.length})`
                        : `${formTargetStudentNos.length} / ${students.length} seçili`}
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/80 p-2">
                      <div className="relative min-w-[140px] flex-1">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                        <input
                          type="text"
                          value={formTargetSearch}
                          onChange={(e) => setFormTargetSearch(e.target.value)}
                          placeholder="Öğrenci ara..."
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs outline-none focus:border-[#003366]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={toggleAllFormTargetStudents}
                        className={`h-8 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                          allFormTargetStudentsSelected
                            ? 'border-[#003366] bg-[#003366] text-white'
                            : 'border-[#003366] bg-white text-[#003366] hover:bg-blue-50'
                        }`}
                      >
                        {allFormTargetStudentsSelected ? 'Seçimi Kaldır' : 'Tümünü Seç'}
                      </button>
                    </div>

                    <div className="max-h-36 divide-y divide-slate-100 overflow-y-auto">
                      {filteredFormTargetStudents.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">Eşleşen öğrenci bulunamadı.</p>
                      ) : (
                        filteredFormTargetStudents.map((std) => {
                          const checked = formTargetStudentNos.includes(std.ogrenci_no);
                          return (
                            <label
                              key={std.ogrenci_no}
                              className={`flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs transition-colors ${
                                checked ? 'bg-[#FFFDF5]' : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleFormTargetStudent(std.ogrenci_no)}
                                  className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                                />
                                <span className="truncate font-semibold text-slate-800">{std.ad_soyad}</span>
                              </div>
                              <span className="shrink-0 text-[11px] tabular-nums text-slate-500">{std.ogrenci_no}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="h-9 rounded-lg bg-[#003366] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#002244] disabled:opacity-50"
                >
                  {formSaving
                    ? 'Kaydediliyor...'
                    : editingAnnouncement
                      ? 'Kaydet'
                      : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
