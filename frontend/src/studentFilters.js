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
