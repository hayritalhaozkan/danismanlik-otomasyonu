import { calculateScholarshipScore } from './scholarshipScoring.js';

const textOperators = [
  { value: 'contains', label: 'İçerir' },
  { value: 'equals', label: 'Eşittir' }
];
const choiceOperators = [
  { value: 'equals', label: 'Eşittir' }
];
const numericOperators = [
  { value: 'gt', label: 'Büyüktür' },
  { value: 'gte', label: 'Büyük veya eşittir' },
  { value: 'lt', label: 'Küçüktür' },
  { value: 'lte', label: 'Küçük veya eşittir' },
  { value: 'equals', label: 'Eşittir' }
];
const dateOperators = [
  { value: 'after', label: 'Sonra' },
  { value: 'before', label: 'Önce' },
  { value: 'equals', label: 'Eşittir' }
];
const yesNoOptions = [
  { value: 'EVET', label: 'Evet' },
  { value: 'HAYIR', label: 'Hayır' }
];

export const ADVANCED_FILTER_FIELDS = [
  {
    key: 'gano',
    label: 'GANO',
    type: 'number',
    operators: numericOperators,
    getValue: (student) => student.gano
  },
  {
    key: 'dogum_yeri',
    label: 'Doğum yeri',
    type: 'text',
    operators: textOperators,
    getValue: (student) => student.dogum_yeri
  },
  {
    key: 'dogum_tarihi',
    label: 'Doğum tarihi',
    type: 'date',
    operators: dateOperators,
    getValue: (student) => student.dogum_tarihi
  },
  {
    key: 'uyruk',
    label: 'Uyruk',
    type: 'text',
    operators: textOperators,
    getValue: (student) => student.uyruk
  },
  {
    key: 'onceki_mezun_okul',
    label: 'Önceki mezun olunan okul',
    type: 'text',
    operators: textOperators,
    getValue: (student) => student.onceki_mezun_okul
  },
  {
    key: 'aile_ili',
    label: 'Ailenin yaşadığı il',
    type: 'text',
    operators: textOperators,
    getValue: (student) => student.aile_ili
  },
  {
    key: 'kan_grubu',
    label: 'Kan grubu',
    type: 'choice',
    operators: choiceOperators,
    options: ['A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-', '0 Rh+', '0 Rh-']
      .map((value) => ({ value, label: value })),
    getValue: (student) => student.kan_grubu
  },
  {
    key: 'sehit_gazi_cocugu',
    label: 'Şehit/gazi yakını',
    type: 'choice',
    operators: choiceOperators,
    options: yesNoOptions,
    getValue: (student) => student.sehit_gazi_cocugu
  },
  {
    key: 'yetistirme_yurdu',
    label: 'Yetiştirme yurdu geçmişi',
    type: 'choice',
    operators: choiceOperators,
    options: yesNoOptions,
    getValue: (student) => student.yetistirme_yurdu
  },
  {
    key: 'engel_durumu',
    label: 'Engellilik durumu',
    type: 'choice',
    operators: choiceOperators,
    options: [
      { value: 'YOK', label: 'Engel bildirimi yok' },
      { value: 'BELGELI', label: 'Engel bildirimi var, belgeli' },
      { value: 'BELGESIZ', label: 'Engel bildirimi var, belgesiz' }
    ],
    getValue: (student) => {
      if (student.engel_durumu === 'YOK') return 'YOK';
      if (student.engel_durumu !== 'VAR') return '';
      if (student.engel_belgesi_var_mi === 'EVET') return 'BELGELI';
      if (student.engel_belgesi_var_mi === 'HAYIR') return 'BELGESIZ';
      return '';
    }
  },
  {
    key: 'burs_aliyor_mu',
    label: 'Burs durumu',
    type: 'choice',
    operators: choiceOperators,
    options: yesNoOptions,
    getValue: (student) => student.burs_aliyor_mu
  },
  {
    key: 'ogrenim_kredisi_aliyor_mu',
    label: 'Öğrenim kredisi durumu',
    type: 'choice',
    operators: choiceOperators,
    options: yesNoOptions,
    getValue: (student) => student.ogrenim_kredisi_aliyor_mu
  }
];

