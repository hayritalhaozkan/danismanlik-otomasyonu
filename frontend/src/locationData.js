import { Country, State } from 'country-state-city';
import { COUNTRIES_CITIES as TURKISH_CURATED_CITIES } from './data/countriesCities.js';

export const DEFAULT_COUNTRY = 'Türkiye';
export const OTHER_OPTION = 'Diğer';

const regionNamesTr = typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
  ? new Intl.DisplayNames(['tr'], { type: 'region' })
  : null;

function getTurkishCountryName(country) {
  if (country.isoCode === 'TR') return DEFAULT_COUNTRY;
  try {
    const translated = regionNamesTr?.of(country.isoCode);
    if (translated && translated !== country.isoCode) {
      return translated;
    }
  } catch {
    // fallback to English name
  }
  return country.name;
}

const countryEntries = [];
const isoByCountryName = new Map();

for (const country of Country.getAllCountries()) {
  const trName = getTurkishCountryName(country);
  if (!isoByCountryName.has(trName)) {
    isoByCountryName.set(trName, country.isoCode);
    countryEntries.push({ name: trName, isoCode: country.isoCode });
  }
}

// KKTC ISO listesinde ayrı yer almadığı için açıkça eklenir
if (!isoByCountryName.has('Kuzey Kıbrıs Türk Cumhuriyeti')) {
  isoByCountryName.set('Kuzey Kıbrıs Türk Cumhuriyeti', 'KKTC');
  countryEntries.push({ name: 'Kuzey Kıbrıs Türk Cumhuriyeti', isoCode: 'KKTC' });
}

countryEntries.sort((a, b) => {
  if (a.name === DEFAULT_COUNTRY) return -1;
  if (b.name === DEFAULT_COUNTRY) return 1;
  if (a.name === 'Kuzey Kıbrıs Türk Cumhuriyeti') return -1;
  if (b.name === 'Kuzey Kıbrıs Türk Cumhuriyeti') return 1;
  return a.name.localeCompare(b.name, 'tr');
});

export const COUNTRY_NAMES = [...countryEntries.map((entry) => entry.name), OTHER_OPTION];

const citiesCache = new Map();

export function isKnownCountry(country) {
  return isoByCountryName.has(String(country || '').trim());
}

export function getCitiesForCountry(country = DEFAULT_COUNTRY) {
  const key = String(country || '').trim();
  if (!key || key === OTHER_OPTION) return [];
  if (citiesCache.has(key)) return citiesCache.get(key);

  let cities = [];
  if (key === DEFAULT_COUNTRY || key === 'Kuzey Kıbrıs Türk Cumhuriyeti') {
    cities = [...(TURKISH_CURATED_CITIES[key] || [])];
  } else {
    const isoCode = isoByCountryName.get(key);
    const curated = TURKISH_CURATED_CITIES[key] || [];
    const fromLibrary = isoCode
      ? State.getStatesOfCountry(isoCode).map((state) => state.name).filter(Boolean)
      : [];
    const seen = new Set();
    const merged = [];
    for (const item of [...curated, ...fromLibrary]) {
      const norm = item.trim().toLocaleLowerCase('tr-TR');
      if (norm && !seen.has(norm)) {
        seen.add(norm);
        merged.push(item.trim());
      }
    }
    cities = merged.sort((a, b) => a.localeCompare(b, 'tr'));
  }

  citiesCache.set(key, cities);
  return cities;
}

export function inferCountryForCity(city) {
  const normalized = String(city || '').trim().toLocaleLowerCase('tr-TR');
  if (!normalized) return DEFAULT_COUNTRY;

  for (const [country, cities] of Object.entries(TURKISH_CURATED_CITIES)) {
    if (cities.some((item) => item.toLocaleLowerCase('tr-TR') === normalized)) {
      return country;
    }
  }
  return DEFAULT_COUNTRY;
}

export function getCityOptionsForCountry(country, currentCity = '') {
  const cities = getCitiesForCountry(country);
  const current = String(currentCity || '').trim();
  const base = current &&
    current !== OTHER_OPTION &&
    !cities.some((item) => item.toLocaleLowerCase('tr-TR') === current.toLocaleLowerCase('tr-TR'))
    ? [current, ...cities]
    : cities;
  return [...base, OTHER_OPTION];
}
