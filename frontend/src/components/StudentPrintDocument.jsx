import React from 'react';
import { formatCurrencyDisplay } from '../currencyFormat.js';
import { formatDateTime24 } from '../Time24Inputs.jsx';
import {
  FAMILY_PROPERTY_OPTIONS,
  calculateTotalSiblings,
  parseSelectedProperties
} from '../utils/studentFormHelpers.js';
import { selcukLogo } from './Icons.jsx';

const PRINT_NOTE_TYPE_LABELS = {
  GENEL: 'Genel',
  AKADEMIK: 'Akademik',
  BURSLAR: 'Burs',
  GORUSME: 'Görüşme'
};

export function ReadOnlyField({ label, value, highlight = false }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3">
      <dt className="text-[11px] font-medium tracking-wide text-slate-500">{label}</dt>
      <dd
        className={`mt-1 select-none break-words text-sm font-semibold tracking-[0.01em] cursor-default ${highlight ? 'text-[#003366] tracking-[0.04em]' : 'text-slate-800'
          }`}
      >
        {value ?? '—'}
      </dd>
    </div>
  );
}

export default function StudentPrintDocument({ formData, notes = [], exportMode = false }) {
  const value = (item) => (item === undefined || item === null || item === '' ? '' : item);
  const choices = (selected, options) =>
    options.map(([option, label]) => `${selected === option ? '☒' : '☐'} ${label}`).join('   ');
  const yesNo = (selected) => choices(selected, [['EVET', 'EVET'], ['HAYIR', 'HAYIR']]);
  const parentStatus = (status, year) =>
    status === 'VEFAT' ? `☐ SAĞ     ☒ VEFAT ETTİ ${value(year)}` : '☒ SAĞ     ☐ VEFAT ETTİ';
  const noteList = Array.isArray(notes) ? notes : [];
  const hasNotes = noteList.length > 0;
  const totalPages = hasNotes ? 2 : 1;

  return (
    <article
      className={exportMode ? 'student-print-document student-print-document--export' : 'student-print-document'}
      aria-hidden={exportMode ? undefined : 'true'}
    >
      <div className={`student-print-page student-print-page-form${hasNotes ? ' student-print-page--break-after' : ''}`}>
      <header className="student-print-header">
        <img src={selcukLogo} alt="" />
        <div className="student-print-institution">
          <strong>T.C.</strong>
          <strong>SELÇUK ÜNİVERSİTESİ</strong>
          <strong>TEKNOLOJİ FAKÜLTESİ DEKANLIĞI</strong>
        </div>
        <table className="student-print-meta">
          <tbody>
            <tr><th>Doküman No</th><td>TF-ÖİŞL-13</td></tr>
            <tr><th>Revizyon Tarihi</th><td>03.08.2026</td></tr>
            <tr><th>Sayfa No</th><td>1 / {totalPages}</td></tr>
          </tbody>
        </table>
      </header>

      <div className="student-print-title">
        <strong>ÖĞRENCİ BİLGİ FORMU</strong>
        <span>TARİH</span>
        <strong>{new Date().toLocaleDateString('tr-TR')}</strong>
      </div>

      <table className="student-print-table student-print-main">
        <colgroup>
          <col className="print-label-col" />
          <col className="print-value-col" />
          <col className="print-label-col" />
          <col className="print-value-col" />
          <col className="print-photo-col" />
        </colgroup>
        <tbody>
          <tr>
            <th>ADI SOYADI</th>
            <td>{value(formData?.ad_soyad)}</td>
            <th>T.C. KİMLİK NO</th>
            <td>{value(formData?.tc_kimlik_no)}</td>
            <td rowSpan="5" className="student-print-photo">
              {formData?.foto ? (
                <img
                  src={formData.foto}
                  alt="Öğrenci Fotoğrafı"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', maxHeight: '115px' }}
                />
              ) : 'FOTO'}
            </td>
          </tr>
          <tr>
            <th>ÖĞRENCİ NO</th><td>{value(formData?.ogrenci_no)}</td>
            <th>KAN GRUBU</th><td>{value(formData?.kan_grubu)}</td>
          </tr>
          <tr>
            <th>BÖLÜMÜ</th><td>{value(formData?.bolum)}</td>
            <th>ÖĞRETİM TÜRÜ</th>
            <td>{choices(formData?.ogretim_turu, [['N.Ö.', 'N.Ö.'], ['İ.Ö.', 'İ.Ö.']])}</td>
          </tr>
          <tr>
            <th>CEP TEL NO</th><td>{value(formData?.cep_tel)}</td>
            <th>E-POSTA</th><td>{value(formData?.eposta)}</td>
          </tr>
          <tr>
            <th>DOĞUM YERİ / TARİHİ</th>
            <td>{[formData?.dogum_yeri, formData?.dogum_tarihi].filter(Boolean).join(' / ') || '—'}</td>
            <th>UYRUĞU</th><td>{value(formData?.uyruk)}</td>
          </tr>
          <tr>
            <th>ADRESİ</th>
            <td colSpan="4">
              {choices(formData?.ikamet_turu || 'KYK Yurdu', [
                ['Ev', 'EV'], ['KYK Yurdu', 'KYK YURDU'], ['Özel Yurt', 'ÖZEL YURT'],
                ['Ailesiyle', 'AİLESİYLE'], ['Diğer', 'DİĞER']
              ])}
              {formData?.ikamet_turu === 'Diğer' && formData?.ikamet_diger_aciklama ? `: ${formData.ikamet_diger_aciklama}` : ''}
              {formData?.adres ? ` — ${formData.adres}` : ''}
            </td>
          </tr>
          <tr>
            <th>AİLENİZİN HALEN OTURMAKTA OLDUĞU EV ADRESİ VE TELEFON NUMARASI</th>
            <td colSpan="4">
              {[formData?.aile_adres, formData?.aile_ili, formData?.aile_telefon].filter(Boolean).join(' / ') || '—'}
            </td>
          </tr>
          <tr>
            <th>ÖNCEKİ MEZUN OLDUĞU OKUL</th>
            <td colSpan="4">{value(formData?.onceki_mezun_okul)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-health">
        <tbody>
          <tr>
            <th>ENGEL DURUMU</th>
            <td colSpan="3">
              {choices(formData?.engel_durumu, [['YOK', 'YOK'], ['VAR', 'VAR']])}
              {formData?.engel_durumu === 'VAR' && `   ${value(formData?.engel_orani)} ${value(formData?.engel_aciklama)}`}
            </td>
          </tr>
          <tr>
            <th>KRONİK HASTALIK DURUMU</th>
            <td colSpan="3">
              {choices(formData?.kronik_hastalik_durumu, [['YOK', 'YOK'], ['VAR', 'VAR']])}
              {formData?.kronik_hastalik_durumu === 'VAR' && `   ${value(formData?.kronik_hastalik_aciklama)}`}
            </td>
          </tr>
          <tr>
            <th>ŞEHİT VEYA GAZİ ÇOCUĞU MUSUNUZ?</th>
            <td colSpan="3">{yesNo(formData?.sehit_gazi_cocugu)}</td>
          </tr>
          <tr>
            <th>YETİŞTİRME YURDUNDA KALDINIZ MI?</th>
            <td colSpan="3">{yesNo(formData?.yetistirme_yurdu)}</td>
          </tr>
          <tr>
            <th>GENEL AKADEMİK NOT ORTALAMASI (GANO)</th>
            <td colSpan="3">{value(formData?.gano)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-parents">
        <colgroup>
          <col className="print-parent-section-col" />
          <col className="print-parent-label-col" />
          <col className="print-parent-value-col" />
          <col className="print-parent-label-col" />
          <col className="print-parent-value-col" />
        </colgroup>
        <tbody>
          <tr>
            <th rowSpan="6" className="student-print-parent-side">ANNE</th>
            <th>ADI SOYADI</th><td colSpan="3">{value(formData?.anne_ad_soyad)}</td>
          </tr>
          <tr>
            <th>CEP TEL NO</th><td colSpan="3">{value(formData?.anne_cep_tel)}</td>
          </tr>
          <tr>
            <th>MESLEĞİ</th><td>{value(formData?.anne_meslek)}</td>
            <th>SOSYAL GÜVENCE</th>
            <td>{choices(formData?.anne_sosyal_guvence || 'VAR', [['VAR', 'VAR'], ['YOK', 'YOK']])}</td>
          </tr>
          <tr>
            <th>İŞ YERİNİN ADI</th><td>{value(formData?.anne_isyeri)}</td>
            <th>AYLIK GELİRİ (TL)</th><td>{formData?.anne_aylik_gelir ? formatCurrencyDisplay(formData.anne_aylik_gelir) : ''}</td>
          </tr>
          <tr>
            <th>ÖĞRENİM DURUMU</th><td colSpan="3">{value(formData?.anne_ogrenim_durumu)}</td>
          </tr>
          <tr>
            <th>HAYATTA OLMA DURUMU</th>
            <td colSpan="3">{parentStatus(formData?.anne_hayatta || 'SAĞ', formData?.anne_vefat_yili)}</td>
          </tr>
          <tr>
            <th rowSpan="6" className="student-print-parent-side">BABA</th>
            <th>ADI SOYADI</th><td colSpan="3">{value(formData?.baba_ad_soyad)}</td>
          </tr>
          <tr>
            <th>CEP TEL NO</th><td colSpan="3">{value(formData?.baba_cep_tel)}</td>
          </tr>
          <tr>
            <th>MESLEĞİ</th><td>{value(formData?.baba_meslek)}</td>
            <th>SOSYAL GÜVENCE</th>
            <td>{choices(formData?.baba_sosyal_guvence || 'VAR', [['VAR', 'VAR'], ['YOK', 'YOK']])}</td>
          </tr>
          <tr>
            <th>İŞ YERİNİN ADI</th><td>{value(formData?.baba_isyeri)}</td>
            <th>AYLIK GELİRİ (TL)</th><td>{formData?.baba_aylik_gelir ? formatCurrencyDisplay(formData.baba_aylik_gelir) : ''}</td>
          </tr>
          <tr>
            <th>ÖĞRENİM DURUMU</th><td colSpan="3">{value(formData?.baba_ogrenim_durumu)}</td>
          </tr>
          <tr>
            <th>HAYATTA OLMA DURUMU</th>
            <td colSpan="3">{parentStatus(formData?.baba_hayatta || 'SAĞ', formData?.baba_vefat_yili)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-family">
        <tbody>
          <tr>
            <th>ANNE-BABA BİRLİKTE Mİ YAŞIYOR?</th>
            <td colSpan="3">{choices(formData?.anne_baba_birlikte_mi || 'BİRLİKTE', [
              ['BİRLİKTE', 'BİRLİKTE'], ['BOŞANMIŞ', 'BOŞANMIŞ'], ['AYRI', 'AYRI']
            ])}</td>
          </tr>
          <tr>
            <th>AİLEDE ENGELLİ BİREY VAR MI?</th>
            <td colSpan="3">
              {choices(formData?.ailede_engelli_birey || 'YOK', [
                ['YOK', 'YOK'], ['ANNE', 'ANNE'], ['BABA', 'BABA'], ['KARDEŞ', 'KARDEŞ'], ['BİRDEN FAZLA', 'BİRDEN FAZLA']
              ])}
              {formData?.ailede_engelli_aciklama ? `   ${formData.ailede_engelli_aciklama}` : ''}
            </td>
          </tr>
          <tr>
            <th>AİLENİN ORTALAMA AYLIK GELİRİ</th><td colSpan="3">{formData?.aile_aylik_gelir ? `${formatCurrencyDisplay(formData.aile_aylik_gelir)} TL` : ''}</td>
          </tr>
          <tr>
            <th>AİLENİZİN OTURDUĞU EV</th>
            <td colSpan="3">{choices(formData?.aile_oturdugu_ev || 'KENDİ EVİ', [
              ['KENDİ EVİ', 'KENDİ EVİ'], ['LOJMAN', 'LOJMAN / YAKININ EVİ'], ['KREDİ ÖDEMELİ KENDİ EVİ', 'KREDİ ÖDEMELİ KENDİ EVİ'], ['KİRA', 'KİRA']
            ])}</td>
          </tr>
          <tr>
            <th>AİLENİZİN SAHİP OLDUĞU MÜLKLER</th>
            <td colSpan="3">
              {FAMILY_PROPERTY_OPTIONS.map((option) => {
                const selected = parseSelectedProperties(formData?.aile_mulkleri).some(
                  (item) => item.toLocaleLowerCase('tr-TR') === option.toLocaleLowerCase('tr-TR')
                );
                return `${selected ? '☒' : '☐'} ${option.toLocaleUpperCase('tr-TR')}`;
              }).join('     ')}
            </td>
          </tr>
          <tr>
            <th rowSpan="4">KARDEŞ SAYISI</th>
            <td>Okul öncesi, ilk ve ortaöğretimde okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_okul_oncesi_ilkogretim)}</td>
          </tr>
          <tr><td>Lise ve açık öğretimde okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_lise)}</td></tr>
          <tr><td>Üniversitede (kent içi) okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_uni_kent_ici)}</td></tr>
          <tr><td>Üniversitede (kent dışı) okuyan kardeş sayısı</td><td colSpan="2">{value(formData?.kardes_uni_kent_disi)}</td></tr>
          <tr>
            <th>TOPLAM KARDEŞ SAYISI</th><td colSpan="3">{calculateTotalSiblings(formData)}</td>
          </tr>
        </tbody>
      </table>

      <table className="student-print-table student-print-support">
        <tbody>
          <tr>
            <th>BURS ALIYOR MUSUNUZ?</th>
            <th>ÖĞRENİM KREDİSİ ALIYOR MUSUNUZ?</th>
            <th>ÇALIŞIYOR MUSUNUZ?</th>
          </tr>
          <tr>
            <td>{yesNo(formData?.burs_aliyor_mu)} {formData?.burs_aliyor_mu === 'EVET' && `${formatCurrencyDisplay(formData?.burs_miktari)} TL`}</td>
            <td>{yesNo(formData?.ogrenim_kredisi_aliyor_mu)} {formData?.ogrenim_kredisi_aliyor_mu === 'EVET' && `${formatCurrencyDisplay(formData?.ogrenim_kredisi_miktari)} TL`}</td>
            <td>{yesNo(formData?.calisiyor_musunuz)} {formData?.calisiyor_musunuz === 'EVET' && `${formatCurrencyDisplay(formData?.calisma_gelir_miktari)} TL`}</td>
          </tr>
        </tbody>
      </table>

      <div className="student-print-declaration">
        <span>Yukarıda yer alan bilgilerin tarafımdan doğru ve eksiksiz olarak doldurulduğunu beyan ederim.</span>
        <strong>İMZA</strong>
      </div>
      </div>

      {hasNotes && (
        <div className="student-print-page student-print-page-notes">
          <header className="student-print-header">
            <img src={selcukLogo} alt="" />
            <div className="student-print-institution">
              <strong>T.C.</strong>
              <strong>SELÇUK ÜNİVERSİTESİ</strong>
              <strong>TEKNOLOJİ FAKÜLTESİ DEKANLIĞI</strong>
            </div>
            <table className="student-print-meta">
              <tbody>
                <tr><th>Doküman No</th><td>TF-ÖİŞL-13</td></tr>
                <tr><th>Öğrenci No</th><td>{value(formData?.ogrenci_no) || '—'}</td></tr>
                <tr><th>Sayfa No</th><td>2 / {totalPages}</td></tr>
              </tbody>
            </table>
          </header>

          <div className="student-print-title">
            <strong>DANIŞMAN NOTLARI</strong>
            <span>ÖĞRENCİ</span>
            <strong>{value(formData?.ad_soyad) || '—'} ({value(formData?.ogrenci_no) || '—'})</strong>
          </div>

          <table className="student-print-table student-print-notes-table">
            <thead>
              <tr>
                <th style={{ width: '16%' }}><strong>TARİH</strong></th>
                <th style={{ width: '12%' }}><strong>NOT TÜRÜ</strong></th>
                <th style={{ width: '24%' }}><strong>NOTU ALAN DANIŞMAN</strong></th>
                <th style={{ width: '48%' }}><strong>NOT İÇERİĞİ</strong></th>
              </tr>
            </thead>
            <tbody>
              {noteList.map((note, idx) => (
                <tr key={note.id || idx}>
                  <td>{formatDateTime24(note.olusturulma_tarihi)}</td>
                  <td>{PRINT_NOTE_TYPE_LABELS[note.not_turu] || note.not_turu || 'Genel'}</td>
                  <td>
                    <div><strong>{note.yazan_danisman_ad_soyad || '—'}</strong></div>
                    {note.yazan_danisman_sicil_no && (
                      <div style={{ color: '#555555' }}>{note.yazan_danisman_sicil_no}</div>
                    )}
                    {note.guncelleyen_danisman_ad_soyad && (
                      <div style={{ color: '#666666', marginTop: '0.5mm' }}>
                        Güncelleyen: {note.guncelleyen_danisman_ad_soyad}
                      </div>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'pre-wrap' }}>{note.icerik || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