const fieldsByKey = new Map(ADVANCED_FILTER_FIELDS.map((field) => [field.key, field]));

function normalizedText(value) {
  return String(value).trim().toLocaleLowerCase('tr-TR');
}

function matchesCriterion(student, criterion, field) {
  const actual = field.getValue(student);
  if (actual === undefined || actual === null || actual === '') return false;
  if (!field.operators.some((operator) => operator.value === criterion.operator)) return false;

  if (field.type === 'number') {
    const actualNumber = Number(actual);
    const expectedNumber = Number(criterion.value);
    if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) return false;
    if (criterion.operator === 'gt') return actualNumber > expectedNumber;
    if (criterion.operator === 'gte') return actualNumber >= expectedNumber;
    if (criterion.operator === 'lt') return actualNumber < expectedNumber;
    if (criterion.operator === 'lte') return actualNumber <= expectedNumber;
    return actualNumber === expectedNumber;
  }

  if (field.type === 'date') {
    const actualDate = String(actual);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(actualDate) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(criterion.value)) return false;
    if (criterion.operator === 'after') return actualDate > criterion.value;
    if (criterion.operator === 'before') return actualDate < criterion.value;
    return actualDate === criterion.value;
  }

  const actualText = normalizedText(actual);
  const expectedText = normalizedText(criterion.value);
  return criterion.operator === 'contains'
    ? actualText.includes(expectedText)
    : actualText === expectedText;
}

export function filterStudentsByCriteria(students, criteria) {
  const activeCriteria = criteria.filter((criterion) => (
    fieldsByKey.has(criterion.field) &&
    typeof criterion.value === 'string' &&
    criterion.value.trim() !== ''
  ));
  if (activeCriteria.length === 0) return students;

  return students.filter((student) => activeCriteria.every((criterion) => (
    matchesCriterion(student, criterion, fieldsByKey.get(criterion.field))
  )));
}

const customFieldLabels = {
  ogrenci_no: 'Öğrenci No',
  ad_soyad: 'Ad Soyad',
  tc_kimlik_no: 'T.C. Kimlik No',
  fakulte: 'Fakülte',
  birimkod: 'Birim Kodu',
  bolum: 'Bölüm',
  sinif: 'Sınıf',
  gano: 'GANO',
  akts: 'AKTS',
  ogretim_turu: 'Öğretim Türü',
  ogrenim_durumu: 'Öğrenim Durumu',
  uyruk: 'Uyruk',
  mezun_olabilir: 'Mezun Olabilir',
  danisman: 'Danışman',
  danisman_eposta: 'Danışman E-posta',
  cep_tel: 'Cep Telefonu',
  eposta: 'E-posta',
  kan_grubu: 'Kan Grubu',
  dogum_yeri: 'Doğum Yeri',
  dogum_tarihi: 'Doğum Tarihi',
  onceki_mezun_okul: 'Önceki Mezun Okul',
  ikamet_turu: 'İkamet Türü',
  adres: 'Adres',
  aile_ili: 'Ailenin Yaşadığı İl',
  aile_adres: 'Aile Ev Adresi',
  aile_telefon: 'Aile Telefonu',
  engel_durumu: 'Engellilik Durumu',
  engel_belgesi_var_mi: 'Engel Belgesi',
  engel_orani: 'Engel Oranı',
  engel_aciklama: 'Engel Açıklaması',
  kronik_hastalik_durumu: 'Kronik Hastalık',
  kronik_hastalik_aciklama: 'Kronik Hastalık Açıklaması',
  sehit_gazi_cocugu: 'Şehit/Gazi Yakını',
  yetistirme_yurdu: 'Yetiştirme Yurdu',
  anne_ad_soyad: 'Anne Adı Soyadı',
  anne_cep_tel: 'Anne Cep Telefonu',
  anne_meslek: 'Anne Mesleği',
  anne_aylik_gelir: 'Anne Aylık Geliri',
  baba_ad_soyad: 'Baba Adı Soyadı',
  baba_cep_tel: 'Baba Cep Telefonu',
  baba_meslek: 'Baba Mesleği',
  baba_aylik_gelir: 'Baba Aylık Geliri',
  anne_baba_birlikte_mi: 'Anne-Baba Birlikteliği',
  ailede_engelli_birey: 'Ailede Engelli Birey',
  aile_aylik_gelir: 'Aile Aylık Geliri',
  aile_oturdugu_ev: 'Ailenin Oturduğu Ev',
  kardes_lise: 'Lise Kardeş',
  kardes_uni_kent_ici: 'Üniversite (Kent İçi) Kardeş',
  kardes_uni_kent_disi: 'Üniversite (Kent Dışı) Kardeş',
  toplam_kardes_sayisi: 'Toplam Kardeş Sayısı',
  burs_aliyor_mu: 'Burs Alıyor',
  burs_miktari: 'Burs Miktarı',
  ogrenim_kredisi_aliyor_mu: 'Öğrenim Kredisi',
  ogrenim_kredisi_miktari: 'Öğrenim Kredisi Miktarı',
  calisiyor_musunuz: 'Çalışıyor',
  calisma_gelir_miktari: 'Çalışma Geliri'
};

