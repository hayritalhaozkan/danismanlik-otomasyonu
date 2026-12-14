import React, { useState, useEffect, useMemo, useRef } from 'react';
import { FileText } from 'lucide-react';
import SelectField from './SelectField.jsx';
import { OFFICE_HOUR_DAY_LABELS } from './officeHoursExport.js';

export const DOCUMENT_TYPE_OPTIONS = [
  { value: 'TRANSKRIPT', label: 'Transkript / Not Belgesi' },
  { value: 'SAGLIK_ENGEL', label: 'Sağlık / Engel Raporu' },
  { value: 'BURS_GELIR', label: 'Burs / Gelir Belgesi' },
  { value: 'DILEKCE', label: 'Dilekçe / Başvuru' },
  { value: 'DIGER', label: 'Diğer' }
];

const DOCUMENT_TYPE_LABELS = Object.fromEntries(
  DOCUMENT_TYPE_OPTIONS.map((opt) => [opt.value, opt.label])
);

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function getInitials(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toLocaleUpperCase('tr-TR') || 'D';
}

async function fetchDocumentBlob({ apiBaseUrl, endpointPath, token }) {
  const res = await fetch(`${apiBaseUrl}${endpointPath}`, {
    headers: { Authorization: `Bearer ${token}` }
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
  return res.blob();
}

export function StudentAdvisorHub({
  token,
  apiBaseUrl,
  studentData,
  officeHours = [],
  officeHoursLoading = false
}) {
  const [documents, setDocuments] = useState([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const fileInputRef = useRef(null);

  const fetchMyDocuments = async () => {
    setDocsLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiBaseUrl}/students/me/documents`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Belgeler yüklenemedi.');
      }
      setDocuments(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setDocsLoading(false);
    }
  };

  useEffect(() => {
    fetchMyDocuments();
  }, []);

  const handleFileChange = (e) => {
    setError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setError('Yalnızca PDF, JPG, PNG, WEBP veya Word (DOC/DOCX) dosyaları yüklenebilir.');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('Dosya boyutu en fazla 5 MB olabilir.');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Lütfen göndermek istediğiniz belge dosyasını seçiniz.');
      return;
    }

    setUploading(true);
    setError('');
    setSuccessMsg('');

    try {
      const base64Content = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Dosya okunamadı.'));
        reader.readAsDataURL(selectedFile);
      });

      const res = await fetch(`${apiBaseUrl}/students/me/documents`, {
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
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Belge gönderilemedi.');
      }

      setDocuments((prev) => [data.data, ...prev]);
      setDescription('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSuccessMsg('Belgeniz akademik danışmanınıza başarıyla gönderildi.');
      setTimeout(() => setSuccessMsg(''), 4500);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleOpenOrDownload = async (doc, inline = false) => {
    setError('');
    try {
      const blob = await fetchDocumentBlob({
        apiBaseUrl,
        endpointPath: `/students/me/documents/${doc.id}/download${inline ? '?inline=1' : ''}`,
        token
      });
      const url = window.URL.createObjectURL(blob);
      if (inline) {
        window.open(url, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = doc.dosya_adi || 'belge';
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`"${doc.dosya_adi}" belgesini silmek istiyor musunuz?`)) return;
    setError('');
    try {
      const res = await fetch(`${apiBaseUrl}/students/me/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Belge silinemedi.');
      }
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
    } catch (err) {
      setError(err.message);
    }
  };

  const advisorName = studentData?.danisman || 'Atanmış danışman bilgisi yok';
  const advisorEmail = studentData?.danisman_eposta || '';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Üst Satır: Danışman Bilgileri + Görüşme Saatleri */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Danışman Bilgileri */}
        <section className="rounded-xl border border-l-4 border-slate-200 border-l-[#003366] bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FFF7D6] text-base font-bold text-[#003366]">
              {getInitials(advisorName)}
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#003366]">
                Akademik Danışmanınız
              </span>
              <h2 className="mt-1 truncate text-base font-bold text-[#003366] sm:text-lg">
                {advisorName}
              </h2>
              <p className="text-xs text-slate-500">
                {studentData?.fakulte || 'Teknoloji Fakültesi'}
                {studentData?.bolum ? ` · ${studentData.bolum}` : ''}
              </p>
            </div>
          </div>

          <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="font-medium text-slate-500">Kurumsal E-posta</dt>
              <dd className="truncate font-semibold text-slate-800">
                {advisorEmail ? (
                  <a
                    href={`mailto:${advisorEmail}`}
                    className="text-[#003366] hover:underline"
                  >
                    {advisorEmail}
                  </a>
                ) : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-medium text-slate-500">Öğrenci Numaranız</dt>
              <dd className="font-semibold text-slate-800">{studentData?.ogrenci_no || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-medium text-slate-500">Sınıf / Öğretim</dt>
              <dd className="font-semibold text-slate-800">
                {studentData?.sinif ? `${studentData.sinif}. Sınıf` : '—'}
                {studentData?.ogretim_turu ? ` · ${studentData.ogretim_turu}` : ''}
              </dd>
            </div>
          </dl>
        </section>

        {/* Danışman Görüşme Saatleri */}
        <section className="rounded-xl border border-l-4 border-slate-200 border-l-[#F2C94C] bg-white p-4 shadow-sm sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div>
              <h2 className="text-sm font-bold text-[#003366] sm:text-base">
                Danışman Görüşme Saatleri
              </h2>
              <p className="text-xs text-slate-500">
                Danışmanınızın haftalık öğrenci görüşme gün ve saatleri
              </p>
            </div>
            {officeHours.length > 0 && (
              <span className="rounded-full bg-[#FFF7D6] px-2.5 py-0.5 text-[11px] font-bold text-[#6B5300]">
                {officeHours.length} saat dilimi
              </span>
            )}
          </div>

          {officeHoursLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">Görüşme saatleri yükleniyor...</div>
          ) : officeHours.length === 0 ? (
            <div className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
              Danışmanınız henüz haftalık görüşme saati tanımlamamıştır.
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {officeHours.map((slot) => (
                <div
                  key={`${slot.id || slot.gun}-${slot.baslangic_saati}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-[82px] font-bold text-[#003366]">
                      {OFFICE_HOUR_DAY_LABELS[slot.gun] || slot.gun}
                    </span>
                    <span className="rounded-full bg-[#FFF7D6] px-2.5 py-0.5 font-bold text-[#003366]">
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

      {/* Alt Bölüm: Danışmana Belge Gönderme & Gönderilen Belgeler */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 space-y-4">
        <div className="border-b-2 border-[#F2C94C] pb-2">
          <h2 className="text-base font-bold text-[#003366] sm:text-lg">
            Danışmana Belge Gönderme
          </h2>
          <p className="text-xs text-slate-500">
            Yüklediğiniz belgeler doğrudan akademik danışmanınız ({advisorName}) ile paylaşılır.
          </p>
        </div>

        {successMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
            {successMsg}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Sol: Belge Yükleme Formu */}
          <form
            onSubmit={handleUpload}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5"
          >
            <h3 className="text-sm font-bold text-[#003366]">Yeni Belge Yükle</h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Açıklama (Opsiyonel)</label>
              <input
                type="text"
                maxLength={255}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={uploading}
                placeholder="Örn: 2026 Bahar dönemi transkript / sağlık raporu"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#003366]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Dosya Seçin <span className="font-normal text-slate-500">(PDF, JPG, PNG, DOC/DOCX · Maks. 5 MB)</span>
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,application/pdf,image/jpeg,image/png,image/webp,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                disabled={uploading}
                className="block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-[#003366] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#002244]"
              />
              {selectedFile && (
                <p className="mt-1 text-[11px] font-medium text-slate-600">
                  Seçili dosya: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={uploading || !selectedFile || !advisorEmail}
              className="w-full rounded-lg bg-[#003366] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? 'Gönderiliyor...' : 'Belgeyi Danışmana Gönder'}
            </button>
          </form>

          {/* Sağ: Gönderilen Belgeler Listesi */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#003366]">
                Gönderdiğiniz Belgeler ({documents.length})
              </h3>
            </div>

            {docsLoading ? (
              <div className="py-10 text-center text-xs text-slate-500">Belgeler yükleniyor...</div>
            ) : documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-10 text-center text-xs text-slate-500">
                Henüz danışmanınıza gönderdiğiniz bir belge bulunmuyor.
              </div>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <article
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="truncate font-bold text-slate-900">{doc.dosya_adi}</div>
                      {doc.aciklama && (
                        <p className="text-slate-600">{doc.aciklama}</p>
                      )}
                      <div className="text-[11px] text-slate-500">
                        {formatFileSize(doc.dosya_boyutu)} · {doc.olusturulma_tarihi ? new Date(doc.olusturulma_tarihi).toLocaleString('tr-TR') : ''}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {(doc.mime_type === 'application/pdf' || doc.mime_type?.startsWith('image/')) && (
                        <button
                          type="button"
                          onClick={() => handleOpenOrDownload(doc, true)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
                        >
                          Görüntüle
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenOrDownload(doc, false)}
                        className="rounded-lg border border-[#003366] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#003366] hover:bg-blue-50"
                      >
                        İndir
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(doc)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        Sil
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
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
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [studentFilter, setStudentFilter] = useState('ALL');

  const fetchDocuments = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiBaseUrl}/advisors/me/documents`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Öğrenci belgeleri alınamadı.');
      }
      setDocuments(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const visibleDocuments = useMemo(() => (
    documents.filter((doc) => (
      studentFilter === 'ALL' || doc.ogrenci_no === studentFilter
    ))
  ), [documents, studentFilter]);

  const handleOpenOrDownload = async (doc, inline = false) => {
    setError('');
    try {
      const blob = await fetchDocumentBlob({
        apiBaseUrl,
        endpointPath: `/advisors/me/documents/${doc.id}/download${inline ? '?inline=1' : ''}`,
        token
      });
      const url = window.URL.createObjectURL(blob);
      if (inline) {
        window.open(url, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = doc.dosya_adi || 'belge';
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`"${doc.dosya_adi}" belgesini silmek istiyor musunuz?`)) return;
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
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-[#003366] sm:text-lg">
            Öğrencilerden Gelen Belgeler
          </h2>
          <p className="text-xs text-slate-600">
            Danışmanlığınızdaki öğrencilerin sistem üzerinden gönderdiği belgeleri görüntüleyebilir ve indirebilirsiniz.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
          >
            ← Panele Dön
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <SelectField
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
          className="min-w-[200px]"
        >
          <option value="ALL">Tüm Öğrenciler ({documents.length})</option>
          {students.map((std) => (
            <option key={std.ogrenci_no} value={std.ogrenci_no}>
              {std.ad_soyad} ({std.ogrenci_no})
            </option>
          ))}
        </SelectField>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-500">Belgeler yükleniyor...</div>
      ) : visibleDocuments.length === 0 ? (
        <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700">Gönderilmiş belge bulunamadı</p>
          <p className="mt-1 text-xs text-slate-500">Farklı bir öğrenci seçebilir veya daha sonra yeniden kontrol edebilirsiniz.</p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Öğrenci</th>
                <th className="px-4 py-2.5">Belge</th>
                <th className="px-4 py-2.5">Tarih / Boyut</th>
                <th className="px-4 py-2.5 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {visibleDocuments.map((doc) => (
                <tr key={doc.id} className="hover:bg-[#FFFCF1]">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900">{doc.ogrenci_ad_soyad}</div>
                    <div className="text-[11px] text-slate-500">{doc.ogrenci_no}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-[#003366]">{doc.dosya_adi}</div>
                    {doc.aciklama && <div className="text-[11px] text-slate-500">{doc.aciklama}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    <div>{doc.olusturulma_tarihi ? new Date(doc.olusturulma_tarihi).toLocaleString('tr-TR') : '—'}</div>
                    <div className="text-[11px] text-slate-400">{formatFileSize(doc.dosya_boyutu)}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {(doc.mime_type === 'application/pdf' || doc.mime_type?.startsWith('image/')) && (
                        <button
                          type="button"
                          onClick={() => handleOpenOrDownload(doc, true)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
                        >
                          Görüntüle
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenOrDownload(doc, false)}
                        className="rounded-lg border border-[#003366] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#003366] hover:bg-blue-50"
                      >
                        İndir
                      </button>
                      {onOpenStudent && (
                        <button
                          type="button"
                          onClick={() => onOpenStudent(doc.ogrenci_no)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Form
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(doc)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
