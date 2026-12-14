import React, { useState, useEffect, useMemo } from 'react';
import { CalendarClock } from 'lucide-react';
import SelectField from './SelectField.jsx';
import {
  OFFICE_HOUR_DAYS,
  OFFICE_HOUR_DAY_LABELS,
  createOfficeHoursWorkbook,
  printOfficeHoursReport,
  sortOfficeHours,
  validateOfficeHoursSlots
} from './officeHoursExport.js';

function downloadBlob(buffer, fileName) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
}

export function AdvisorOfficeHoursPanel({
  token,
  apiBaseUrl,
  advisorName = '',
  advisorEmail = '',
  onClose
}) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchOfficeHours = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiBaseUrl}/advisors/me/office-hours`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Görüşme saatleri yüklenemedi.');
      }
      setSlots(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOfficeHours();
  }, []);

  const addSlot = () => {
    setError('');
    setSlots((prev) => [
      ...prev,
      {
        gun: 'PAZARTESI',
        baslangic_saati: '10:00',
        bitis_saati: '12:00',
        aciklama: ''
      }
    ]);
  };

  const updateSlot = (index, field, value) => {
    setError('');
    setSlots((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  };

  const removeSlot = (index) => {
    setError('');
    setSlots((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const validationError = validateOfficeHoursSlots(slots);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/advisors/me/office-hours`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ saatler: slots })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Görüşme saatleri kaydedilemedi.');
      }
      setSlots(data.data || []);
      setSuccessMsg('Görüşme saatleriniz başarıyla kaydedildi.');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const exportRows = useMemo(() => (
    sortOfficeHours(slots).map((slot) => ({
      ...slot,
      danisman_ad_soyad: advisorName,
      danisman_eposta: advisorEmail
    }))
  ), [slots, advisorName, advisorEmail]);

  const handlePrint = () => {
    setError('');
    try {
      printOfficeHoursReport({
        title: 'Danışman Görüşme Saatleri',
        subtitle: advisorName ? `${advisorName}${advisorEmail ? ` (${advisorEmail})` : ''}` : advisorEmail,
        rows: exportRows,
        includeAdvisorColumn: false
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    setError('');
    try {
      const buffer = await createOfficeHoursWorkbook(exportRows, 'Görüşme Saatlerim');
      downloadBlob(buffer, `danisman-gorusme-saatleri-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      setError(err.message || 'Excel çıktısı oluşturulamadı.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-[#003366] sm:text-lg">
            Danışman Görüşme Saatleri
          </h2>
          <p className="text-xs text-slate-600">
            Öğrencilerinize ayırdığınız haftalık görüşme saatlerini tanımlayıp güncelleyebilir, yazdırabilir veya Excel olarak indirebilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            disabled={slots.length === 0}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:opacity-50"
          >
            Yazdır / PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exporting || slots.length === 0}
            className="rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:opacity-50"
          >
            {exporting ? 'Hazırlanıyor...' : "Excel'e Aktar"}
          </button>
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

      {loading ? (
        <div className="flex flex-1 items-center justify-center py-12 text-xs text-slate-500">Görüşme saatleri yükleniyor...</div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {slots.length === 0 ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
                <CalendarClock className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">Henüz görüşme saati eklenmedi</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Yeni bir saat dilimi ekleyerek öğrencilerinizle görüşme zamanlarınızı paylaşabilirsiniz.
              </p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pr-1">
              {slots.map((slot, idx) => (
                <div
                  key={`slot-${idx}`}
                  className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Gün</label>
                    <SelectField
                      value={slot.gun || 'PAZARTESI'}
                      onChange={(e) => updateSlot(idx, 'gun', e.target.value)}
                      disabled={saving}
                    >
                      {OFFICE_HOUR_DAYS.map((day) => (
                        <option key={day.value} value={day.value}>{day.label}</option>
                      ))}
                    </SelectField>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Başlangıç</label>
                      <input
                        type="time"
                        required
                        value={slot.baslangic_saati || ''}
                        onChange={(e) => updateSlot(idx, 'baslangic_saati', e.target.value)}
                        disabled={saving}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-[#003366]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">Bitiş</label>
                      <input
                        type="time"
                        required
                        value={slot.bitis_saati || ''}
                        onChange={(e) => updateSlot(idx, 'bitis_saati', e.target.value)}
                        disabled={saving}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-[#003366]"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Açıklama (Opsiyonel)</label>
                    <input
                      type="text"
                      maxLength={255}
                      value={slot.aciklama || ''}
                      onChange={(e) => updateSlot(idx, 'aciklama', e.target.value)}
                      disabled={saving}
                      placeholder="Örn: Randevusuz açık görüşme"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-[#003366]"
                    />
                  </div>

                  <div className="flex justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => removeSlot(idx)}
                      disabled={saving}
                      aria-label="Görüşme saatini sil"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                    >
                      Sil
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={addSlot}
              disabled={saving || slots.length >= 30}
              className="rounded-lg border border-[#003366] bg-white px-3.5 py-2 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:opacity-50"
            >
              + Görüşme Saati Ekle
            </button>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#003366] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#002244] disabled:opacity-50"
            >
              {saving ? 'Kaydediliyor...' : 'Görüşme Saatlerini Kaydet'}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

export function DepartmentHeadOfficeHoursPanel({
  token,
  apiBaseUrl,
  departmentName = ''
}) {
  const [advisorsHours, setAdvisorsHours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [selectedAdvisorEmail, setSelectedAdvisorEmail] = useState('');
  const [advisorSearch, setAdvisorSearch] = useState('');

  const fetchDepartmentOfficeHours = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/office-hours`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Bölüm görüşme saatleri alınamadı.');
      }
      const list = data.data || [];
      setAdvisorsHours(list);
      if (list.length > 0 && !selectedAdvisorEmail) {
        const firstWithHours = list.find((adv) => (adv.saatler || []).length > 0) || list[0];
        setSelectedAdvisorEmail(firstWithHours.eposta);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartmentOfficeHours();
  }, []);

  const filteredAdvisors = useMemo(() => {
    const term = advisorSearch.trim().toLocaleLowerCase('tr-TR');
    if (!term) return advisorsHours;
    return advisorsHours.filter((adv) =>
      adv.ad_soyad?.toLocaleLowerCase('tr-TR').includes(term) ||
      adv.eposta?.toLocaleLowerCase('tr-TR').includes(term)
    );
  }, [advisorsHours, advisorSearch]);

  const selectedAdvisor = useMemo(
    () => advisorsHours.find((adv) => adv.eposta === selectedAdvisorEmail) || advisorsHours[0] || null,
    [advisorsHours, selectedAdvisorEmail]
  );

  const selectedAdvisorRows = useMemo(() => {
    if (!selectedAdvisor) return [];
    return sortOfficeHours(selectedAdvisor.saatler || []).map((slot) => ({
      ...slot,
      danisman_ad_soyad: selectedAdvisor.ad_soyad,
      danisman_eposta: selectedAdvisor.eposta
    }));
  }, [selectedAdvisor]);

  const allDepartmentRows = useMemo(() => {
    const rows = [];
    for (const adv of advisorsHours) {
      for (const slot of adv.saatler || []) {
        rows.push({
          ...slot,
          danisman_ad_soyad: adv.ad_soyad,
          danisman_eposta: adv.eposta
        });
      }
    }
    return sortOfficeHours(rows);
  }, [advisorsHours]);

  const advisorsWithHoursCount = useMemo(
    () => advisorsHours.filter((adv) => (adv.saatler || []).length > 0).length,
    [advisorsHours]
  );

  const handlePrintSelected = () => {
    if (!selectedAdvisor) return;
    setError('');
    try {
      printOfficeHoursReport({
        title: 'Danışman Görüşme Saatleri',
        subtitle: `${selectedAdvisor.ad_soyad}${departmentName ? ` · ${departmentName}` : ''}`,
        rows: selectedAdvisorRows,
        includeAdvisorColumn: false
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePrintAll = () => {
    setError('');
    try {
      printOfficeHoursReport({
        title: 'Bölüm Danışman Görüşme Saatleri',
        subtitle: departmentName || 'Tüm Danışmanlar',
        rows: allDepartmentRows,
        includeAdvisorColumn: true
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExportExcel = async (rows, fileName, sheetTitle) => {
    setExporting(true);
    setError('');
    try {
      const buffer = await createOfficeHoursWorkbook(rows, sheetTitle);
      downloadBlob(buffer, fileName);
    } catch (err) {
      setError(err.message || 'Excel çıktısı oluşturulamadı.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-[#003366]" />
        <p className="text-sm text-slate-500">Danışman görüşme saatleri yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Üst Özet & Tüm Bölüm Çıktı Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {advisorsWithHoursCount} / {advisorsHours.length} danışman görüşme saati tanımladı
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintAll}
            disabled={allDepartmentRows.length === 0}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:opacity-50"
          >
            Tüm Bölümü Yazdır ({allDepartmentRows.length})
          </button>
          <button
            type="button"
            onClick={() => handleExportExcel(
              allDepartmentRows,
              `bolum-gorusme-saatleri-${new Date().toISOString().slice(0, 10)}.xlsx`,
              'Bölüm Görüşme Saatleri'
            )}
            disabled={exporting || allDepartmentRows.length === 0}
            className="rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:opacity-50"
          >
            {exporting ? 'Hazırlanıyor...' : 'Tüm Bölüm Excel'}
          </button>
        </div>
      </div>

      {/* 2 Sütunlu Master-Detail: Sol Danışman Listesi, Sağ Seçili Hocanın Programı */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <aside className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 lg:col-span-4 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#003366]">
              Danışmanlar ({advisorsHours.length})
            </h3>
          </div>
          <input
            type="text"
            value={advisorSearch}
            onChange={(e) => setAdvisorSearch(e.target.value)}
            placeholder="Danışman ara..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#003366]"
          />
          <div className="space-y-1">
            {filteredAdvisors.map((adv) => {
              const active = adv.eposta === selectedAdvisor?.eposta;
              const count = (adv.saatler || []).length;
              return (
                <button
                  key={adv.eposta}
                  type="button"
                  onClick={() => setSelectedAdvisorEmail(adv.eposta)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors ${active
                    ? 'bg-[#FFF7D6] text-[#003366] shadow-sm'
                    : 'bg-white hover:bg-slate-100/70 text-slate-700'
                    }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{adv.ad_soyad}</div>
                    <div className="truncate text-[11px] text-slate-500">{adv.eposta}</div>
                  </div>
                  <span className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${count > 0
                    ? 'bg-white text-[#003366] border border-[#F2C94C]'
                    : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {count > 0 ? `${count} saat` : 'Yok'}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 space-y-4">
          {selectedAdvisor ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#003366]">{selectedAdvisor.ad_soyad}</h3>
                  <p className="text-xs text-slate-500">
                    {selectedAdvisor.eposta} · {selectedAdvisor.ogrenci_sayisi || 0} öğrenci
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrintSelected}
                    disabled={selectedAdvisorRows.length === 0}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:opacity-50"
                  >
                    Yazdır / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportExcel(
                      selectedAdvisorRows,
                      `gorusme-saatleri-${selectedAdvisor.eposta.split('@')[0]}.xlsx`,
                      'Görüşme Saatleri'
                    )}
                    disabled={exporting || selectedAdvisorRows.length === 0}
                    className="rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:opacity-50"
                  >
                    Excel
                  </button>
                </div>
              </div>

              {selectedAdvisorRows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-12 text-center text-xs text-slate-500">
                  <strong>{selectedAdvisor.ad_soyad}</strong> henüz haftalık görüşme saati tanımlamamıştır.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {OFFICE_HOUR_DAYS.map((day) => {
                    const daySlots = selectedAdvisorRows.filter((slot) => slot.gun === day.value);
                    if (daySlots.length === 0) return null;
                    return (
                      <div
                        key={day.value}
                        className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
                      >
                        <div className="mb-2 text-xs font-bold uppercase tracking-wide text-[#003366]">
                          {day.label}
                        </div>
                        <div className="space-y-1.5">
                          {daySlots.map((slot, idx) => (
                            <div
                              key={`${slot.gun}-${slot.baslangic_saati}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                            >
                              <span className="inline-flex rounded-full bg-[#FFF7D6] px-2.5 py-0.5 font-bold text-[#003366]">
                                {slot.baslangic_saati} – {slot.bitis_saati}
                              </span>
                              {slot.aciklama && (
                                <span className="text-slate-600">{slot.aciklama}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">
              Danışman kaydı bulunamadı.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
