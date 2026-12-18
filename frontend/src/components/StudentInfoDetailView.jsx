import React, { useMemo, useState } from 'react';
import { ArrowLeft, FileSpreadsheet, History, Printer, User, X } from 'lucide-react';
import { calculateScholarshipScore } from '../scholarshipScoring.js';
import { formatCurrencyDisplay } from '../currencyFormat.js';
import { calculateTotalSiblings } from '../utils/studentFormHelpers.js';
import { formatDateTime24 } from '../Time24Inputs.jsx';

export const FORM_FIELD_LABELS = {
  tc_kimlik_no: 'T.C. Kimlik No',
  ogretim_turu: 'Öğretim Türü',
  cep_tel: 'Cep Telefonu',
  eposta: 'E-Posta',
  foto: 'Fotoğraf',
  dogum_ulke: 'Doğum Ülkesi',
  dogum_yeri: 'Doğum Yeri',
  dogum_tarihi: 'Doğum Tarihi',
  onceki_mezun_okul: 'Önceki Mezun Okul',
  aile_ulke: 'Aile Ülkesi',
  aile_ili: 'Aile İli',
  aile_adres: 'Aile Ev Adresi',
  aile_telefon: 'Aile Telefonu',
  kan_grubu: 'Kan Grubu',
  ikamet_turu: 'İkamet Türü',
  ikamet_diger_aciklama: 'İkamet Açıklaması',
  adres: 'Konya İkamet Adresi',
  engel_durumu: 'Engel Durumu',
  engel_belgesi_var_mi: 'Engel Belgesi',
  engel_orani: 'Engel Oranı',
  engel_aciklama: 'Engel Açıklaması',
  kronik_hastalik_durumu: 'Kronik Hastalık',
  kronik_hastalik_aciklama: 'Kronik Hastalık Açıklaması',
  sehit_gazi_cocugu: 'Şehit / Gazi Çocuğu',
  yetistirme_yurdu: 'Yetiştirme Yurdu',
  anne_ad_soyad: 'Anne Adı Soyadı',
  anne_cep_tel: 'Anne Cep Telefonu',
  anne_meslek: 'Anne Mesleği',
  anne_sosyal_guvence: 'Anne Sosyal Güvence',
  anne_isyeri: 'Anne İş Yeri',
  anne_aylik_gelir: 'Anne Aylık Gelir',
  anne_ogrenim_durumu: 'Anne Öğrenim Durumu',
  anne_hayatta: 'Anne Hayatta Olma Durumu',
  anne_vefat_yili: 'Anne Vefat Yılı',
  baba_ad_soyad: 'Baba Adı Soyadı',
  baba_cep_tel: 'Baba Cep Telefonu',
  baba_meslek: 'Baba Mesleği',
  baba_sosyal_guvence: 'Baba Sosyal Güvence',
  baba_isyeri: 'Baba İş Yeri',
  baba_aylik_gelir: 'Baba Aylık Gelir',
  baba_ogrenim_durumu: 'Baba Öğrenim Durumu',
  baba_hayatta: 'Baba Hayatta Olma Durumu',
  baba_vefat_yili: 'Baba Vefat Yılı',
  anne_baba_birlikte_mi: 'Anne-Baba Durumu',
  ailede_engelli_birey: 'Ailede Engelli Birey',
  ailede_engelli_aciklama: 'Ailede Engelli Açıklaması',
  aile_aylik_gelir: 'Aile Aylık Geliri',
  aile_oturdugu_ev: 'Oturduğu Ev',
  aile_mulkleri: 'Mülkler',
  kardes_okul_oncesi_ilkogretim: 'İlk / Ortaokul Kardeş',
  kardes_lise: 'Lise Kardeş',
  kardes_uni_kent_ici: 'Üniversite (Kent İçi) Kardeş',
  kardes_uni_kent_disi: 'Üniversite (Kent Dışı) Kardeş',
  burs_aliyor_mu: 'Burs Durumu',
  burs_miktari: 'Burs Miktarı',
  burslar: 'Burs Detayları',
  ogrenim_kredisi_aliyor_mu: 'Öğrenim Kredisi',
  ogrenim_kredisi_miktari: 'Öğrenim Kredisi Miktarı',
  calisiyor_musunuz: 'Çalışma Durumu',
  calisma_gelir_miktari: 'Çalışma Geliri'
};

