import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTRY_NAMES,
  DEFAULT_COUNTRY,
  OTHER_OPTION,
  getCitiesForCountry,
  getCityOptionsForCountry,
  inferCountryForCity,
  isKnownCountry
} from './locationData.js';

test('includes all world countries in Turkish with Türkiye first and Diğer last', () => {
  assert.equal(DEFAULT_COUNTRY, 'Türkiye');
  assert.equal(COUNTRY_NAMES[0], 'Türkiye');
  assert.equal(COUNTRY_NAMES[COUNTRY_NAMES.length - 1], OTHER_OPTION);
  assert.ok(COUNTRY_NAMES.length > 200);
  assert.equal(isKnownCountry('Türkiye'), true);
  assert.equal(isKnownCountry('Japonya'), true);
  assert.equal(isKnownCountry('Diğer'), false);
});

test('Türkiye contains all 81 provinces with proper Turkish spelling', () => {
  const turkeyCities = getCitiesForCountry('Türkiye');
  assert.equal(turkeyCities.length, 81);
  assert.ok(turkeyCities.includes('Konya'));
  assert.ok(turkeyCities.includes('İstanbul'));
  assert.ok(turkeyCities.includes('Şanlıurfa'));
});

test('returns states/cities for any world country and appends Diğer option', () => {
  const japanCities = getCitiesForCountry('Japonya');
  assert.ok(japanCities.length > 30);

  const options = getCityOptionsForCountry('Türkiye', 'Özel İlçe');
  assert.equal(options[0], 'Özel İlçe');
  assert.equal(options[options.length - 1], OTHER_OPTION);
  assert.equal(options.length, 83);
});

test('inferCountryForCity detects country from existing city values', () => {
  assert.equal(inferCountryForCity('Konya'), 'Türkiye');
  assert.equal(inferCountryForCity('Aşkabat'), 'Türkmenistan');
  assert.equal(inferCountryForCity('Bakü'), 'Azerbaycan');
  assert.equal(inferCountryForCity(''), 'Türkiye');
});
