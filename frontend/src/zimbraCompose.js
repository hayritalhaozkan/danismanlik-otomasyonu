const ZIMBRA_WEBMAIL_URL = 'https://ogrposta.selcuk.edu.tr/';

export function getStudentEmailRecipients(studentNumbers) {
  if (!Array.isArray(studentNumbers)) return [];

  return [...new Set(
    studentNumbers
      .filter((studentNumber) => typeof studentNumber === 'string' && /^\d+$/.test(studentNumber))
      .map((studentNumber) => `${studentNumber}@ogr.selcuk.edu.tr`)
  )];
}

export function createZimbraComposeUrl(studentNumbers) {
  const recipients = getStudentEmailRecipients(studentNumbers);
  if (recipients.length === 0) return null;

  const url = new URL(ZIMBRA_WEBMAIL_URL);
  url.searchParams.set('view', 'compose');
  url.searchParams.set('to', recipients.join(','));
  return url.toString();
}