const customChoiceKeys = new Set([
  'ogretim_turu', 'mezun_olabilir', 'kan_grubu', 'ikamet_turu', 'engel_durumu',
  'engel_belgesi_var_mi', 'kronik_hastalik_durumu', 'sehit_gazi_cocugu',
  'yetistirme_yurdu', 'anne_hayatta', 'baba_hayatta', 'anne_baba_birlikte_mi',
  'ailede_engelli_birey', 'aile_oturdugu_ev', 'burs_aliyor_mu',
  'ogrenim_kredisi_aliyor_mu', 'calisiyor_musunuz'
]);

function humanizeFieldKey(key) {
  return String(key)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase('tr-TR'));
}

export function getCustomFilterFields(students) {
  const keys = [...new Set((students || []).flatMap((student) => (
    student && typeof student === 'object' ? Object.keys(student) : []
  )))].filter((key) => key && key !== 'foto');

  return keys.map((key) => {
    const values = (students || [])
      .map((student) => student[key])
      .filter((value) => value !== undefined && value !== null && value !== '');
    const yesNo = values.every((value) => typeof value === 'boolean' ||
      ['EVET', 'HAYIR', 'Evet', 'Hayır'].includes(String(value)));
    const allNumbers = values.length > 0 && values.every((value) => Number.isFinite(Number(value)));
    const dateLike = key.includes('tarih') || key.includes('yili') ||
      values.every((value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value)));

    if (yesNo) return { key, label: customFieldLabels[key] || humanizeFieldKey(key), type: 'boolean' };
    if (dateLike) return { key, label: customFieldLabels[key] || humanizeFieldKey(key), type: 'date' };
    if (allNumbers) return { key, label: customFieldLabels[key] || humanizeFieldKey(key), type: 'number' };

    if (customChoiceKeys.has(key)) {
      const options = [...new Set(values.map((value) => String(value)))].sort((a, b) => a.localeCompare(b, 'tr'));
      return { key, label: customFieldLabels[key] || humanizeFieldKey(key), type: 'choice', options };
    }

    return { key, label: customFieldLabels[key] || humanizeFieldKey(key), type: 'text' };
  }).sort((a, b) => a.label.localeCompare(b.label, 'tr'));
}

