import test from 'node:test';
import assert from 'node:assert/strict';
import { filterStudentsByCriteria } from './studentFilters.js';

const students = [
  {
    ogrenci_no: '213301001',
    genel_akademik_not_ortalamasi: 3.65,
    dogum_yeri: 'Ankara',
    dogum_tarihi: '2004-04-15',
    aile_ili: 'Ankara',
    engel_durumu: 'VAR',
    engel_belgesi_var_mi: 'HAYIR'
  },
  {
    ogrenci_no: '213301002',
    genel_akademik_not_ortalamasi: 3.42,
    dogum_yeri: 'Konya',
    dogum_tarihi: '2003-08-20',
    aile_ili: 'Ankara',
    engel_durumu: 'VAR',
    engel_belgesi_var_mi: 'EVET'
  },
  {
    ogrenci_no: '213301003',
    genel_akademik_not_ortalamasi: null,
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
