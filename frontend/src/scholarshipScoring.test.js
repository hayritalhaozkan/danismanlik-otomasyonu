import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SCHOLARSHIP_CRITERIA,
  calculateScholarshipScore,
  getHouseholdSize
} from './scholarshipScoring.js';

test('auto-calculates household size from alive parents, student, and siblings', () => {
  assert.equal(getHouseholdSize({ anne_hayatta: 'SAĞ', baba_hayatta: 'SAĞ', kardes_lise: 2 }), 5);
  assert.equal(getHouseholdSize({ anne_hayatta: 'SAĞ', baba_hayatta: 'VEFAT', kardes_uni_kent_ici: 1 }), 3);
  assert.equal(getHouseholdSize({ anne_hayatta: 'VEFAT', baba_hayatta: 'VEFAT' }), 1);
});

test('calculates 100-point need score plus +30 priority bonus', () => {
  const result = calculateScholarshipScore({
    sinif: 3,
    gano: 3.4,
    aile_aylik_gelir: 20000, // 5 people => 4000/person (< 25% of 22104) => 40 pts
    anne_hayatta: 'SAĞ',
    baba_hayatta: 'SAĞ',
    anne_baba_birlikte_mi: 'BOŞANMIŞ', // 8 pts
    ailede_engelli_birey: 'YOK',
    aile_oturdugu_ev: 'KİRA', // 6 pts
    ikamet_turu: 'KYK Yurdu', // 5 pts => barinma 11
    kardes_uni_kent_ici: 1, // 4 pts
    kardes_lise: 1, // 2 pts => kardes 6
    burs_aliyor_mu: 'HAYIR',
    ogrenim_kredisi_aliyor_mu: 'EVET', // 7 pts
    calisiyor_musunuz: 'HAYIR',
    sehit_gazi_cocugu: 'EVET' // +30 priority bonus
  });

  assert.equal(result.hane_kisi_sayisi, 5);
  assert.equal(result.detay.ekonomik, 40);
  assert.equal(result.detay.aile, 8);
  assert.equal(result.detay.barinma, 11);
  assert.equal(result.detay.kardes, 6);
  assert.equal(result.detay.gelir_burs, 7);
  assert.equal(result.detay.akademik, 5);
  assert.equal(result.temel_puan, 77);
  assert.equal(result.oncelikli_ek_puan, 30);
  assert.equal(result.toplam, 107);
});

test('respects custom modified criteria weights', () => {
  const custom = {
    ...DEFAULT_SCHOLARSHIP_CRITERIA,
    oncelikli_grup: { ek_puan: 25, engel_orani_esik: 40 },
    gelir_burs: { ...DEFAULT_SCHOLARSHIP_CRITERIA.gelir_burs, calisiyor: 3 }
  };
  const result = calculateScholarshipScore({
    sinif: 1,
    gano: 0,
    aile_aylik_gelir: 100000,
    calisiyor_musunuz: 'EVET',
    engel_durumu: 'VAR',
    engel_orani: '45'
  }, custom);

  assert.equal(result.detay.gelir_burs, 3);
  assert.equal(result.detay.akademik, 5);
  assert.equal(result.oncelikli_ek_puan, 25);
});