export function filterStudentsByCustomCriteria(students, criteria) {
  const activeCriteria = (criteria || []).filter((criterion) => (
    criterion.field &&
    (criterion.operator === 'is_empty' || criterion.operator === 'is_not_empty' ||
      (typeof criterion.value === 'string' && criterion.value.trim() !== '') ||
      (typeof criterion.value === 'number'))
  ));
  if (activeCriteria.length === 0) return students;

  return students.filter((student) => activeCriteria.every((criterion) => {
    const rawActual = student[criterion.field];
    const actualEmpty = rawActual === undefined || rawActual === null ||
      rawActual === '' || (Array.isArray(rawActual) && rawActual.length === 0);
    if (criterion.operator === 'is_empty') return actualEmpty;
    if (criterion.operator === 'is_not_empty') return !actualEmpty;
    if (actualEmpty) return false;

    const rawActualValue = Array.isArray(rawActual)
      ? rawActual.map((value) => String(value)).join(' ')
      : rawActual;

    const field = getCustomFilterFields([student]).find((item) => item.key === criterion.field);
    const actualText = normalizedText(rawActualValue);
    const expectedText = normalizedText(criterion.value);

    if (!field || field.type === 'text') {
      if (criterion.operator === 'contains') return actualText.includes(expectedText);
      if (criterion.operator === 'starts_with') return actualText.startsWith(expectedText);
      if (criterion.operator === 'ends_with') return actualText.endsWith(expectedText);
      if (criterion.operator === 'not_contains') return !actualText.includes(expectedText);
      return actualText === expectedText;
    }

    if (field.type === 'boolean') {
      const actualBoolean = rawActualValue === true ||
        ['EVET', 'Evet', '1'].includes(String(rawActualValue).trim())
        ? 'EVET'
        : 'HAYIR';
      if (criterion.operator === 'not_equals') return actualBoolean !== String(criterion.value).trim().toLocaleUpperCase('tr-TR');
      return actualBoolean === String(criterion.value).trim().toLocaleUpperCase('tr-TR');
    }

    if (field.type === 'choice') {
      if (criterion.operator === 'not_equals') return actualText !== expectedText;
      return actualText === expectedText;
    }

    if (field.type === 'date') {
      const actual = String(rawActualValue);
      const expected = String(criterion.value);
      if (criterion.operator === 'before') return actual < expected;
      if (criterion.operator === 'after') return actual > expected;
      if (criterion.operator === 'not_equals') return actual !== expected;
      return actual === expected;
    }

    const actualNumber = Number(String(rawActualValue).replace(',', '.'));
    const expectedNumber = Number(String(criterion.value).replace(',', '.'));
    if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) return false;
    if (criterion.operator === 'gt') return actualNumber > expectedNumber;
    if (criterion.operator === 'gte') return actualNumber >= expectedNumber;
    if (criterion.operator === 'lt') return actualNumber < expectedNumber;
    if (criterion.operator === 'lte') return actualNumber <= expectedNumber;
    if (criterion.operator === 'between') {
      const secondNumber = Number(String(criterion.secondValue).replace(',', '.'));
      return Number.isFinite(secondNumber) && actualNumber >= expectedNumber && actualNumber <= secondNumber;
    }
    if (criterion.operator === 'not_equals') return actualNumber !== expectedNumber;
    return actualNumber === expectedNumber;
  }));
}

export const EMPTY_ADVANCED_FILTERS = {
  ganoMin: '',
  ganoMax: '',
  bursPuaniMin: '',
  bursPuaniMax: '',
  ogretimTuru: '',
  mezunOlabilir: '',
  uyruk: '',
  oncekiOkul: '',
  ikametTuru: '',
  kanGrubu: '',
  dogumYeri: '',
  aileIli: '',
  dogumTarihiMin: '',
  dogumTarihiMax: '',
  engelDurumu: '',
  kronikHastalik: '',
  sehitGazi: '',
  yetistirmeYurdu: '',
  anneBabaDurumu: '',
  ailedeEngelli: '',
  aileGelirMin: '',
  aileGelirMax: '',
  aileOturduguEv: '',
  kardesMin: '',
  kardesMax: '',
  burs: '',
  ogrenimKredisi: '',
  calisiyor: ''
};