const CURRENCY_FIELDS = new Set([
  'anne_aylik_gelir',
  'baba_aylik_gelir',
  'aile_aylik_gelir',
  'burs_miktari',
  'ogrenim_kredisi_miktari',
  'calisma_gelir_miktari'
]);

export function formatHistoryValue(fieldKey, value) {
  if (value === null || value === undefined || value === '') {
    return 'Boş';
  }
  if (fieldKey === 'foto') {
    return value ? 'Fotoğraf yüklü' : 'Fotoğraf yok';
  }
  if (fieldKey === 'burslar' && Array.isArray(value)) {
    if (value.length === 0) return 'Boş';
    return value
      .map((item) => `${item.kurum || 'Burs'}: ${formatCurrencyDisplay(item.miktar)} TL`)
      .join(', ');
  }
  if (CURRENCY_FIELDS.has(fieldKey)) {
    return `${formatCurrencyDisplay(value)} TL`;
  }
  if (fieldKey === 'engel_orani') {
    return `%${value}`;
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

export function buildFieldVersionTimeline(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return [];

  const grouped = new Map();
  for (const entry of entries) {
    const key = entry.alan_adi;
    if (!key) continue;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(entry);
  }

  const sections = [];
  for (const [fieldKey, fieldEntries] of grouped.entries()) {
    const sorted = [...fieldEntries].sort((a, b) => {
      const timeDiff = new Date(b.degistirme_tarihi || 0).getTime() - new Date(a.degistirme_tarihi || 0).getTime();
      if (timeDiff !== 0) return timeDiff;
      return Number(b.id || 0) - Number(a.id || 0);
    });

    const versions = sorted.map((item, idx) => ({
      id: item.id || `${fieldKey}-${idx}`,
      value: item.yeni_deger,
      date: item.degistirme_tarihi || null,
      isCurrent: idx === 0,
      isInitial: false
    }));

    const oldest = sorted[sorted.length - 1];
    versions.push({
      id: `${fieldKey}-initial`,
      value: oldest.eski_deger,
      date: null,
      isCurrent: false,
      isInitial: true
    });

    sections.push({
      fieldKey,
      label: FORM_FIELD_LABELS[fieldKey] || fieldKey,
      latestTime: new Date(sorted[0]?.degistirme_tarihi || 0).getTime(),
      versions
    });
  }

  return sections.sort((a, b) => b.latestTime - a.latestTime);
}

export function FieldVersionTimelineList({ entries }) {
  const sections = useMemo(() => buildFieldVersionTimeline(entries), [entries]);
  const showFieldHeading = sections.length > 1;

  return (
    <div className="space-y-3">
      {sections.map((section) => (
        <div
          key={section.fieldKey}
          className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          {showFieldHeading && (
            <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
              <span className="text-xs font-bold text-[#003366]">{section.label}</span>
              <span className="text-[11px] text-slate-400">
                {section.versions.length - 1} güncelleme
              </span>
            </div>
          )}

          <ol className="relative space-y-2">
            {section.versions.map((ver, idx) => {
              const isLast = idx === section.versions.length - 1;
              return (
                <li key={ver.id} className="relative flex items-stretch gap-3">
                  <div className="flex flex-col items-center pt-2">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ring-2 ${
                        ver.isCurrent
                          ? 'bg-emerald-500 ring-emerald-100'
                          : ver.isInitial
                            ? 'bg-slate-300 ring-slate-100'
                            : 'bg-[#003366]/60 ring-blue-100'
                      }`}
                    />
                    {!isLast && (
                      <span className="mt-1 w-px flex-1 bg-slate-200" aria-hidden="true" />
                    )}
                  </div>

                  <div
                    className={`min-w-0 flex-1 rounded-lg border px-3 py-2 text-xs ${
                      ver.isCurrent
                        ? 'border-emerald-200/80 bg-emerald-50/60'
                        : 'border-slate-200/80 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-[10.5px] font-bold ${
                          ver.isCurrent
                            ? 'text-emerald-700'
                            : ver.isInitial
                              ? 'text-slate-500'
                              : 'text-[#003366]'
                        }`}
                      >
                        {ver.isCurrent ? 'Güncel Bilgi' : ver.isInitial ? 'İlk Kayıt' : 'Önceki Bilgi'}
                      </span>
                      {ver.date && (
                        <span className="text-[11px] font-medium tabular-nums text-slate-500">
                          {formatDateTime24(ver.date)}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1 break-words text-[13px] leading-snug ${
                        ver.isCurrent
                          ? 'font-semibold text-slate-950'
                          : 'font-medium text-slate-700'
                      }`}
                    >
                      {formatHistoryValue(section.fieldKey, ver.value)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

function collectEntriesForKeys(formHistory, keys) {
  if (!formHistory || !Array.isArray(keys) || keys.length === 0) return [];
  const entries = [];
  for (const key of keys) {
    const list = formHistory[key];
    if (Array.isArray(list) && list.length > 0) {
      entries.push(...list);
    }
  }
  return entries.sort((a, b) => {
    const timeDiff = new Date(b.degistirme_tarihi || 0).getTime() - new Date(a.degistirme_tarihi || 0).getTime();
    if (timeDiff !== 0) return timeDiff;
    return Number(b.id || 0) - Number(a.id || 0);
  });
}

function HistoryTrigger({ label, entries, onOpen }) {
  if (!entries || entries.length === 0) return null;
  return (
    <button
      type="button"
      onClick={() => onOpen(label, entries)}
      title={`${label} değişiklik geçmişi (${entries.length})`}
      aria-label={`${label} değişiklik geçmişini görüntüle`}
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#FFF7D6] text-[#8A6A00] ring-1 ring-[#F2C94C]/70 transition-colors hover:bg-[#F2C94C]/40 hover:text-[#003366]"
    >
      <History className="h-2.5 w-2.5" aria-hidden="true" />
    </button>
  );
}

function FieldItem({
  label,
  value,
  valueClassName = 'text-slate-900',
  className = '',
  historyEntries = null,
  onOpenHistory = null
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="flex items-center gap-1.5 text-[10px] font-medium leading-tight text-slate-500">
        <span className="truncate">{label}</span>
        {onOpenHistory && (
          <HistoryTrigger label={label} entries={historyEntries} onOpen={onOpenHistory} />
        )}
      </dt>
      <dd className={`mt-0.5 break-words text-[12.5px] font-semibold leading-tight ${valueClassName}`}>
        {value || '—'}
      </dd>
    </div>
  );
}

function SectionHeading({ title, badge = null }) {
  return (
    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1">
      <h3 className="text-[10.5px] font-bold uppercase tracking-wider text-[#003366]">
        {title}
      </h3>
      {badge}
    </div>
  );
}

function StatusTile({
  label,
  status,
  isPositiveAlert = false,
  detail = '',
  historyEntries = null,
  onOpenHistory = null
}) {
  const pillClass = isPositiveAlert
    ? 'border-amber-200 bg-amber-50 text-amber-800'
    : 'border-slate-200 bg-slate-100/80 text-slate-600';

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <span>{label}</span>
          {onOpenHistory && (
            <HistoryTrigger label={label} entries={historyEntries} onOpen={onOpenHistory} />
          )}
        </span>
        <span className={`inline-flex shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${pillClass}`}>
          {status}
        </span>
      </div>
      {detail && (
        <p className="mt-1 text-[11px] leading-snug text-slate-700">{detail}</p>
      )}
    </div>
  );
}

function ParentInfoCard({
  title,
  prefix,
  aliveStatus,
  deathYear,
  name,
  phone,
  job,
  socialSecurity,
  workplace,
  income,
  education,
  formHistory,
  onOpenHistory
}) {
  const isDeceased = aliveStatus === 'VEFAT' || aliveStatus === 'VEFAT ETTİ';
  const statusLabel = isDeceased
    ? `Vefat${deathYear ? ` (${deathYear})` : ''}`
    : aliveStatus || 'SAĞ';

  const aliveEntries = collectEntriesForKeys(formHistory, [`${prefix}_hayatta`, `${prefix}_vefat_yili`]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2">
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-slate-200/80 pb-1">
        <div className="flex items-center gap-1.5">
          <h4 className="text-xs font-bold text-[#003366]">{title}</h4>
          <HistoryTrigger label={`${title} Durumu`} entries={aliveEntries} onOpen={onOpenHistory} />
        </div>
        <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
          isDeceased
            ? 'bg-slate-200 text-slate-700'
            : 'bg-emerald-50 text-emerald-700'
        }`}>
          {statusLabel}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 xl:grid-cols-3">
        <FieldItem
          label="Adı Soyadı"
          value={name}
          historyEntries={collectEntriesForKeys(formHistory, [`${prefix}_ad_soyad`])}
          onOpenHistory={onOpenHistory}
        />
        <FieldItem
          label="Cep Telefonu"
          value={phone}
          valueClassName="tabular-nums text-slate-900"
          historyEntries={collectEntriesForKeys(formHistory, [`${prefix}_cep_tel`])}
          onOpenHistory={onOpenHistory}
        />
        <FieldItem
          label="Mesleği"
          value={job}
          historyEntries={collectEntriesForKeys(formHistory, [`${prefix}_meslek`])}
          onOpenHistory={onOpenHistory}
        />
        <FieldItem
          label="Sosyal Güvence"
          value={socialSecurity}
          historyEntries={collectEntriesForKeys(formHistory, [`${prefix}_sosyal_guvence`])}
          onOpenHistory={onOpenHistory}
        />
        <FieldItem
          label="İş Yeri"
          value={workplace}
          historyEntries={collectEntriesForKeys(formHistory, [`${prefix}_isyeri`])}
          onOpenHistory={onOpenHistory}
        />
        <FieldItem
          label="Aylık Gelir"
          value={income ? `${formatCurrencyDisplay(income)} TL` : '—'}
          valueClassName="tabular-nums text-slate-900"
          historyEntries={collectEntriesForKeys(formHistory, [`${prefix}_aylik_gelir`])}
          onOpenHistory={onOpenHistory}
        />
        <FieldItem
          label="Öğrenim Durumu"
          value={education}
          className="col-span-2 xl:col-span-3"
          historyEntries={collectEntriesForKeys(formHistory, [`${prefix}_ogrenim_durumu`])}
          onOpenHistory={onOpenHistory}
        />
      </dl>
    </div>
  );
}

export default function StudentInfoDetailView({
  student,
  scholarshipCriteria,
  loading = false,
  exporting = false,
  onBack,
  onExportExcel,
  onPrint,
  activeTab = 'all',
  onTabChange,
  notesCount = 0,
  showNotesTab = false,
  notesContent = null,
  advisorName = ''
}) {
  const [historyModal, setHistoryModal] = useState(null);

  const formHistory = student?.form_history || {};

  const allHistoryEntries = useMemo(() => {
    const keys = Object.keys(formHistory);
    return collectEntriesForKeys(formHistory, keys);
  }, [formHistory]);

  if (!student) return null;

  const openHistory = (title, entries) => {
    if (!entries || entries.length === 0) return;
    setHistoryModal({ title, entries });
  };

  const score = calculateScholarshipScore(student, scholarshipCriteria);
  const totalSiblings = calculateTotalSiblings(student);

  const engelDetailParts = [];
  if (student.engel_durumu === 'VAR') {
    if (student.engel_orani) engelDetailParts.push(`Oran: %${student.engel_orani}`);
    if (student.engel_belgesi_var_mi) {
      engelDetailParts.push(student.engel_belgesi_var_mi === 'EVET' ? 'Belgeli' : 'Belgesiz');
    }
    if (student.engel_aciklama) engelDetailParts.push(student.engel_aciklama);
  }

  const scholarshipSummary = student.burs_aliyor_mu === 'EVET'
    ? (Array.isArray(student.burslar) && student.burslar.length > 0
      ? `EVET (${student.burslar.map((b) => `${b.kurum}: ${formatCurrencyDisplay(b.miktar)} TL`).join(', ')})`
      : `EVET (${formatCurrencyDisplay(student.burs_miktari)} TL/Ay)`)
    : (student.burs_aliyor_mu || 'HAYIR');

  const residenceLabel = student.ikamet_turu
    ? `${student.ikamet_turu}${student.ikamet_turu === 'Diğer' && student.ikamet_diger_aciklama ? ` · ${student.ikamet_diger_aciklama}` : ''}`
    : 'Belirtilmedi';

  const photoHistory = collectEntriesForKeys(formHistory, ['foto']);
  const konyaAddressHistory = collectEntriesForKeys(formHistory, ['adres', 'ikamet_turu', 'ikamet_diger_aciklama']);
  const familyAddressHistory = collectEntriesForKeys(formHistory, ['aile_adres', 'aile_ili', 'aile_ulke', 'aile_telefon']);
  const siblingsHistory = collectEntriesForKeys(formHistory, [
    'kardes_okul_oncesi_ilkogretim',
    'kardes_lise',
    'kardes_uni_kent_ici',
    'kardes_uni_kent_disi'
  ]);

  return (
    <section
      aria-labelledby="student-detail-form-title"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      {/* Üst Başlık ve Eylem Çubuğu */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:border-[#003366] hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Listeye Dön</span>
          </button>

          <div className="min-w-0">
            <h2
              id="student-detail-form-title"
              className="truncate text-sm font-bold text-[#003366] sm:text-base"
            >
              {student.ad_soyad}
            </h2>
            <p className="truncate text-xs tabular-nums text-slate-500">
              No: {student.ogrenci_no} · {student.sinif ? `${student.sinif}. Sınıf` : '—'} · GANO: {student.gano ?? '—'} · {student.ogrenim_durumu || '—'}
              {advisorName ? ` · Danışman: ${advisorName}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showNotesTab && onTabChange && (
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onTabChange('all')}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  activeTab === 'all'
                    ? 'bg-white text-[#003366] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bilgi Formu
              </button>
              <button
                type="button"
                onClick={() => onTabChange('notes')}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  activeTab === 'notes'
                    ? 'bg-white text-[#003366] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Danışman Notları ({notesCount})
              </button>
            </div>
          )}

          {allHistoryEntries.length > 0 && (
            <button
              type="button"
              onClick={() => openHistory('Tüm Form Değişiklikleri', allHistoryEntries)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F2C94C] bg-[#FFF7D6]/80 px-2.5 py-1.5 text-xs font-semibold text-[#6B5300] transition-colors hover:bg-[#FFF7D6]"
              title="Öğrencinin formda yaptığı tüm değişiklikleri görüntüle"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Geçmiş ({allHistoryEntries.length})</span>
            </button>
          )}

          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              disabled={loading || exporting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50/60 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exporting ? 'Hazırlanıyor...' : "Excel'e Aktar"}</span>
            </button>
          )}

          {onPrint && (
            <button
              type="button"
              onClick={onPrint}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#003366] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yazdır</span>
            </button>
          )}
        </div>
      </div>

      {/* Gövde */}
      <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${activeTab === 'notes' ? 'bg-slate-50/70 p-4' : 'bg-white px-4 py-2.5 sm:px-5 sm:py-3'}`}>
        {loading ? (
          <div className="flex flex-col items-center justify-center space-y-3 py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#003366]" />
            <p className="text-xs font-medium text-slate-500">Öğrenci Bilgi Formu yükleniyor...</p>
          </div>
        ) : activeTab === 'notes' ? (
          notesContent
        ) : (
          <div className="space-y-2.5">
            {/* 1. Kimlik, Akademik ve İletişim Bilgileri */}
            <div>
              <SectionHeading
                title="Kimlik, Akademik ve İletişim Bilgileri"
                badge={
                  <span className="inline-flex items-center rounded-md bg-[#FFF7D6] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#003366]">
                    Burs Puanı: {score.toplam}
                  </span>
                }
              />
              <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start">
                <div className="relative flex h-24 w-20 shrink-0 flex-col items-center justify-center self-start overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
                  {student.foto ? (
                    <img
                      src={student.foto}
                      alt={student.ad_soyad || 'Öğrenci Fotoğrafı'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <>
                      <User className="h-5 w-5 text-slate-300" aria-hidden="true" />
                      <span className="mt-0.5 text-[9px] font-semibold tracking-wider text-slate-400">FOTO</span>
                    </>
                  )}
                  {photoHistory.length > 0 && (
                    <div className="absolute right-1 top-1">
                      <HistoryTrigger label="Fotoğraf" entries={photoHistory} onOpen={openHistory} />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5 sm:grid-cols-3 xl:grid-cols-4">
                    <FieldItem label="Adı Soyadı" value={student.ad_soyad} />
                    <FieldItem
                      label="Öğrenci No"
                      value={student.ogrenci_no}
                      valueClassName="tabular-nums text-[#003366]"
                    />
                    <FieldItem
                      label="T.C. Kimlik No"
                      value={student.tc_kimlik_no}
                      valueClassName="tabular-nums text-slate-900"
                      historyEntries={collectEntriesForKeys(formHistory, ['tc_kimlik_no'])}
                      onOpenHistory={openHistory}
                    />
                    <FieldItem
                      label="Kan Grubu"
                      value={student.kan_grubu}
                      valueClassName="text-rose-700"
                      historyEntries={collectEntriesForKeys(formHistory, ['kan_grubu'])}
                      onOpenHistory={openHistory}
                    />
                    <FieldItem label="Bölümü" value={student.bolum} />
                    <FieldItem
                      label="Öğretim Türü"
                      value={student.ogretim_turu}
                      historyEntries={collectEntriesForKeys(formHistory, ['ogretim_turu'])}
                      onOpenHistory={openHistory}
                    />
                    <FieldItem
                      label="Sınıf ve Durum"
                      value={`${student.sinif ? `${student.sinif}. Sınıf` : '—'} · ${student.mezun_olabilir ? 'Mezun Olabilir' : student.ogrenim_durumu || 'Aktif'}`}
                    />
                    <FieldItem
                      label="GANO"
                      value={student.gano != null ? String(student.gano) : '—'}
                      valueClassName="tabular-nums text-[#003366]"
                    />
                    <FieldItem
                      label="Doğum Yeri / Tarihi"
                      value={[student.dogum_yeri, student.dogum_tarihi].filter(Boolean).join(' / ')}
                      historyEntries={collectEntriesForKeys(formHistory, ['dogum_ulke', 'dogum_yeri', 'dogum_tarihi'])}
                      onOpenHistory={openHistory}
                    />
                    <FieldItem label="Uyruğu" value={student.uyruk} />
                    <FieldItem
                      label="Cep Telefonu"
                      value={student.cep_tel}
                      valueClassName="tabular-nums text-slate-900"
                      historyEntries={collectEntriesForKeys(formHistory, ['cep_tel'])}
                      onOpenHistory={openHistory}
                    />
                    <FieldItem
                      label="E-Posta"
                      value={student.eposta}
                      historyEntries={collectEntriesForKeys(formHistory, ['eposta'])}
                      onOpenHistory={openHistory}
                    />
                  </dl>

                  <dl className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                      <dt className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                        <span>Önceki Mezun Okul</span>
                        <HistoryTrigger
                          label="Önceki Mezun Okul"
                          entries={collectEntriesForKeys(formHistory, ['onceki_mezun_okul'])}
                          onOpen={openHistory}
                        />
                      </dt>
                      <dd className="mt-0.5 text-xs font-semibold text-slate-900">
                        {student.onceki_mezun_okul || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                          <span>Konya İkamet Adresi</span>
                          <HistoryTrigger
                            label="Konya İkamet Adresi"
                            entries={konyaAddressHistory}
                            onOpen={openHistory}
                          />
                        </dt>
                        <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#003366]">
                          {residenceLabel}
                        </span>
                      </div>
                      <dd className="mt-0.5 text-xs font-semibold text-slate-900">
                        {student.adres || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                      <dt className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                        <span>Aile Ev Adresi ve Telefonu</span>
                        <HistoryTrigger
                          label="Aile Ev Adresi ve Telefonu"
                          entries={familyAddressHistory}
                          onOpen={openHistory}
                        />
                      </dt>
                      <dd className="mt-0.5 text-xs font-semibold text-slate-900">
                        {[student.aile_adres, student.aile_ili, student.aile_telefon].filter(Boolean).join(' · ') || '—'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>

            {/* 2. Sağlık ve Özel Durumlar */}
            <div>
              <SectionHeading title="Sağlık ve Özel Durumlar" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                <StatusTile
                  label="Engel Durumu"
                  status={student.engel_durumu || 'YOK'}
                  isPositiveAlert={student.engel_durumu === 'VAR'}
                  detail={engelDetailParts.join(' · ')}
                  historyEntries={collectEntriesForKeys(formHistory, [
                    'engel_durumu',
                    'engel_orani',
                    'engel_belgesi_var_mi',
                    'engel_aciklama'
                  ])}
                  onOpenHistory={openHistory}
                />
                <StatusTile
                  label="Kronik Hastalık"
                  status={student.kronik_hastalik_durumu || 'YOK'}
                  isPositiveAlert={student.kronik_hastalik_durumu === 'VAR'}
                  detail={student.kronik_hastalik_durumu === 'VAR' ? (student.kronik_hastalik_aciklama || '') : ''}
                  historyEntries={collectEntriesForKeys(formHistory, [
                    'kronik_hastalik_durumu',
                    'kronik_hastalik_aciklama'
                  ])}
                  onOpenHistory={openHistory}
                />
                <StatusTile
                  label="Şehit / Gazi Çocuğu"
                  status={student.sehit_gazi_cocugu || 'HAYIR'}
                  isPositiveAlert={student.sehit_gazi_cocugu === 'EVET'}
                  historyEntries={collectEntriesForKeys(formHistory, ['sehit_gazi_cocugu'])}
                  onOpenHistory={openHistory}
                />
                <StatusTile
                  label="Yetiştirme Yurdu"
                  status={student.yetistirme_yurdu || 'HAYIR'}
                  isPositiveAlert={student.yetistirme_yurdu === 'EVET'}
                  historyEntries={collectEntriesForKeys(formHistory, ['yetistirme_yurdu'])}
                  onOpenHistory={openHistory}
                />
              </div>
            </div>

            {/* 3. Aile Bilgileri (Anne & Baba) */}
            <div>
              <SectionHeading title="Aile Bilgileri" />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <ParentInfoCard
                  title="Anne"
                  prefix="anne"
                  aliveStatus={student.anne_hayatta}
                  deathYear={student.anne_vefat_yili}
                  name={student.anne_ad_soyad}
                  phone={student.anne_cep_tel}
                  job={student.anne_meslek}
                  socialSecurity={student.anne_sosyal_guvence}
                  workplace={student.anne_isyeri}
                  income={student.anne_aylik_gelir}
                  education={student.anne_ogrenim_durumu}
                  formHistory={formHistory}
                  onOpenHistory={openHistory}
                />
                <ParentInfoCard
                  title="Baba"
                  prefix="baba"
                  aliveStatus={student.baba_hayatta}
                  deathYear={student.baba_vefat_yili}
                  name={student.baba_ad_soyad}
                  phone={student.baba_cep_tel}
                  job={student.baba_meslek}
                  socialSecurity={student.baba_sosyal_guvence}
                  workplace={student.baba_isyeri}
                  income={student.baba_aylik_gelir}
                  education={student.baba_ogrenim_durumu}
                  formHistory={formHistory}
                  onOpenHistory={openHistory}
                />
              </div>
            </div>

            {/* 4. Sosyo-Ekonomik Durum, Kardeşler ve Burs Puanı */}
            <div className="space-y-2">
              <SectionHeading title="Sosyo-Ekonomik Durum ve Burs Değerlendirmesi" />

              <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-5">
                <FieldItem
                  label="Anne-Baba Durumu"
                  value={student.anne_baba_birlikte_mi || 'BİRLİKTE'}
                  historyEntries={collectEntriesForKeys(formHistory, ['anne_baba_birlikte_mi'])}
                  onOpenHistory={openHistory}
                />
                <FieldItem
                  label="Ailede Engelli Birey"
                  value={`${student.ailede_engelli_birey || 'YOK'}${student.ailede_engelli_aciklama ? ` (${student.ailede_engelli_aciklama})` : ''}`}
                  historyEntries={collectEntriesForKeys(formHistory, ['ailede_engelli_birey', 'ailede_engelli_aciklama'])}
                  onOpenHistory={openHistory}
                />
                <FieldItem
                  label="Aile Aylık Geliri"
                  value={`${formatCurrencyDisplay(student.aile_aylik_gelir)} TL`}
                  valueClassName="tabular-nums text-slate-900"
                  historyEntries={collectEntriesForKeys(formHistory, ['aile_aylik_gelir'])}
                  onOpenHistory={openHistory}
                />
                <FieldItem
                  label="Oturduğu Ev"
                  value={student.aile_oturdugu_ev || 'KENDİ EVİ'}
                  historyEntries={collectEntriesForKeys(formHistory, ['aile_oturdugu_ev'])}
                  onOpenHistory={openHistory}
                />
                <FieldItem
                  label="Mülkler"
                  value={student.aile_mulkleri || 'Yok'}
                  historyEntries={collectEntriesForKeys(formHistory, ['aile_mulkleri'])}
                  onOpenHistory={openHistory}
                />
              </dl>

              <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-12">
                {/* Kardeş Sayısı */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 xl:col-span-5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    <span>Kardeş Sayısı</span>
                    <HistoryTrigger label="Kardeş Sayısı" entries={siblingsHistory} onOpen={openHistory} />
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      ['İlk/Orta', student.kardes_okul_oncesi_ilkogretim || 0],
                      ['Lise', student.kardes_lise || 0],
                      ['Üni (İçi)', student.kardes_uni_kent_ici || 0],
                      ['Üni (Dışı)', student.kardes_uni_kent_disi || 0],
                      ['Toplam', totalSiblings, true]
                    ].map(([label, count, isTotal]) => (
                      <div
                        key={label}
                        className={`rounded-md border px-2 py-1 text-center ${
                          isTotal
                            ? 'border-[#F2C94C] bg-[#FFF7D6]/80'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="truncate text-[10px] font-medium text-slate-500">{label}</div>
                        <div className={`text-xs font-bold tabular-nums ${isTotal ? 'text-[#003366]' : 'text-slate-900'}`}>
                          {count}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Burs / Kredi / Çalışma */}
                <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:col-span-7">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                    <FieldItem
                      label="Burs Alıyor mu?"
                      value={scholarshipSummary}
                      historyEntries={collectEntriesForKeys(formHistory, ['burs_aliyor_mu', 'burs_miktari', 'burslar'])}
                      onOpenHistory={openHistory}
                    />
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                    <FieldItem
                      label="Öğrenim Kredisi"
                      value={
                        student.ogrenim_kredisi_aliyor_mu === 'EVET'
                          ? `EVET (${formatCurrencyDisplay(student.ogrenim_kredisi_miktari)} TL/Ay)`
                          : (student.ogrenim_kredisi_aliyor_mu || 'HAYIR')
                      }
                      historyEntries={collectEntriesForKeys(formHistory, ['ogrenim_kredisi_aliyor_mu', 'ogrenim_kredisi_miktari'])}
                      onOpenHistory={openHistory}
                    />
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                    <FieldItem
                      label="Çalışıyor mu?"
                      value={
                        student.calisiyor_musunuz === 'EVET'
                          ? `EVET (${formatCurrencyDisplay(student.calisma_gelir_miktari)} TL/Ay)`
                          : (student.calisiyor_musunuz || 'HAYIR')
                      }
                      historyEntries={collectEntriesForKeys(formHistory, ['calisiyor_musunuz', 'calisma_gelir_miktari'])}
                      onOpenHistory={openHistory}
                    />
                  </div>
                </dl>
              </div>

              {/* Burs Puanı Dökümü */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2C94C]/80 bg-[#FFFDF5] px-3.5 py-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-slate-700">
                  <span className="font-bold text-[#003366]">Burs Puanı Dökümü</span>
                  <span>Ekonomik: <strong className="text-slate-900">{score.detay.ekonomik}</strong></span>
                  <span>Aile: <strong className="text-slate-900">{score.detay.aile}</strong></span>
                  <span>Barınma: <strong className="text-slate-900">{score.detay.barinma}</strong></span>
                  <span>Kardeş: <strong className="text-slate-900">{score.detay.kardes}</strong></span>
                  <span>Burs/İş: <strong className="text-slate-900">{score.detay.gelir_burs}</strong></span>
                  <span>GANO: <strong className="text-slate-900">{score.detay.akademik}</strong></span>
                  {score.oncelikli_ek_puan > 0 && (
                    <span className="font-semibold text-amber-800">
                      Öncelikli: +{score.oncelikli_ek_puan} ({score.oncelikli_nedenler.join(', ')})
                    </span>
                  )}
                </div>
                <span className="shrink-0 rounded-md bg-[#FFF7D6] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#003366]">
                  Toplam: {score.toplam} Puan
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Alan Değişiklik Geçmişi Modalı */}
      {historyModal && (
        <div
          className="advisor-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0a1628]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="field-history-modal-title"
          onClick={() => setHistoryModal(null)}
        >
          <div
            className="advisor-modal-panel flex max-h-[82vh] w-full max-w-[460px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_60px_rgba(10,22,40,0.18)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF7D6] text-[#8A6A00] ring-1 ring-[#F2C94C]/50">
                  <History className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 id="field-history-modal-title" className="truncate text-sm font-bold text-[#003366]">
                    {historyModal.title}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {historyModal.entries.length} değişiklik kaydı · En yeniden eskiye
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                aria-label="Kapat"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/60 p-4 sm:p-5">
              <FieldVersionTimelineList entries={historyModal.entries} />
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-white px-5 py-3">
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="rounded-lg bg-[#003366] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#002244]"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
