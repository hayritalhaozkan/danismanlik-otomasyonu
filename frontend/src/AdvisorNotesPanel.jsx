import React, { useState, useEffect, useMemo } from 'react';
import { MessageSquareText } from 'lucide-react';
import SelectField from './SelectField.jsx';
import { createNotesCsv, createNotesWorkbook } from './studentNotesExport.js';

const NOTE_TYPE_LABELS = {
  GENEL: 'Genel',
  AKADEMIK: 'Akademik',
  BURSLAR: 'Burs',
  GORUSME: 'Görüşme'
};

export default function AdvisorNotesPanel({
  token,
  apiBaseUrl,
  students = [],
  initialSelectedStudentNos = [],
  onClose,
  onOpenStudent
}) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  // Toplu not için seçili öğrenciler
  const [targetStudentNos, setTargetStudentNos] = useState(() => [...initialSelectedStudentNos]);
  const [studentSearch, setStudentSearch] = useState('');
  const [noteType, setNoteType] = useState('GENEL');
  const [noteContent, setNoteContent] = useState('');
  const [editingNote, setEditingNote] = useState(null);

  // Not listesi filtreleri & dışa aktarma
  const [filterStudentNo, setFilterStudentNo] = useState('ALL');
  const [filterNoteType, setFilterNoteType] = useState('ALL');
  const [exportFormat, setExportFormat] = useState('xlsx');

  const studentsByNo = useMemo(
    () => new Map(students.map((s) => [s.ogrenci_no, s])),
    [students]
  );

  const fetchAllNotes = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/advisors/me/notes`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notları alınamadı.');
      }
      setNotes(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllNotes();
  }, []);

  const filteredTargetStudents = useMemo(() => {
    const term = studentSearch.trim().toLocaleLowerCase('tr-TR');
    if (!term) return students;
    return students.filter((s) =>
      s.ad_soyad?.toLocaleLowerCase('tr-TR').includes(term) ||
      s.ogrenci_no?.toLocaleLowerCase('tr-TR').includes(term)
    );
  }, [students, studentSearch]);

  const toggleTargetStudent = (studentNo) => {
    setTargetStudentNos((current) =>
      current.includes(studentNo)
        ? current.filter((no) => no !== studentNo)
        : [...current, studentNo]
    );
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!noteContent.trim()) return;
    setSaving(true);
    setError(null);
    setSuccessMsg('');

    try {
      if (editingNote) {
        const res = await fetch(
          `${apiBaseUrl}/advisors/me/students/${encodeURIComponent(editingNote.ogrenci_no)}/notes/${editingNote.id}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ not_turu: noteType, icerik: noteContent })
          }
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Danışman notu güncellenemedi.');
        }
        setNotes((current) => current.map((n) => (n.id === data.data.id ? data.data : n)));
        setEditingNote(null);
        setNoteContent('');
        setNoteType('GENEL');
        setSuccessMsg('Not güncellendi.');
      } else {
        if (targetStudentNos.length === 0) {
          throw new Error('Not eklemek için en az bir öğrenci seçmelisiniz.');
        }
        const res = await fetch(`${apiBaseUrl}/advisors/me/notes/bulk`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            ogrenci_nolar: targetStudentNos,
            not_turu: noteType,
            icerik: noteContent
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Danışman notu kaydedilemedi.');
        }
        setNotes((current) => [...(data.data || []), ...current]);
        setNoteContent('');
        setNoteType('GENEL');
        setSuccessMsg(`${targetStudentNos.length} öğrenci için not kaydedildi.`);
      }
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (note) => {
    if (!window.confirm('Bu danışman notunu silmek istiyor musunuz?')) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `${apiBaseUrl}/advisors/me/students/${encodeURIComponent(note.ogrenci_no)}/notes/${note.id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notu silinemedi.');
      }
      setNotes((current) => current.filter((n) => n.id !== note.id));
      if (editingNote?.id === note.id) {
        setEditingNote(null);
        setNoteContent('');
        setNoteType('GENEL');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const visibleNotes = useMemo(() => {
    return notes.filter((n) => {
      if (filterStudentNo !== 'ALL' && n.ogrenci_no !== filterStudentNo) return false;
      if (filterNoteType !== 'ALL' && n.not_turu !== filterNoteType) return false;
      return true;
    });
  }, [notes, filterStudentNo, filterNoteType]);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const fileContent = exportFormat === 'csv'
        ? createNotesCsv(visibleNotes, studentsByNo)
        : await createNotesWorkbook(visibleNotes, studentsByNo);
      const mimeType = exportFormat === 'csv'
        ? 'text/csv;charset=utf-8'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const blob = new Blob([fileContent], { type: mimeType });
      const fileUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = fileUrl;
      link.download = `danisman-notlari-${new Date().toISOString().slice(0, 10)}.${exportFormat}`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setError(err.message || 'Notlar dışa aktarılamadı.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-[#003366] sm:text-lg">
            Danışman Notları & Toplu Not Alma
          </h2>
          <p className="text-xs text-slate-600">
            Tek bir öğrenci veya birden fazla öğrenci seçerek not ekleyebilir, geçmiş danışman notlarını yazar bilgisiyle görüntüleyebilirsiniz.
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

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          {successMsg}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12 lg:grid-rows-1">
        {/* Sol: Not Ekleme / Toplu Öğrenci Seçimi */}
        <form
          onSubmit={handleSave}
          className="flex min-h-0 flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5 lg:overflow-y-auto"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#003366]">
              {editingNote ? 'Notu Düzenle' : 'Yeni Not Ekle'}
            </h3>
            {!editingNote && (
              <span className="rounded-full bg-[#FFF7D6] px-2.5 py-0.5 text-xs font-bold text-[#6B5300]">
                {targetStudentNos.length} öğrenci seçili
              </span>
            )}
          </div>

          {!editingNote ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Öğrenci ara..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#003366]"
                />
                <button
                  type="button"
                  onClick={() => setTargetStudentNos(students.map((s) => s.ogrenci_no))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#003366] hover:bg-slate-50"
                >
                  Tümü
                </button>
                {targetStudentNos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTargetStudentNos([])}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:text-red-700"
                  >
                    Temizle
                  </button>
                )}
              </div>

              <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                {filteredTargetStudents.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-slate-500">Eşleşen öğrenci bulunamadı.</p>
                ) : filteredTargetStudents.map((std) => {
                  const checked = targetStudentNos.includes(std.ogrenci_no);
                  return (
                    <label
                      key={std.ogrenci_no}
                      className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs transition-colors ${checked ? 'bg-[#FFF7D6]/60' : 'hover:bg-slate-50'}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTargetStudent(std.ogrenci_no)}
                        className="h-4 w-4 rounded border-slate-300 accent-[#B08A00]"
                      />
                      <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{std.ad_soyad}</span>
                      <span className="shrink-0 text-[11px] text-slate-500">{std.ogrenci_no}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-[#003366]">
              <strong>{studentsByNo.get(editingNote.ogrenci_no)?.ad_soyad || editingNote.ogrenci_no}</strong> öğrencisine ait not düzenleniyor.
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Not Türü</label>
            <SelectField
              value={noteType}
              onChange={(e) => setNoteType(e.target.value)}
              disabled={saving}
            >
              <option value="GENEL">Genel</option>
              <option value="AKADEMIK">Akademik</option>
              <option value="BURSLAR">Burs</option>
              <option value="GORUSME">Görüşme</option>
            </SelectField>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Not İçeriği</label>
            <textarea
              required
              maxLength={5000}
              rows={4}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              disabled={saving}
              placeholder="Öğrenci(ler) hakkında danışman notunu yazın. Bu notları öğrenciler göremez."
              className="block w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#003366]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving || !noteContent.trim() || (!editingNote && targetStudentNos.length === 0)}
              className="flex-1 rounded-lg bg-[#003366] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? 'Kaydediliyor...'
                : editingNote
                  ? 'Notu Güncelle'
                  : targetStudentNos.length > 1
                    ? `${targetStudentNos.length} Öğrenciye Not Ekle`
                    : 'Notu Kaydet'}
            </button>
            {editingNote && (
              <button
                type="button"
                onClick={() => {
                  setEditingNote(null);
                  setNoteContent('');
                  setNoteType('GENEL');
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Vazgeç
              </button>
            )}
          </div>
        </form>

        {/* Sağ: Tüm Notlar Listesi & Filtre */}
        <div className="flex min-h-[320px] min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:min-h-0 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <SelectField
                value={filterStudentNo}
                onChange={(e) => setFilterStudentNo(e.target.value)}
                className="min-w-[160px]"
              >
                <option value="ALL">Tüm öğrenciler ({notes.length})</option>
                {students.map((s) => (
                  <option key={s.ogrenci_no} value={s.ogrenci_no}>
                    {s.ad_soyad} ({s.ogrenci_no})
                  </option>
                ))}
              </SelectField>

              <SelectField
                value={filterNoteType}
                onChange={(e) => setFilterNoteType(e.target.value)}
                className="min-w-[120px]"
              >
                <option value="ALL">Tüm türler</option>
                <option value="GENEL">Genel</option>
                <option value="AKADEMIK">Akademik</option>
                <option value="BURSLAR">Burs</option>
                <option value="GORUSME">Görüşme</option>
              </SelectField>
            </div>

            <div className="flex items-center gap-1.5">
              <SelectField
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value)}
                className="app-select--compact"
              >
                <option value="xlsx">Excel</option>
                <option value="csv">CSV</option>
              </SelectField>
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting || visibleNotes.length === 0}
                className="rounded-lg border border-[#003366] px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:opacity-50"
              >
                {exporting ? 'Hazırlanıyor...' : 'Dışa Aktar'}
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-500">Notlar yükleniyor...</div>
          ) : visibleNotes.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <MessageSquareText className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">Görüntülenecek danışman notu yok</p>
              <p className="mt-1 text-xs text-slate-500">Farklı bir öğrenci veya not türü seçebilirsiniz.</p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {visibleNotes.map((note) => {
                const student = studentsByNo.get(note.ogrenci_no);
                return (
                  <article
                    key={note.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#003366]">
                          {student?.ad_soyad || note.ogrenci_no}
                        </span>
                        <span className="text-[11px] text-slate-500">({note.ogrenci_no})</span>
                        <span className="rounded-full bg-[#FFF7D6] px-2 py-0.5 text-[11px] font-semibold text-[#6B5300]">
                          {NOTE_TYPE_LABELS[note.not_turu] || note.not_turu}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {note.olusturulma_tarihi ? new Date(note.olusturulma_tarihi).toLocaleString('tr-TR') : ''}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm text-slate-800">{note.icerik}</p>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                      <span className="text-[11px] text-slate-500">
                        Yazan: <strong className="text-slate-700">{note.yazan_danisman_ad_soyad}</strong>
                        {note.guncelleyen_danisman_ad_soyad && (
                          <> · Güncelleyen: <strong className="text-slate-700">{note.guncelleyen_danisman_ad_soyad}</strong></>
                        )}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {onOpenStudent && (
                          <button
                            type="button"
                            onClick={() => onOpenStudent(note.ogrenci_no)}
                            className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#003366] hover:bg-blue-50"
                          >
                            Formu aç
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            setEditingNote(note);
                            setNoteType(note.not_turu);
                            setNoteContent(note.icerik);
                          }}
                          className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDelete(note)}
                          className="rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                        >
                          Sil
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
