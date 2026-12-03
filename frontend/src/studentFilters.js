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
    getValue: (student) => student.genel_akademik_not_ortalamasi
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
