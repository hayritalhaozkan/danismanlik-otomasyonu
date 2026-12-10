import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_ADVANCED_FILTERS,
  filterStudentsByAdvancedForm,
  filterStudentsByCriteria,
  filterStudentsByCustomCriteria,
  getActiveFilterChips
} from './studentFilters.js';

const students = [
  {
    ogrenci_no: '213301001',
    gano: 3.65,
    dogum_yeri: 'Ankara',
    dogum_tarihi: '2004-04-15',
    aile_ili: 'Ankara',
    engel_durumu: 'VAR',
    engel_belgesi_var_mi: 'HAYIR'
  },
  {
    ogrenci_no: '213301002',
    gano: 3.42,
    dogum_yeri: 'Konya',
    dogum_tarihi: '2003-08-20',
    aile_ili: 'Ankara',
    engel_durumu: 'VAR',
    engel_belgesi_var_mi: 'EVET'
  },
  {
    ogrenci_no: '213301003',
    gano: null,
    dogum_yeri: 'Ankara',
    dogum_tarihi: '2005-01-03',
    aile_ili: 'Konya',
    engel_durumu: 'YOK'
  }
];

test('advanced filters combine GANO and Turkish text conditions with AND', () => {
  const result = filterStudentsByCriteria(students, [
    { field: 'gano', operator: 'gt', value: '3.5' },
    { field: 'dogum_yeri', operator: 'contains', value: 'ankara' },
    { field: 'aile_ili', operator: 'equals', value: 'ANKARA' }
  ]);

  assert.deepEqual(result.map((student) => student.ogrenci_no), ['213301001']);
});

test('disability filter distinguishes documented and undocumented cases', () => {
  const result = filterStudentsByCriteria(students, [
    { field: 'engel_durumu', operator: 'equals', value: 'BELGESIZ' }
  ]);

  assert.deepEqual(result.map((student) => student.ogrenci_no), ['213301001']);
});

test('date filter supports a strict before condition', () => {
  const result = filterStudentsByCriteria(students, [
    { field: 'dogum_tarihi', operator: 'before', value: '2004-01-01' }
  ]);

  assert.deepEqual(result.map((student) => student.ogrenci_no), ['213301002']);
});

test('blank and invalid criteria do not hide students', () => {
  const result = filterStudentsByCriteria(students, [
    { field: '', operator: 'equals', value: 'Ankara' },
    { field: 'gano', operator: 'gt', value: '' },
    { field: 'unknown', operator: 'equals', value: 'x' }
  ]);

  assert.deepEqual(result, students);
});

test('custom filters support text contains, numeric comparisons, choices, and AND logic', () => {
  const customStudents = [
    {
      ogrenci_no: '101',
      ad_soyad: 'Bilge Aydın',
      gano: 3.6,
      kan_grubu: 'A Rh+',
      dogum_tarihi: '2004-04-15'
    },
    {
      ogrenci_no: '102',
      ad_soyad: 'Zeynep Bilgin',
      gano: 2.1,
      kan_grubu: 'B Rh-',
      dogum_tarihi: '2003-08-20'
    }
  ];

  const result = filterStudentsByCustomCriteria(customStudents, [
    { field: 'ad_soyad', operator: 'contains', value: 'bil' },
    { field: 'gano', operator: 'gte', value: '3.0' },
    { field: 'kan_grubu', operator: 'equals', value: 'A Rh+' },
    { field: 'dogum_tarihi', operator: 'after', value: '2004-01-01' }
  ]);

  assert.deepEqual(result.map((student) => student.ogrenci_no), ['101']);
});

test('structured advanced filter handles ranges, choices, and Turkish text together', () => {
  const richStudents = [
    {
      ogrenci_no: '101',
      gano: 3.6,
      ogretim_turu: 'N.Ö.',
      mezun_olabilir: true,
      ikamet_turu: 'KYK Yurdu',
      aile_ili: 'Konya',
      aile_aylik_gelir: 28000,
      burs_aliyor_mu: 'HAYIR',
      calisiyor_musunuz: 'EVET',
      kardes_lise: 1,
      kardes_uni_kent_ici: 2
    },
    {
      ogrenci_no: '102',
      gano: 2.1,
      ogretim_turu: 'İ.Ö.',
      mezun_olabilir: false,
      ikamet_turu: 'Ev',
      aile_ili: 'Ankara',
      aile_aylik_gelir: 75000,
      burs_aliyor_mu: 'EVET',
      calisiyor_musunuz: 'HAYIR',
      kardes_lise: 0
    }
  ];

  const result = filterStudentsByAdvancedForm(richStudents, {
    ...EMPTY_ADVANCED_FILTERS,
    ganoMin: '3,0',
    ganoMax: '4.0',
    ikametTuru: 'KYK Yurdu',
    aileGelirMax: '35000',
    burs: 'HAYIR',
    calisiyor: 'EVET',
    kardesMin: '2'
  });

  assert.deepEqual(result.map((s) => s.ogrenci_no), ['101']);
});

test('getActiveFilterChips produces readable removable labels', () => {
  const chips = getActiveFilterChips({
    ...EMPTY_ADVANCED_FILTERS,
    ganoMin: '3.00',
    ikametTuru: 'KYK Yurdu',
    burs: 'HAYIR'
  });

  assert.equal(chips.length, 3);
  assert.deepEqual(chips.map((c) => c.label), [
    'GANO ≥ 3.00',
    'İkamet: KYK Yurdu',
    'Burs: Almıyor'
  ]);
});