function getTotalSiblings(student) {
  const sum =
    (Number(student.kardes_okul_oncesi_ilkogretim) || 0) +
    (Number(student.kardes_lise) || 0) +
    (Number(student.kardes_uni_kent_ici) || 0) +
    (Number(student.kardes_uni_kent_disi) || 0);
  return sum > 0 ? sum : (Number(student.toplam_kardes_sayisi) || 0);
}

function parseOptionalNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

export function filterStudentsByAdvancedForm(students, rawFilters, criteria) {
  if (!rawFilters) return students;
  const f = { ...EMPTY_ADVANCED_FILTERS, ...rawFilters };

  const ganoMin = parseOptionalNumber(f.ganoMin);
  const ganoMax = parseOptionalNumber(f.ganoMax);
  const bursPuaniMin = parseOptionalNumber(f.bursPuaniMin);
  const bursPuaniMax = parseOptionalNumber(f.bursPuaniMax);
  const aileGelirMin = parseOptionalNumber(f.aileGelirMin);
  const aileGelirMax = parseOptionalNumber(f.aileGelirMax);
  const kardesMin = parseOptionalNumber(f.kardesMin);
  const kardesMax = parseOptionalNumber(f.kardesMax);

  return students.filter((student) => {
    if (ganoMin !== null || ganoMax !== null) {
      const gano = student.gano === null || student.gano === undefined || student.gano === '' ? null : Number(student.gano);
      if (gano === null || !Number.isFinite(gano)) return false;
      if (ganoMin !== null && gano < ganoMin) return false;
      if (ganoMax !== null && gano > ganoMax) return false;
    }

    if (bursPuaniMin !== null || bursPuaniMax !== null) {
      const score = calculateScholarshipScore(student, criteria).toplam;
      if (bursPuaniMin !== null && score < bursPuaniMin) return false;
      if (bursPuaniMax !== null && score > bursPuaniMax) return false;
    }

    if (f.ogretimTuru && student.ogretim_turu !== f.ogretimTuru) return false;

    if (f.mezunOlabilir === 'EVET' && !student.mezun_olabilir) return false;
    if (f.mezunOlabilir === 'HAYIR' && Boolean(student.mezun_olabilir)) return false;

    if (f.uyruk.trim()) {
      if (!student.uyruk || !normalizedText(student.uyruk).includes(normalizedText(f.uyruk))) return false;
    }

    if (f.oncekiOkul.trim()) {
      if (!student.onceki_mezun_okul || !normalizedText(student.onceki_mezun_okul).includes(normalizedText(f.oncekiOkul))) return false;
    }

    if (f.ikametTuru && student.ikamet_turu !== f.ikametTuru) return false;
    if (f.kanGrubu && student.kan_grubu !== f.kanGrubu) return false;

    if (f.dogumYeri.trim()) {
      if (!student.dogum_yeri || !normalizedText(student.dogum_yeri).includes(normalizedText(f.dogumYeri))) return false;
    }

    if (f.aileIli.trim()) {
      if (!student.aile_ili || !normalizedText(student.aile_ili).includes(normalizedText(f.aileIli))) return false;
    }

    if (f.dogumTarihiMin || f.dogumTarihiMax) {
      const dob = student.dogum_tarihi ? String(student.dogum_tarihi) : '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return false;
      if (f.dogumTarihiMin && dob < f.dogumTarihiMin) return false;
      if (f.dogumTarihiMax && dob > f.dogumTarihiMax) return false;
    }

    if (f.engelDurumu === 'BELGELI') {
      if (student.engel_durumu !== 'VAR' || student.engel_belgesi_var_mi !== 'EVET') return false;
    } else if (f.engelDurumu === 'BELGESIZ') {
      if (student.engel_durumu !== 'VAR' || student.engel_belgesi_var_mi !== 'HAYIR') return false;
    } else if (f.engelDurumu) {
      if ((student.engel_durumu || 'YOK') !== f.engelDurumu) return false;
    }
    if (f.kronikHastalik && (student.kronik_hastalik_durumu || 'YOK') !== f.kronikHastalik) return false;
    if (f.sehitGazi && (student.sehit_gazi_cocugu || 'HAYIR') !== f.sehitGazi) return false;
    if (f.yetistirmeYurdu && (student.yetistirme_yurdu || 'HAYIR') !== f.yetistirmeYurdu) return false;

    if (f.anneBabaDurumu && (student.anne_baba_birlikte_mi || 'BİRLİKTE') !== f.anneBabaDurumu) return false;

    if (f.ailedeEngelli === 'VAR') {
      if (!student.ailede_engelli_birey || student.ailede_engelli_birey === 'YOK') return false;
    } else if (f.ailedeEngelli === 'YOK') {
      if (student.ailede_engelli_birey && student.ailede_engelli_birey !== 'YOK') return false;
    }

    if (aileGelirMin !== null || aileGelirMax !== null) {
      const income = Number(student.aile_aylik_gelir);
      if (!Number.isFinite(income)) return false;
      if (aileGelirMin !== null && income < aileGelirMin) return false;
      if (aileGelirMax !== null && income > aileGelirMax) return false;
    }

    if (f.aileOturduguEv && student.aile_oturdugu_ev !== f.aileOturduguEv) return false;

    if (kardesMin !== null || kardesMax !== null) {
      const totalSiblings = getTotalSiblings(student);
      if (kardesMin !== null && totalSiblings < kardesMin) return false;
      if (kardesMax !== null && totalSiblings > kardesMax) return false;
    }

    if (f.burs && (student.burs_aliyor_mu || 'HAYIR') !== f.burs) return false;
    if (f.ogrenimKredisi && (student.ogrenim_kredisi_aliyor_mu || 'HAYIR') !== f.ogrenimKredisi) return false;
    if (f.calisiyor && (student.calisiyor_musunuz || 'HAYIR') !== f.calisiyor) return false;

    return true;
  });
}

