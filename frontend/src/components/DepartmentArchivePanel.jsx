import React, { useState, useEffect, useCallback } from 'react';
import {
  Archive,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Printer,
  Search,
  StickyNote,
  X
} from 'lucide-react';
import { formatDateTime24 } from '../Time24Inputs.jsx';
import { useToast } from '../ToastContext.jsx';
import { createSingleStudentWorkbook } from '../studentListExport.js';
import { formatCurrencyDisplay } from '../currencyFormat.js';
import { handleStudentFormPrint } from '../utils/studentFormHelpers.js';
import { generateArchivePdfZipBlob, generateStudentPdfBlob } from '../utils/studentPdfExport.js';
import StudentPrintDocument from './StudentPrintDocument.jsx';
import { FieldVersionTimelineList } from './StudentInfoDetailView.jsx';

export default function DepartmentArchivePanel({
  token,
  apiBaseUrl,
  departmentName = '',
  criteria
}) {
  const toast = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Detay modalı durumu
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailTab, setDetailTab] = useState('form');
  const [exportingPdfs, setExportingPdfs] = useState(false);
  const [exportProgress, setExportProgress] = useState(null);
  const [exportingSinglePdf, setExportingSinglePdf] = useState(false);

  const fetchArchive = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) {
        params.set('q', searchTerm.trim());
      }

      const qs = params.toString();
      const res = await fetch(`${apiBaseUrl}/department-head/archive${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Arşiv listesi alınamadı.');
      }
      setStudents(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, token, searchTerm]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchArchive();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [fetchArchive]);

  const handleOpenDetail = async (studentNo) => {
    setDetailLoading(true);
    setDetailTab('form');
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/archive/${encodeURIComponent(studentNo)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Arşiv detayı alınamadı.');
      }
      setSelectedDetail(data.data);
    } catch (err) {
      toast.showError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDownloadDocument = async (studentNo, doc) => {
    try {
      const res = await fetch(
        `${apiBaseUrl}/department-head/archive/${encodeURIComponent(studentNo)}/documents/${doc.id}/download`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) {
        throw new Error('Belge indirilemedi.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.dosya_adi || 'belge';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.showError(err.message);
    }
  };

  const handleExportAllPdfs = async () => {
    setExportingPdfs(true);
    setExportProgress(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) {
        params.set('q', searchTerm.trim());
      }
      const qs = params.toString();
      const res = await fetch(`${apiBaseUrl}/department-head/archive/export-pdf-data${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Arşiv kayıtları alınamadı.');
      }
      const items = data.data || [];
      if (items.length === 0) {
        throw new Error('İndirilecek arşiv kaydı bulunamadı.');
      }

      const zipBlob = await generateArchivePdfZipBlob(items, (current, total) => {
        setExportProgress({ current, total });
      });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ogrenci_arsivi_pdf_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      toast.showSuccess(`${items.length} öğrencinin PDF dosyası indirildi.`);
    } catch (err) {
      toast.showError(err.message || 'PDF arşivi oluşturulamadı.');
    } finally {
      setExportingPdfs(false);
      setExportProgress(null);
    }
  };

  const handleExportSinglePdf = async (student, notes = []) => {
    setExportingSinglePdf(true);
    try {
      const pdfBlob = await generateStudentPdfBlob(student, notes);
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      const fileBase = [student.ogrenci_no, student.ad_soyad].filter(Boolean).join(' ').trim() || 'ogrenci';
      link.download = `${fileBase}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      toast.showSuccess('Öğrenci PDF dosyası indirildi.');
    } catch (err) {
      toast.showError('PDF dosyası oluşturulamadı.');
    } finally {
      setExportingSinglePdf(false);
    }
  };

  const handleExportExcel = async (student, notes = []) => {
    try {
      const buffer = await createSingleStudentWorkbook(student, criteria, notes);
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `arsiv_${student.ogrenci_no || 'ogrenci'}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      toast.showSuccess('Excel dosyası indirildi.');
    } catch (err) {
      toast.showError('Excel dosyası oluşturulamadı.');
    }
  };

  return (
    <div className="archive-print-root space-y-4">
      {/* Üst Filtre Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
            <Archive className="h-5 w-5" />
            Öğrenci Arşivi ({students.length})
            {departmentName && (
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#003366]">
                {departmentName}
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-600">
            Aktif öğrenci listesinde artık yer almayan bölüm öğrencileri otomatik arşive alınır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Ad, no veya danışman ara..."
              className="w-52 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#003366] focus:bg-white"
            />
          </div>

          <button
            type="button"
            disabled={exportingPdfs || students.length === 0}
            onClick={handleExportAllPdfs}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#003366] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exportingPdfs
              ? exportProgress
                ? `PDF Hazırlanıyor (${exportProgress.current}/${exportProgress.total})...`
                : 'PDF Hazırlanıyor...'
              : 'Tümünü İndir (PDF)'}
          </button>
        </div>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#003366]" />
          <p className="text-xs text-slate-500">Arşiv kayıtları yükleniyor...</p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-center space-y-2">
          <p className="text-xs font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={fetchArchive}
            className="rounded-lg bg-[#003366] px-3.5 py-1.5 text-xs font-semibold text-white"
          >
            Tekrar Dene
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Öğrenci</th>
                <th className="px-4 py-2.5">Bölüm / Sınıf</th>
                <th className="px-4 py-2.5">Son Danışman</th>
                <th className="px-4 py-2.5">Arşiv Bilgisi</th>
                <th className="px-4 py-2.5">Kayıtlar</th>
                <th className="px-4 py-2.5 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {students.map((std) => (
                <tr key={std.ogrenci_no} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900">{std.ad_soyad || '—'}</div>
                    <div className="text-[11px] text-slate-500">{std.ogrenci_no}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-800">{std.bolum || '—'}</div>
                    <div className="text-[11px] text-slate-500">
                      {std.sinif ? `${std.sinif}. Sınıf` : '—'} · GANO: {std.gano ?? '—'}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="text-slate-700">{std.danisman_ad_soyad || '—'}</div>
                    <div className="text-[11px] text-slate-500">{std.danisman_eposta || ''}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-[#003366]">
                      Otomatik
                    </span>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {std.arsivlenme_tarihi ? formatDateTime24(std.arsivlenme_tarihi) : '—'}
                    </div>
                    {std.arsiv_nedeni && (
                      <div className="max-w-[220px] truncate text-[10px] text-slate-500" title={std.arsiv_nedeni}>
                        {std.arsiv_nedeni}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        std.form_var_mi ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}>
                        Form: {std.form_var_mi ? 'Var' : 'Yok'}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        Not: {std.not_sayisi || 0}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(std.ogrenci_no)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
                    >
                      İncele
                    </button>
                  </td>
                </tr>
              ))}
              {students.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-10 text-center text-slate-500">
                    Seçili filtrelerde arşivlenmiş öğrenci kaydı bulunmuyor.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Arşiv Detay Modalı */}
      {(detailLoading || selectedDetail) && (
        <div className="advisor-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0a1628]/45 p-3">
          <div className="advisor-modal-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_60px_rgba(10,22,40,0.18)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-[#003366] px-5 py-3.5 text-white">
              <div>
                <h3 className="text-sm font-bold sm:text-base">
                  {selectedDetail?.student?.ad_soyad || 'Arşiv Kaydı'} ({selectedDetail?.student?.ogrenci_no || '...'})
                </h3>
                {selectedDetail?.archiveMeta && (
                  <p className="text-[11px] text-blue-100">
                    {selectedDetail.archiveMeta.arsiv_kaynagi === 'MANUEL' ? 'Manuel Arşiv' : 'Otomatik Arşiv'}
                    {selectedDetail.archiveMeta.arsivlenme_tarihi
                      ? ` · ${formatDateTime24(selectedDetail.archiveMeta.arsivlenme_tarihi)}`
                      : ''}
                    {selectedDetail.archiveMeta.arsivleyen_ad_soyad
                      ? ` · ${selectedDetail.archiveMeta.arsivleyen_ad_soyad}`
                      : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10 hover:text-white"
                aria-label="Kapat"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading ? (
              <div className="flex items-center justify-center py-20">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#003366]" />
              </div>
            ) : selectedDetail && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
                  <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 text-xs font-semibold">
                    {(() => {
                      const flatHistory = Object.values(selectedDetail.formHistory || selectedDetail.student?.form_history || {})
                        .flat()
                        .sort((a, b) => new Date(b.degistirme_tarihi || 0).getTime() - new Date(a.degistirme_tarihi || 0).getTime());
                      return [
                        { id: 'form', label: 'Öğrenci & Form Bilgileri', Icon: FileText },
                        { id: 'notes', label: `Danışman Notları (${selectedDetail.notes.length})`, Icon: StickyNote },
                        { id: 'history', label: `Değişiklik Geçmişi (${flatHistory.length})`, Icon: History }
                      ];
                    })().map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setDetailTab(id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                          detailTab === id ? 'bg-white text-[#003366] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={exportingSinglePdf}
                      onClick={() => handleExportSinglePdf(selectedDetail.student, selectedDetail.notes)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#003366] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#002244] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {exportingSinglePdf ? 'Hazırlanıyor...' : 'PDF İndir'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStudentFormPrint(selectedDetail.student)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#003366] hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Yazdır
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportExcel(selectedDetail.student, selectedDetail.notes)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Excel
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {selectedDetail.archiveMeta?.arsiv_nedeni && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                      <strong>Arşiv Nedeni:</strong> {selectedDetail.archiveMeta.arsiv_nedeni}
                    </div>
                  )}

                  {detailTab === 'form' && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                      {[
                        ['Fakülte', selectedDetail.student.fakulte],
                        ['Bölüm', selectedDetail.student.bolum],
                        ['Sınıf / GANO', `${selectedDetail.student.sinif ?? '—'}. Sınıf · ${selectedDetail.student.gano ?? '—'}`],
                        ['Öğrenim Durumu', selectedDetail.student.ogrenim_durumu],
                        ['Son Danışman', selectedDetail.student.danisman],
                        ['T.C. Kimlik No', selectedDetail.student.tc_kimlik_no],
                        ['Cep Tel', selectedDetail.student.cep_tel],
                        ['E-Posta', selectedDetail.student.eposta],
                        ['Kan Grubu', selectedDetail.student.kan_grubu],
                        ['İkamet Türü', selectedDetail.student.ikamet_turu],
                        ['Aile İli', selectedDetail.student.aile_ili],
                        ['Aile Aylık Geliri', selectedDetail.student.aile_aylik_gelir ? `${formatCurrencyDisplay(selectedDetail.student.aile_aylik_gelir)} TL` : '—'],
                        ['Burs Durumu', selectedDetail.student.burs_aliyor_mu],
                        ['Öğrenim Kredisi', selectedDetail.student.ogrenim_kredisi_aliyor_mu],
                        ['Engel Durumu', selectedDetail.student.engel_durumu]
                      ].map(([label, val]) => (
                        <div key={label} className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                          <div className="text-[11px] text-slate-500">{label}</div>
                          <div className="mt-0.5 font-semibold text-slate-800">{val || '—'}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {detailTab === 'notes' && (
                    <div className="space-y-2.5">
                      {selectedDetail.notes.length === 0 ? (
                        <p className="py-8 text-center text-xs text-slate-500">Bu öğrenciye ait geçmiş danışman notu bulunmuyor.</p>
                      ) : selectedDetail.notes.map((note) => (
                        <div key={note.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 font-bold text-[#003366]">
                              {note.not_turu}
                            </span>
                            <span>
                              {note.yazan_danisman_ad_soyad} · {formatDateTime24(note.olusturulma_tarihi)}
                            </span>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-slate-800">{note.icerik}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {detailTab === 'history' && (() => {
                    const flatHistory = Object.values(selectedDetail.formHistory || selectedDetail.student?.form_history || {})
                      .flat();
                    return flatHistory.length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-500">
                        Bu öğrenciye ait form değişiklik geçmişi bulunmuyor.
                      </p>
                    ) : (
                      <FieldVersionTimelineList entries={flatHistory} />
                    );
                  })()}
                </div>

                {/* Yazdırma için TF-ÖİŞL-13 + Danışman Notları şablonu */}
                <StudentPrintDocument formData={selectedDetail.student} notes={selectedDetail.notes} />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
