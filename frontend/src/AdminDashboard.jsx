import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Archive,
  Award,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Globe,
  Menu,
  UsersRound,
  X
} from 'lucide-react';
import { formatDateTime24 } from './Time24Inputs.jsx';
import { useToast } from './ToastContext.jsx';
import {
  DEFAULT_SCHOLARSHIP_CRITERIA,
  calculateScholarshipScore,
  mergeScholarshipCriteria
} from './scholarshipScoring.js';
import {
  formatCurrencyDisplay,
  formatCurrencyInput,
  parseCurrencyAmount
} from './currencyFormat.js';
import { DepartmentHeadOfficeHoursPanel } from './OfficeHoursPanel.jsx';
import DepartmentArchivePanel from './components/DepartmentArchivePanel.jsx';
import SystemApiSettingsPanel from './components/SystemApiSettingsPanel.jsx';
import StudentInfoDetailView from './components/StudentInfoDetailView.jsx';
import StudentPrintDocument from './components/StudentPrintDocument.jsx';
import { handleStudentFormPrint } from './utils/studentFormHelpers.js';
import { createSingleStudentWorkbook } from './studentListExport.js';

export function ScholarshipCriteriaPanel({
  criteria,
  editable = false,
  saving = false,
  saveMessage = '',
  errorMessage = '',
  meta = null,
  onSave,
  onReset,
  onClose
}) {
  const [draft, setDraft] = useState(() => mergeScholarshipCriteria(criteria));

  useEffect(() => {
    setDraft(mergeScholarshipCriteria(criteria));
  }, [criteria]);

  const updateRoot = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value === '' ? '' : Number(value) }));
  };

  const updateSection = (section, key, value) => {
    setDraft((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value === '' ? '' : Number(value)
      }
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave?.(mergeScholarshipCriteria(draft));
  };

  const renderNumberField = (label, value, onChange, suffix = 'Puan') => {
    const isCurrency = suffix === 'TL';
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        {editable ? (
          <div className="flex items-center gap-1.5">
            {isCurrency ? (
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={formatCurrencyInput(value)}
                onChange={(e) => {
                  const parsed = parseCurrencyAmount(e.target.value);
                  onChange(parsed === '' ? '' : String(parsed));
                }}
                placeholder="22.104"
                className="w-24 rounded border border-slate-300 bg-white px-2 py-1 text-right text-xs font-bold text-[#003366] outline-none focus:border-[#003366]"
              />
            ) : (
              <input
                type="number"
                min="0"
                value={value === '' ? '' : value}
                onChange={(e) => onChange(e.target.value)}
                className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right text-xs font-bold text-[#003366] outline-none focus:border-[#003366]"
              />
            )}
            <span className="text-[11px] text-slate-500">{suffix}</span>
          </div>
        ) : (
          <strong className="whitespace-nowrap text-xs font-bold text-[#003366]">
            {isCurrency ? formatCurrencyDisplay(value) : value} {suffix}
          </strong>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-[#003366] sm:text-lg">
            Burs Değerlendirme Kriterleri ve Puanlama Sistemi
          </h2>
          <p className="text-xs text-slate-600">
            {editable
              ? 'Tüm ağırlıkları, asgari ücret bazını ve öncelikli grup ek puanını düzenleyebilirsiniz. Kaydedildiğinde tüm öğrenci puanları anında güncellenir.'
              : 'Güncel burs puanlama kriterleri ve ağırlıkları (salt okunur).'}
          </p>
          {meta?.guncelleyen_ad_soyad && (
            <p className="mt-1 text-[11px] text-slate-500">
              Son güncelleme: {meta.guncelleyen_ad_soyad} · {formatDateTime24(meta.guncellenme_tarihi)}
            </p>
          )}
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

      {/* Temel Parametre: Net Asgari Ücret & Öncelikli Grup */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#003366]">Temel Gelir Referansı</h3>
          {renderNumberField(
            'Net Asgari Ücret (Kişi başı gelir oranı için)',
            draft.net_asgari_ucret,
            (v) => updateRoot('net_asgari_ucret', v),
            'TL'
          )}
        </div>

        <div className="rounded-xl border border-[#F2C94C] bg-[#FFFDF5] p-3.5 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B5300]">
            Öncelikli Gruplar (Şehit/Gazi, Yetiştirme Yurdu, %40+ Engelli)
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {renderNumberField(
              'Öncelikli Grup Ek Puanı',
              draft.oncelikli_grup.ek_puan,
              (v) => updateSection('oncelikli_grup', 'ek_puan', v),
              'Puan'
            )}
            {renderNumberField(
              'Engel Oranı Eşiği',
              draft.oncelikli_grup.engel_orani_esik,
              (v) => updateSection('oncelikli_grup', 'engel_orani_esik', v),
              '%'
            )}
          </div>
        </div>
      </div>

      {/* 6 Değerlendirme Kategorisi */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-[#003366]">A. Ekonomik Durum (Kişi Başı Gelir / Asgari Ücret)</h3>
            <span className="text-[11px] font-semibold text-slate-500">Maks. {draft.ekonomik.maks_puan} Puan</span>
          </div>
          {renderNumberField('Kategori Tavan Puanı', draft.ekonomik.maks_puan, (v) => updateSection('ekonomik', 'maks_puan', v))}
          {renderNumberField('Asgari ücretin %25’inden az', draft.ekonomik.esik_25, (v) => updateSection('ekonomik', 'esik_25', v))}
          {renderNumberField('Asgari ücretin %25 – %40’ı arası', draft.ekonomik.esik_40, (v) => updateSection('ekonomik', 'esik_40', v))}
          {renderNumberField('Asgari ücretin %41 – %60’ı arası', draft.ekonomik.esik_60, (v) => updateSection('ekonomik', 'esik_60', v))}
          {renderNumberField('Asgari ücretin %61 – %80’i arası', draft.ekonomik.esik_80, (v) => updateSection('ekonomik', 'esik_80', v))}
          {renderNumberField('Asgari ücretin %80’inden fazla', draft.ekonomik.ustu, (v) => updateSection('ekonomik', 'ustu', v))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-[#003366]">B. Aile ve Sosyal Durum</h3>
            <span className="text-[11px] font-semibold text-slate-500">Maks. {draft.aile.maks_puan} Puan</span>
          </div>
          {renderNumberField('Kategori Tavan Puanı', draft.aile.maks_puan, (v) => updateSection('aile', 'maks_puan', v))}
          {renderNumberField('Anne ve baba vefat / Yetiştirme yurdu', draft.aile.ikisi_vefat_veya_yurt, (v) => updateSection('aile', 'ikisi_vefat_veya_yurt', v))}
          {renderNumberField('Anne veya babadan biri vefat', draft.aile.biri_vefat, (v) => updateSection('aile', 'biri_vefat', v))}
          {renderNumberField('Anne-baba boşanmış / ayrı', draft.aile.bosanmis_ayri, (v) => updateSection('aile', 'bosanmis_ayri', v))}
          {renderNumberField('Ailede engelli birey bulunması', draft.aile.ailede_engelli, (v) => updateSection('aile', 'ailede_engelli', v))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-[#003366]">C. Barınma ve İkamet Durumu</h3>
            <span className="text-[11px] font-semibold text-slate-500">Maks. {draft.barinma.maks_puan} Puan</span>
          </div>
          {renderNumberField('Kategori Tavan Puanı', draft.barinma.maks_puan, (v) => updateSection('barinma', 'maks_puan', v))}
          {renderNumberField('Ailesi kirada oturuyor', draft.barinma.aile_kira, (v) => updateSection('barinma', 'aile_kira', v))}
          {renderNumberField('Öğrenci özel yurt / öğrenci evi', draft.barinma.ogrenci_ozel_yurt_ev, (v) => updateSection('barinma', 'ogrenci_ozel_yurt_ev', v))}
          {renderNumberField('Öğrenci KYK / Devlet yurdu', draft.barinma.ogrenci_kyk, (v) => updateSection('barinma', 'ogrenci_kyk', v))}
          {renderNumberField('Öğrenci ailesinin yanında', draft.barinma.ogrenci_ailesiyle, (v) => updateSection('barinma', 'ogrenci_ailesiyle', v))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-[#003366]">D. Okuyan Kardeş Sayısı</h3>
            <span className="text-[11px] font-semibold text-slate-500">Maks. {draft.kardes.maks_puan} Puan</span>
          </div>
          {renderNumberField('Kategori Tavan Puanı', draft.kardes.maks_puan, (v) => updateSection('kardes', 'maks_puan', v))}
          {renderNumberField('Üniversitede okuyan kardeş başı', draft.kardes.uni_kardes_basi, (v) => updateSection('kardes', 'uni_kardes_basi', v))}
          {renderNumberField('Üniversite kardeş üst sınırı', draft.kardes.uni_maks, (v) => updateSection('kardes', 'uni_maks', v))}
          {renderNumberField('İlköğretim / lise kardeş başı', draft.kardes.ilk_lise_kardes_basi, (v) => updateSection('kardes', 'ilk_lise_kardes_basi', v))}
          {renderNumberField('İlköğretim / lise kardeş üst sınırı', draft.kardes.ilk_lise_maks, (v) => updateSection('kardes', 'ilk_lise_maks', v))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-[#003366]">E. Öğrencinin Gelir ve Burs Durumu</h3>
            <span className="text-[11px] font-semibold text-slate-500">Maks. {draft.gelir_burs.maks_puan} Puan</span>
          </div>
          {renderNumberField('Kategori Tavan Puanı', draft.gelir_burs.maks_puan, (v) => updateSection('gelir_burs', 'maks_puan', v))}
          {renderNumberField('Burs almıyor ve çalışmıyor', draft.gelir_burs.burs_yok_calismiyor, (v) => updateSection('gelir_burs', 'burs_yok_calismiyor', v))}
          {renderNumberField('Sadece KYK öğrenim kredisi alıyor', draft.gelir_burs.sadece_kredi, (v) => updateSection('gelir_burs', 'sadece_kredi', v))}
          {renderNumberField('Karşılıksız burs alıyor', draft.gelir_burs.karsiliksiz_burs, (v) => updateSection('gelir_burs', 'karsiliksiz_burs', v))}
          {renderNumberField('Çalışıyor', draft.gelir_burs.calisiyor, (v) => updateSection('gelir_burs', 'calisiyor', v))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <h3 className="text-xs font-bold text-[#003366]">F. Akademik Başarı (GANO)</h3>
            <span className="text-[11px] font-semibold text-slate-500">Maks. {draft.akademik.maks_puan} Puan</span>
          </div>
          {renderNumberField('Kategori Tavan Puanı', draft.akademik.maks_puan, (v) => updateSection('akademik', 'maks_puan', v))}
          {renderNumberField('GANO 3.00 – 4.00 (veya 1. Sınıf)', draft.akademik.gano_300_veya_sinif1, (v) => updateSection('akademik', 'gano_300_veya_sinif1', v))}
          {renderNumberField('GANO 2.50 – 2.99 arası', draft.akademik.gano_250, (v) => updateSection('akademik', 'gano_250', v))}
          {renderNumberField('GANO 2.00 – 2.49 arası', draft.akademik.gano_200, (v) => updateSection('akademik', 'gano_200', v))}
          {renderNumberField('GANO 2.00 altı', draft.akademik.gano_alti, (v) => updateSection('akademik', 'gano_alti', v))}
        </div>
      </div>

      {editable && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              const resetVal = structuredClone(DEFAULT_SCHOLARSHIP_CRITERIA);
              setDraft(resetVal);
              onReset?.(resetVal);
            }}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Varsayılana Sıfırla
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#003366] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#002244] disabled:opacity-50"
          >
            {saving ? 'Kaydediliyor...' : 'Kriterleri Kaydet'}
          </button>
        </div>
      )}
    </form>
  );
}

export function AdvisorScholarshipRankingView({
  students = [],
  criteria,
  meta = null,
  onClose,
  onOpenStudent,
  onExport
}) {
  const [subTab, setSubTab] = useState('ranking');
  const [onlyPriority, setOnlyPriority] = useState(false);
  const [minScore, setMinScore] = useState('');

  const rankedStudents = useMemo(() => {
    const scored = students.map((student) => ({
      student,
      score: calculateScholarshipScore(student, criteria)
    }));
    const minNum = minScore === '' ? null : Number(minScore);
    return scored
      .filter(({ score }) => {
        if (onlyPriority && score.oncelikli_nedenler.length === 0) return false;
        if (minNum !== null && Number.isFinite(minNum) && score.toplam < minNum) return false;
        return true;
      })
      .sort((a, b) => {
        if (b.score.toplam !== a.score.toplam) return b.score.toplam - a.score.toplam;
        return (Number(b.student.gano) || 0) - (Number(a.student.gano) || 0);
      });
  }, [students, criteria, onlyPriority, minScore]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-[#003366] sm:text-lg">
            Burs Değerlendirme & Puan Sıralaması
          </h2>
          <p className="text-xs text-slate-600">
            Danışmanlığınızdaki öğrenciler güncel burs puanlama kriterlerine göre yüksekten düşüğe sıralanır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSubTab('ranking')}
              className={`rounded-md px-3 py-1.5 transition-colors ${subTab === 'ranking'
                ? 'bg-white text-[#003366] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Puan Sıralaması ({rankedStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('criteria')}
              className={`rounded-md px-3 py-1.5 transition-colors ${subTab === 'criteria'
                ? 'bg-white text-[#003366] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Puanlama Kriterleri
            </button>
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
      </div>

      {subTab === 'criteria' ? (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ScholarshipCriteriaPanel
            criteria={criteria}
            editable={false}
            meta={meta}
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-slate-700">
                <span>Min. Puan:</span>
                <input
                  type="number"
                  min="0"
                  max="150"
                  value={minScore}
                  onChange={(e) => setMinScore(e.target.value)}
                  placeholder="Örn. 70"
                  className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyPriority}
                  onChange={(e) => setOnlyPriority(e.target.checked)}
                  className="rounded border-slate-300 text-[#003366] focus:ring-[#003366]"
                />
                <span>Sadece öncelikli gruplar</span>
              </label>
            </div>

            {onExport && (
              <button
                type="button"
                onClick={() => onExport(rankedStudents.map((r) => r.student))}
                disabled={rankedStudents.length === 0}
                className="rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:opacity-50"
              >
                Sıralamayı Excel&apos;e Aktar ({rankedStudents.length})
              </button>
            )}
          </div>

          {rankedStudents.length === 0 ? (
            <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
                <Award className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-700">Gösterilecek öğrenci yok</p>
              <p className="mt-1 text-xs text-slate-500">Filtreleri değiştirdiğinizde burs sıralaması burada görüntülenir.</p>
            </div>
          ) : (
          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 w-14">Sıra</th>
                  <th className="px-3 py-2.5">Öğrenci</th>
                  <th className="px-3 py-2.5 text-center">Ekonomik</th>
                  <th className="px-3 py-2.5 text-center">Aile</th>
                  <th className="px-3 py-2.5 text-center">Barınma</th>
                  <th className="px-3 py-2.5 text-center">Kardeş</th>
                  <th className="px-3 py-2.5 text-center">Burs/İş</th>
                  <th className="px-3 py-2.5 text-center">GANO</th>
                  <th className="px-3 py-2.5">Öncelikli</th>
                  <th className="px-3 py-2.5 text-right">Toplam</th>
                  <th className="px-3 py-2.5 text-right">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rankedStudents.map(({ student, score }, index) => (
                  <tr key={student.ogrenci_no} className="hover:bg-[#FFFCF1]">
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${index < 3 ? 'bg-[#F2C94C] text-[#003366]' : 'bg-slate-100 text-slate-600'}`}>
                        {index + 1}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{student.ad_soyad}</div>
                      <div className="text-[11px] text-slate-500">
                        {student.ogrenci_no} · {student.sinif}. Sınıf · GANO: {student.gano ?? '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800">{score.detay.ekonomik}</td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800">{score.detay.aile}</td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800">{score.detay.barinma}</td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800">{score.detay.kardes}</td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800">{score.detay.gelir_burs}</td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800">{score.detay.akademik}</td>
                    <td className="px-3 py-2.5">
                      {score.oncelikli_nedenler.length > 0 ? (
                        <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          +{score.oncelikli_ek_puan} ({score.oncelikli_nedenler.join(', ')})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="inline-flex rounded-full bg-[#FFF7D6] px-2.5 py-1 text-xs font-bold text-[#003366]">
                        {score.toplam} Puan
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {onOpenStudent && (
                        <button
                          type="button"
                          onClick={() => onOpenStudent(student.ogrenci_no)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#003366] hover:border-[#F2C94C] hover:bg-[#FFF7D6]"
                        >
                          Formu aç
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </div>
      )}
    </div>
  );
}

function getAdvisorKey(advisor) {
  return advisor?.eposta || advisor?.danisman_sicil || advisor?.sicil_no || '';
}

export default function DepartmentHeadDashboard({
  token,
  apiBaseUrl,
  departmentName = '',
  criteria,
  criteriaMeta,
  onCriteriaUpdated
}) {
  const [activeTab, setActiveTab] = useState('advisors');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [advisors, setAdvisors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedAdvisorKey, setSelectedAdvisorKey] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const studentTableRef = useRef(null);
  const [savingCriteria, setSavingCriteria] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [exportingStudent, setExportingStudent] = useState(false);
  const toast = useToast();

  const handleExportSingleStudent = async (student) => {
    if (!student) return;
    setExportingStudent(true);
    try {
      const workbookBuffer = await createSingleStudentWorkbook(student);
      const blob = new Blob([workbookBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const fileUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = fileUrl;
      link.download = `ogrenci-${student.ogrenci_no || 'bilgi-formu'}.xlsx`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      toast.showError(err.message || 'Excel dosyası oluşturulamadı.');
    } finally {
      setExportingStudent(false);
    }
  };

  const fetchAdvisors = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/advisors`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman listesi alınamadı.');
      }
      setAdvisors(data.data || []);
      if (data.data?.length > 0 && !selectedAdvisorKey) {
        setSelectedAdvisorKey(getAdvisorKey(data.data[0]));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdvisors();
  }, []);

  const handleSaveCriteria = async (newCriteria) => {
    setSavingCriteria(true);
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/scholarship-criteria`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(newCriteria)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Burs kriterleri kaydedilemedi.');
      }
      onCriteriaUpdated?.(data.data, data.meta);
      toast.showSuccess('Burs değerlendirme kriterleri başarıyla güncellendi.');
    } catch (err) {
      toast.showError(err.message);
    } finally {
      setSavingCriteria(false);
    }
  };

  const selectedAdvisor = useMemo(
    () => advisors.find((a) => getAdvisorKey(a) === selectedAdvisorKey) || advisors[0] || null,
    [advisors, selectedAdvisorKey]
  );

  const visibleStudents = useMemo(() => {
    const list = selectedAdvisor?.ogrenciler || [];
    const term = searchTerm.trim().toLocaleLowerCase('tr-TR');
    const filtered = !term
      ? list
      : list.filter((s) =>
        s.ad_soyad?.toLocaleLowerCase('tr-TR').includes(term) ||
        s.ogrenci_no?.toLocaleLowerCase('tr-TR').includes(term)
      );
    return [...filtered].sort(
      (a, b) => calculateScholarshipScore(b, criteria).toplam - calculateScholarshipScore(a, criteria).toplam
    );
  }, [selectedAdvisor, searchTerm, criteria]);

  const studentsPerPage = 20;
  const studentPageCount = Math.max(1, Math.ceil(visibleStudents.length / studentsPerPage));
  const currentStudentPage = Math.min(studentPage, studentPageCount);
  const paginatedStudents = visibleStudents.slice(
    (currentStudentPage - 1) * studentsPerPage,
    currentStudentPage * studentsPerPage
  );
  const firstStudentIndex = visibleStudents.length === 0
    ? 0
    : (currentStudentPage - 1) * studentsPerPage + 1;
  const lastStudentIndex = Math.min(currentStudentPage * studentsPerPage, visibleStudents.length);

  useEffect(() => {
    setStudentPage(1);
  }, [visibleStudents]);

  const changeStudentPage = (nextPage) => {
    setStudentPage(nextPage);
    studentTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const totalStudentsCount = useMemo(
    () => advisors.reduce((sum, adv) => sum + (adv.ogrenciler?.length || 0), 0),
    [advisors]
  );

  return (
    <div className="student-portal-container flex h-full min-h-0 w-full min-w-0 flex-1 items-stretch overflow-hidden">
      {selectedStudent && (
        <StudentPrintDocument formData={selectedStudent} />
      )}
      {isMobileSidebarOpen && (
        <button
          type="button"
          aria-label="Menüyü kapat"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 top-[76px] z-20 bg-slate-950/35 backdrop-blur-[1px] lg:hidden"
        />
      )}
      <aside
        id="department-head-sidebar"
        className={`fixed left-0 top-[76px] z-30 flex h-[calc(100dvh-76px)] w-[min(84vw,280px)] flex-col overflow-y-auto border-r border-slate-200 bg-white p-3 shadow-xl transition-[transform,width] duration-200 ease-out lg:static lg:h-full lg:shrink-0 lg:shadow-none ${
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

        <nav aria-label="Bölüm başkanı paneli" className="mt-2 flex flex-col gap-1.5 pb-1">
          {[
            { id: 'advisors', label: 'Danışmanlar', Icon: UsersRound },
            { id: 'criteria', label: 'Burs Puanlama Kriterleri', Icon: Award },
            { id: 'office_hours', label: 'Görüşme Saatleri', Icon: CalendarClock },
            { id: 'archive', label: 'Öğrenci Arşivi', Icon: Archive },
            { id: 'api_settings', label: 'API Ayarları', Icon: Globe }
          ].map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                title={isSidebarCollapsed ? label : undefined}
                onClick={() => {
                  setSelectedStudent(null);
                  setActiveTab(id);
                  setIsMobileSidebarOpen(false);
                }}
                className={`group flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C] focus-visible:ring-offset-2 ${
                  isSidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                } ${
                  isActive
                    ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366] shadow-sm'
                    : 'border-transparent bg-white text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-[#003366]'
                }`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isActive ? 'bg-white text-[#003366]' : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-[#003366]'
                }`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className={`min-w-0 flex-1 truncate ${isSidebarCollapsed ? 'lg:hidden' : ''}`}>{label}</span>
              </button>
            );
          })}
        </nav>
        </div>
      </aside>

      <div className={`flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain ${selectedStudent ? 'p-3 sm:p-4' : 'p-4 sm:p-6 lg:p-8'}`}>
        <div className="mb-3 flex items-center justify-between gap-3 lg:hidden">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-expanded={isMobileSidebarOpen}
            aria-controls="department-head-sidebar"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#003366] shadow-sm transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C]"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            Menü
          </button>
          <span className="truncate text-xs font-semibold text-slate-500">
            {activeTab === 'advisors' ? 'Danışmanlar'
              : activeTab === 'criteria' ? 'Burs Puanlama Kriterleri'
                : activeTab === 'office_hours' ? 'Görüşme Saatleri'
                  : activeTab === 'archive' ? 'Öğrenci Arşivi'
                    : 'API Ayarları'}
          </span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 sm:gap-5">

      {activeTab === 'api_settings' ? (
        <section className="flex-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <SystemApiSettingsPanel
            token={token}
            apiBaseUrl={apiBaseUrl}
            onApiUrlChanged={fetchAdvisors}
          />
        </section>
      ) : activeTab === 'archive' ? (
        <section className="flex-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <DepartmentArchivePanel
            token={token}
            apiBaseUrl={apiBaseUrl}
            departmentName={departmentName}
            criteria={criteria}
          />
        </section>
      ) : activeTab === 'office_hours' ? (
        <section className="flex-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <DepartmentHeadOfficeHoursPanel
            token={token}
            apiBaseUrl={apiBaseUrl}
            departmentName={departmentName}
          />
        </section>
      ) : activeTab === 'criteria' ? (
        <section className="flex-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <ScholarshipCriteriaPanel
            criteria={criteria}
            editable
            saving={savingCriteria}
            meta={criteriaMeta}
            onSave={handleSaveCriteria}
            onReset={handleSaveCriteria}
          />
        </section>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-[#003366]" />
          <p className="text-sm text-slate-500">Danışmanlar ve öğrenci verileri yükleniyor...</p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={fetchAdvisors}
            className="rounded-lg bg-[#003366] px-4 py-2 text-xs font-semibold text-white"
          >
            Tekrar Dene
          </button>
        </div>
      ) : selectedStudent ? (
        <StudentInfoDetailView
          student={selectedStudent}
          scholarshipCriteria={criteria}
          exporting={exportingStudent}
          advisorName={selectedAdvisor?.ad_soyad || selectedAdvisor?.danisman || ''}
          onBack={() => setSelectedStudent(null)}
          onExportExcel={() => handleExportSingleStudent(selectedStudent)}
          onPrint={() => handleStudentFormPrint(selectedStudent)}
        />
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Sol: Danışman Listesi */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:col-span-4">
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 px-2 pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[#003366]">
                Danışmanlar
              </h2>
              <span className="text-[11px] font-medium tabular-nums text-slate-500">
                {advisors.length} danışman · {totalStudentsCount} öğrenci
              </span>
            </div>
            <div className="space-y-1">
              {advisors.map((adv) => {
                const key = getAdvisorKey(adv);
                const active = key === getAdvisorKey(selectedAdvisor);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedAdvisorKey(key)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors ${active
                      ? 'bg-[#FFF7D6] text-[#003366]'
                      : 'hover:bg-slate-50 text-slate-700'
                      }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{adv.ad_soyad || adv.danisman}</div>
                      <div className="truncate text-[11px] text-slate-500">
                        {adv.eposta || '—'}
                      </div>
                    </div>
                    <span className="ml-2 shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-[#003366] border border-slate-200">
                      {adv.ogrenciler?.length || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Sağ: Seçili Danışmanın Öğrencileri */}
          <section ref={studentTableRef} className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
              <div>
                <h2 className="text-sm font-bold text-[#003366]">
                  {selectedAdvisor?.ad_soyad || selectedAdvisor?.danisman || 'Danışman'} — Bağlı Öğrenciler
                </h2>
                <p className="text-xs text-slate-500">
                  Öğrenciler güncel burs puanına göre yüksekten düşüğe sıralıdır (salt görüntüleme).
                </p>
              </div>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Öğrenci adı veya no ara..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-[#003366] focus:bg-white sm:w-56"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Öğrenci</th>
                    <th className="px-4 py-2.5">Sınıf / GANO</th>
                    <th className="px-4 py-2.5">İkamet / Burs</th>
                    <th className="px-4 py-2.5 text-right">Burs Puanı</th>
                    <th className="px-4 py-2.5 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedStudents.map((std) => {
                    const score = calculateScholarshipScore(std, criteria);
                    return (
                      <tr key={std.ogrenci_no} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{std.ad_soyad}</div>
                          <div className="text-[11px] text-slate-500">{std.ogrenci_no}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-800">{std.sinif}. Sınıf</div>
                          <div className="text-[11px] text-slate-500">GANO: {std.gano ?? '—'}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-slate-700">{std.ikamet_turu || '—'}</div>
                          <div className="text-[11px] text-slate-500">
                            Burs: {std.burs_aliyor_mu || 'HAYIR'} · Gelir: {std.aile_aylik_gelir ? `${formatCurrencyDisplay(std.aile_aylik_gelir)} TL` : '—'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7D6] px-2.5 py-1 text-xs font-bold text-[#003366]">
                            {score.toplam} Puan
                          </span>
                          {score.oncelikli_nedenler.length > 0 && (
                            <div className="mt-0.5 text-[10px] font-semibold text-amber-700">
                              +{score.oncelikli_ek_puan} Öncelikli ({score.oncelikli_nedenler.join(', ')})
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedStudent(std)}
                            className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:border-[#003366] hover:bg-blue-50/60"
                          >
                            Formu Aç
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {visibleStudents.length === 0 && (
                    <tr>
                      <td colSpan="5" className="px-4 py-8 text-center text-slate-500">
                        Gösterilecek öğrenci bulunamadı.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
              <span>
                {visibleStudents.length === 0
                  ? `0 / ${selectedAdvisor?.ogrenciler?.length || 0} öğrenci gösteriliyor`
                  : `${firstStudentIndex}–${lastStudentIndex} / ${visibleStudents.length} öğrenci gösteriliyor`}
              </span>
              {studentPageCount > 1 && (
                <nav aria-label="Danışman öğrencileri sayfaları" className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Önceki öğrenci sayfası"
                    onClick={() => changeStudentPage(Math.max(1, currentStudentPage - 1))}
                    disabled={currentStudentPage === 1}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Önceki
                  </button>
                  <span className="whitespace-nowrap font-medium text-slate-600">
                    Sayfa {currentStudentPage} / {studentPageCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Sonraki öğrenci sayfası"
                    onClick={() => changeStudentPage(Math.min(studentPageCount, currentStudentPage + 1))}
                    disabled={currentStudentPage === studentPageCount}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Sonraki
                  </button>
                </nav>
              )}
            </div>
          </section>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
