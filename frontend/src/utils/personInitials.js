const ACADEMIC_TITLE_TOKENS = new Set([
  'prof',
  'doç',
  'doc',
  'dr',
  'yrd',
  'öğr',
  'ogr',
  'üyesi',
  'uyesi',
  'üye',
  'uye',
  'gör',
  'gor',
  'arş',
  'ars',
  'uzm',
  'okt',
  'öğretim',
  'ogretim',
  'araştırma',
  'arastirma',
  'görevlisi',
  'gorevlisi'
]);

function isTitleToken(token) {
  const cleaned = String(token || '')
    .replace(/\.+$/g, '')
    .toLocaleLowerCase('tr-TR');
  return ACADEMIC_TITLE_TOKENS.has(cleaned);
}

/**
 * Strips leading Turkish academic titles (Prof., Doç., Dr., Öğr. Üyesi, etc.)
 * and returns the first-name + last-name initials in Turkish uppercase.
 */
export function getPersonInitials(fullName, fallback = '') {
  const rawParts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (rawParts.length === 0) return fallback;

  let startIdx = 0;
  while (startIdx < rawParts.length && isTitleToken(rawParts[startIdx])) {
    startIdx += 1;
  }

  const nameParts = startIdx < rawParts.length ? rawParts.slice(startIdx) : rawParts;
  if (nameParts.length === 1) {
    return nameParts[0].charAt(0).toLocaleUpperCase('tr-TR') || fallback;
  }

  const first = nameParts[0].charAt(0);
  const last = nameParts[nameParts.length - 1].charAt(0);
  return `${first}${last}`.toLocaleUpperCase('tr-TR') || fallback;
}
