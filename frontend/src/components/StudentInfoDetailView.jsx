import React from 'react';
import { ArrowLeft, FileSpreadsheet, Printer, User } from 'lucide-react';
import { calculateScholarshipScore } from '../scholarshipScoring.js';
import { formatCurrencyDisplay } from '../currencyFormat.js';
import { calculateTotalSiblings } from '../utils/studentFormHelpers.js';

function FieldItem({ label, value, valueClassName = 'text-slate-900', className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-[10px] font-medium leading-tight text-slate-500">{label}</dt>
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

function StatusTile({ label, status, isPositiveAlert = false, detail = '' }) {
  const pillClass = isPositiveAlert
    ? 'border-amber-200 bg-amber-50 text-amber-800'
    : 'border-slate-200 bg-slate-100/80 text-slate-600';

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">{label}</span>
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

function ParentInfoCard({ title, aliveStatus, deathYear, name, phone, job, socialSecurity, workplace, income, education }) {
  const isDeceased = aliveStatus === 'VEFAT' || aliveStatus === 'VEFAT ETTİ';
  const statusLabel = isDeceased
    ? `Vefat${deathYear ? ` (${deathYear})` : ''}`
    : aliveStatus || 'SAĞ';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2">
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-slate-200/80 pb-1">
        <h4 className="text-xs font-bold text-[#003366]">{title}</h4>
        <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
          isDeceased
            ? 'bg-slate-200 text-slate-700'
            : 'bg-emerald-50 text-emerald-700'
        }`}>
          {statusLabel}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 xl:grid-cols-3">
        <FieldItem label="Adı Soyadı" value={name} />
        <FieldItem label="Cep Telefonu" value={phone} valueClassName="tabular-nums text-slate-900" />
        <FieldItem label="Mesleği" value={job} />
        <FieldItem label="Sosyal Güvence" value={socialSecurity} />
        <FieldItem label="İş Yeri" value={workplace} />
        <FieldItem
          label="Aylık Gelir"
          value={income ? `${formatCurrencyDisplay(income)} TL` : '—'}
          valueClassName="tabular-nums text-slate-900"
        />
        <FieldItem label="Öğrenim Durumu" value={education} className="col-span-2 xl:col-span-3" />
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
  if (!student) return null;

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
                <div className="flex h-24 w-20 shrink-0 flex-col items-center justify-center self-start overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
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
                    />
                    <FieldItem
                      label="Kan Grubu"
                      value={student.kan_grubu}
                      valueClassName="text-rose-700"
                    />
                    <FieldItem label="Bölümü" value={student.bolum} />
                    <FieldItem label="Öğretim Türü" value={student.ogretim_turu} />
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
                    />
                    <FieldItem label="Uyruğu" value={student.uyruk} />
                    <FieldItem
                      label="Cep Telefonu"
                      value={student.cep_tel}
                      valueClassName="tabular-nums text-slate-900"
                    />
                    <FieldItem label="E-Posta" value={student.eposta} />
                  </dl>

                  <dl className="grid grid-cols-1 gap-2.5 lg:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                      <dt className="text-[10.5px] font-medium text-slate-500">Önceki Mezun Okul</dt>
                      <dd className="mt-0.5 text-xs font-semibold text-slate-900">
                        {student.onceki_mezun_okul || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[10.5px] font-medium text-slate-500">Konya İkamet Adresi</dt>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#003366] border border-slate-200">
                          {residenceLabel}
                        </span>
                      </div>
                      <dd className="mt-0.5 text-xs font-semibold text-slate-900">
                        {student.adres || '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                      <dt className="text-[10.5px] font-medium text-slate-500">Aile Ev Adresi ve Telefonu</dt>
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
                />
                <StatusTile
                  label="Kronik Hastalık"
                  status={student.kronik_hastalik_durumu || 'YOK'}
                  isPositiveAlert={student.kronik_hastalik_durumu === 'VAR'}
                  detail={student.kronik_hastalik_durumu === 'VAR' ? (student.kronik_hastalik_aciklama || '') : ''}
                />
                <StatusTile
                  label="Şehit / Gazi Çocuğu"
                  status={student.sehit_gazi_cocugu || 'HAYIR'}
                  isPositiveAlert={student.sehit_gazi_cocugu === 'EVET'}
                />
                <StatusTile
                  label="Yetiştirme Yurdu"
                  status={student.yetistirme_yurdu || 'HAYIR'}
                  isPositiveAlert={student.yetistirme_yurdu === 'EVET'}
                />
              </div>
            </div>

            {/* 3. Aile Bilgileri (Anne & Baba) */}
            <div>
              <SectionHeading title="Aile Bilgileri" />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <ParentInfoCard
                  title="Anne"
                  aliveStatus={student.anne_hayatta}
                  deathYear={student.anne_vefat_yili}
                  name={student.anne_ad_soyad}
                  phone={student.anne_cep_tel}
                  job={student.anne_meslek}
                  socialSecurity={student.anne_sosyal_guvence}
                  workplace={student.anne_isyeri}
                  income={student.anne_aylik_gelir}
                  education={student.anne_ogrenim_durumu}
                />
                <ParentInfoCard
                  title="Baba"
                  aliveStatus={student.baba_hayatta}
                  deathYear={student.baba_vefat_yili}
                  name={student.baba_ad_soyad}
                  phone={student.baba_cep_tel}
                  job={student.baba_meslek}
                  socialSecurity={student.baba_sosyal_guvence}
                  workplace={student.baba_isyeri}
                  income={student.baba_aylik_gelir}
                  education={student.baba_ogrenim_durumu}
                />
              </div>
            </div>

            {/* 4. Sosyo-Ekonomik Durum, Kardeşler ve Burs Puanı */}
            <div className="space-y-2">
              <SectionHeading title="Sosyo-Ekonomik Durum ve Burs Değerlendirmesi" />

              <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-5">
                <FieldItem label="Anne-Baba Durumu" value={student.anne_baba_birlikte_mi || 'BİRLİKTE'} />
                <FieldItem
                  label="Ailede Engelli Birey"
                  value={`${student.ailede_engelli_birey || 'YOK'}${student.ailede_engelli_aciklama ? ` (${student.ailede_engelli_aciklama})` : ''}`}
                />
                <FieldItem
                  label="Aile Aylık Geliri"
                  value={`${formatCurrencyDisplay(student.aile_aylik_gelir)} TL`}
                  valueClassName="tabular-nums text-slate-900"
                />
                <FieldItem label="Oturduğu Ev" value={student.aile_oturdugu_ev || 'KENDİ EVİ'} />
                <FieldItem label="Mülkler" value={student.aile_mulkleri || 'Yok'} />
              </dl>

              <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-12">
                {/* Kardeş Sayısı */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 xl:col-span-5">
                  <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Kardeş Sayısı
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
                    <FieldItem label="Burs Alıyor mu?" value={scholarshipSummary} />
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2">
                    <FieldItem
                      label="Öğrenim Kredisi"
                      value={
                        student.ogrenim_kredisi_aliyor_mu === 'EVET'
                          ? `EVET (${formatCurrencyDisplay(student.ogrenim_kredisi_miktari)} TL/Ay)`
                          : (student.ogrenim_kredisi_aliyor_mu || 'HAYIR')
                      }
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
    </section>
  );
}