export function getActiveFilterChips(filters) {
  if (!filters) return [];
  const chips = [];
  const add = (keys, label) => chips.push({ keys: Array.isArray(keys) ? keys : [keys], label });

  if (filters.ganoMin !== '' || filters.ganoMax !== '') {
    const text = filters.ganoMin !== '' && filters.ganoMax !== ''
      ? `GANO: ${filters.ganoMin} – ${filters.ganoMax}`
      : filters.ganoMin !== ''
        ? `GANO ≥ ${filters.ganoMin}`
        : `GANO ≤ ${filters.ganoMax}`;
    add(['ganoMin', 'ganoMax'], text);
  }
  if (filters.bursPuaniMin !== '' || filters.bursPuaniMax !== '') {
    const text = filters.bursPuaniMin !== '' && filters.bursPuaniMax !== ''
      ? `Burs Puanı: ${filters.bursPuaniMin} – ${filters.bursPuaniMax}`
      : filters.bursPuaniMin !== ''
        ? `Burs Puanı ≥ ${filters.bursPuaniMin}`
        : `Burs Puanı ≤ ${filters.bursPuaniMax}`;
    add(['bursPuaniMin', 'bursPuaniMax'], text);
  }
  if (filters.ogretimTuru) add('ogretimTuru', `Öğretim: ${filters.ogretimTuru}`);
  if (filters.mezunOlabilir) add('mezunOlabilir', filters.mezunOlabilir === 'EVET' ? 'Mezuniyete uygun' : 'Mezuniyet: Devam');
  if (filters.uyruk?.trim()) add('uyruk', `Uyruk: ${filters.uyruk.trim()}`);
  if (filters.oncekiOkul?.trim()) add('oncekiOkul', `Okul: ${filters.oncekiOkul.trim()}`);
  if (filters.ikametTuru) add('ikametTuru', `İkamet: ${filters.ikametTuru}`);
  if (filters.kanGrubu) add('kanGrubu', `Kan: ${filters.kanGrubu}`);
  if (filters.dogumYeri?.trim()) add('dogumYeri', `Doğum yeri: ${filters.dogumYeri.trim()}`);
  if (filters.aileIli?.trim()) add('aileIli', `Aile ili: ${filters.aileIli.trim()}`);
  if (filters.dogumTarihiMin || filters.dogumTarihiMax) {
    const text = filters.dogumTarihiMin && filters.dogumTarihiMax
      ? `Doğum: ${filters.dogumTarihiMin} – ${filters.dogumTarihiMax}`
      : filters.dogumTarihiMin
        ? `Doğum ≥ ${filters.dogumTarihiMin}`
        : `Doğum ≤ ${filters.dogumTarihiMax}`;
    add(['dogumTarihiMin', 'dogumTarihiMax'], text);
  }
  if (filters.engelDurumu) {
    const labelMap = {
      VAR: 'Engel: Var',
      YOK: 'Engel: Yok',
      BELGELI: 'Resmi Engelli (Belgeli)',
      BELGESIZ: 'Gayrı Resmi Engelli (Belgesiz)'
    };
    add('engelDurumu', labelMap[filters.engelDurumu] || `Engel: ${filters.engelDurumu}`);
  }
  if (filters.kronikHastalik) add('kronikHastalik', `Kronik hastalık: ${filters.kronikHastalik === 'VAR' ? 'Var' : 'Yok'}`);
  if (filters.sehitGazi) add('sehitGazi', `Şehit/Gazi: ${filters.sehitGazi === 'EVET' ? 'Evet' : 'Hayır'}`);
  if (filters.yetistirmeYurdu) add('yetistirmeYurdu', `Yetiştirme yurdu: ${filters.yetistirmeYurdu === 'EVET' ? 'Evet' : 'Hayır'}`);
  if (filters.anneBabaDurumu) add('anneBabaDurumu', `Anne-Baba: ${filters.anneBabaDurumu}`);
  if (filters.ailedeEngelli) add('ailedeEngelli', `Ailede engelli: ${filters.ailedeEngelli === 'VAR' ? 'Var' : 'Yok'}`);
  if (filters.aileGelirMin !== '' || filters.aileGelirMax !== '') {
    const text = filters.aileGelirMin !== '' && filters.aileGelirMax !== ''
      ? `Aile geliri: ${filters.aileGelirMin} – ${filters.aileGelirMax} TL`
      : filters.aileGelirMin !== ''
        ? `Aile geliri ≥ ${filters.aileGelirMin} TL`
        : `Aile geliri ≤ ${filters.aileGelirMax} TL`;
    add(['aileGelirMin', 'aileGelirMax'], text);
  }
  if (filters.aileOturduguEv) add('aileOturduguEv', `Ev: ${filters.aileOturduguEv}`);
  if (filters.kardesMin !== '' || filters.kardesMax !== '') {
    const text = filters.kardesMin !== '' && filters.kardesMax !== ''
      ? `Kardeş: ${filters.kardesMin} – ${filters.kardesMax}`
      : filters.kardesMin !== ''
        ? `Kardeş ≥ ${filters.kardesMin}`
        : `Kardeş ≤ ${filters.kardesMax}`;
    add(['kardesMin', 'kardesMax'], text);
  }
  if (filters.burs) add('burs', `Burs: ${filters.burs === 'EVET' ? 'Alıyor' : 'Almıyor'}`);
  if (filters.ogrenimKredisi) add('ogrenimKredisi', `Kredi: ${filters.ogrenimKredisi === 'EVET' ? 'Alıyor' : 'Almıyor'}`);
  if (filters.calisiyor) add('calisiyor', `Çalışma: ${filters.calisiyor === 'EVET' ? 'Çalışıyor' : 'Çalışmıyor'}`);

  return chips;
}
