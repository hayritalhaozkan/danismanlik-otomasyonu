const ZIMBRA_WEBMAIL_URL = 'https://ogrposta.selcuk.edu.tr/';

export function getStudentEmailRecipients(studentNumbers) {
  if (!Array.isArray(studentNumbers)) return [];

  return [...new Set(
    studentNumbers
      .filter((studentNumber) => typeof studentNumber === 'string' && /^\d+$/.test(studentNumber))
      .map((studentNumber) => `${studentNumber}@ogr.selcuk.edu.tr`)
  )];
}

export function createZimbraComposeUrl(studentNumbers, template = null, students = []) {
  const recipients = getStudentEmailRecipients(studentNumbers);
  if (recipients.length === 0) return null;

  const url = new URL(ZIMBRA_WEBMAIL_URL);
  url.searchParams.set('view', 'compose');
  url.searchParams.set('to', recipients.join(','));

  if (template?.subject || template?.body) {
    const student = students.length === 1
      ? students.find((item) => item.ogrenci_no === studentNumbers[0]) || students[0]
      : null;

    const replacements = {
      adSoyad: student?.ad_soyad || '',
      ogrenciNo: student?.ogrenci_no || '',
      sinif: student?.sinif ? String(student.sinif) : '',
      bolum: student?.bolum || '',
      gano: student?.gano !== undefined && student?.gano !== null ? String(student.gano) : ''
    };

    const renderTemplate = (value) => Object.entries(replacements).reduce(
      (text, [key, replacement]) => text
        .replaceAll(`{{${key}}}`, replacement)
        .replaceAll(`$${`{${key}}`}`, replacement),
      value || ''
    );

    if (template.subject?.trim()) {
      url.searchParams.set('subject', renderTemplate(template.subject));
    }
    if (template.body?.trim()) {
      url.searchParams.set('body', renderTemplate(template.body));
    }
  }
  return url.toString();
}

export function createStudentToAdvisorZimbraUrl(advisorEmail) {
  const email = String(advisorEmail || '').trim();
  if (!email) return null;

  const url = new URL(ZIMBRA_WEBMAIL_URL);
  url.searchParams.set('view', 'compose');
  url.searchParams.set('to', email);
  return url.toString();
}

export function addZimbraTemplate(templates, name, subject = '', body = '') {
  const nextTemplate = {
    id: `template-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: String(name || '').trim() || 'Adsız şablon',
    subject: String(subject || ''),
    body: String(body || '')
  };
  return [...(Array.isArray(templates) ? templates : []), nextTemplate];
}

export function updateZimbraTemplate(templates, templateId, patch) {
  return (Array.isArray(templates) ? templates : []).map((template) => (
    template.id === templateId ? { ...template, ...patch } : template
  ));
}

export function deleteZimbraTemplate(templates, templateId) {
  return (Array.isArray(templates) ? templates : []).filter((template) => template.id !== templateId);
}
