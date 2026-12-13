export const OFFICE_HOUR_DAYS = [
  { value: 'PAZARTESI', label: 'Pazartesi' },
  { value: 'SALI', label: 'Salı' },
  { value: 'CARSAMBA', label: 'Çarşamba' },
  { value: 'PERSEMBE', label: 'Perşembe' },
  { value: 'CUMA', label: 'Cuma' }
];

export const OFFICE_HOUR_DAY_LABELS = Object.fromEntries(
  OFFICE_HOUR_DAYS.map((day) => [day.value, day.label])
);

const DAY_ORDER = new Map(OFFICE_HOUR_DAYS.map((day, idx) => [day.value, idx]));
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function sortOfficeHours(slots = []) {
  return [...slots].sort((a, b) => {
    const dayDiff = (DAY_ORDER.get(a.gun) ?? 99) - (DAY_ORDER.get(b.gun) ?? 99);
    return dayDiff !== 0 ? dayDiff : String(a.baslangic_saati || '').localeCompare(String(b.baslangic_saati || ''));
  });
}

export function validateOfficeHoursSlots(slots = []) {
  if (!Array.isArray(slots)) {
    return 'Görüşme saatleri listesi geçersiz.';
  }
  const byDay = new Map();

  for (let idx = 0; idx < slots.length; idx += 1) {
    const slot = slots[idx] || {};
    const gun = String(slot.gun || '').trim().toUpperCase();
    const baslangic = String(slot.baslangic_saati || '').trim();
    const bitis = String(slot.bitis_saati || '').trim();

    if (!DAY_ORDER.has(gun)) {
      return `${idx + 1}. satırda geçerli bir gün seçiniz.`;
    }
    if (!TIME_REGEX.test(baslangic) || !TIME_REGEX.test(bitis)) {
      return `${idx + 1}. satırda başlangıç ve bitiş saatlerini SS:DD biçiminde giriniz.`;
    }
    if (baslangic >= bitis) {
      return `${idx + 1}. satırda bitiş saati başlangıç saatinden sonra olmalıdır.`;
    }

    const existing = byDay.get(gun) || [];
    for (const other of existing) {
      if (baslangic < other.bitis && other.baslangic < bitis) {
        const dayLabel = OFFICE_HOUR_DAY_LABELS[gun] || gun;
        return `${dayLabel} günü için ${baslangic}-${bitis} ile ${other.baslangic}-${other.bitis} saatleri çakışıyor.`;
      }
    }
    existing.push({ baslangic, bitis });
    byDay.set(gun, existing);
  }

  return null;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildOfficeHoursPrintHtml({
  title = 'Danışman Görüşme Saatleri',
  subtitle = '',
  rows = [],
  includeAdvisorColumn = true,
  printedDate = new Date().toLocaleDateString('tr-TR')
}) {
  const safeTitle = escapeHtml(title);
  const safeSubtitle = escapeHtml(subtitle);
  const safeDate = escapeHtml(printedDate);

  const tableRows = rows.length === 0
    ? `<tr><td colspan="${includeAdvisorColumn ? 4 : 3}" style="text-align:center;color:#64748b;padding:18px;">Kayıtlı görüşme saati bulunmamaktadır.</td></tr>`
    : rows.map((row) => `
      <tr>
        ${includeAdvisorColumn ? `<td><strong>${escapeHtml(row.danisman_ad_soyad || '')}</strong><div style="font-size:11px;color:#64748b;">${escapeHtml(row.danisman_eposta || '')}</div></td>` : ''}
        <td>${escapeHtml(OFFICE_HOUR_DAY_LABELS[row.gun] || row.gun || '')}</td>
        <td style="white-space:nowrap;font-weight:600;">${escapeHtml(row.baslangic_saati || '')} – ${escapeHtml(row.bitis_saati || '')}</td>
        <td>${escapeHtml(row.aciklama || '—')}</td>
      </tr>
    `).join('');

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; margin: 0; font-size: 12px; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #003366; padding-bottom: 10px; margin-bottom: 14px; }
    .header h1 { margin: 0; font-size: 16px; color: #003366; }
    .header .inst { font-size: 11px; color: #475569; margin-bottom: 3px; font-weight: 700; letter-spacing: 0.02em; }
    .header .sub { font-size: 12px; color: #334155; margin-top: 3px; }
    .date { font-size: 11px; color: #475569; text-align: right; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #f1f5f9; color: #003366; font-size: 11px; text-transform: uppercase; text-align: left; padding: 8px 10px; border: 1px solid #cbd5e1; }
    td { padding: 8px 10px; border: 1px solid #cbd5e1; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .footer { margin-top: 18px; font-size: 10px; color: #64748b; text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="inst">T.C. SELÇUK ÜNİVERSİTESİ — TEKNOLOJİ FAKÜLTESİ</div>
      <h1>${safeTitle}</h1>
      ${safeSubtitle ? `<div class="sub">${safeSubtitle}</div>` : ''}
    </div>
    <div class="date">Tarih: ${safeDate}</div>
  </div>
  <table>
    <thead>
      <tr>
        ${includeAdvisorColumn ? '<th>Akademik Danışman</th>' : ''}
        <th>Gün</th>
        <th>Saat Aralığı</th>
        <th>Açıklama</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows}
    </tbody>
  </table>
  <div class="footer">Öğrenci Danışmanlık Otomasyonu · Çıktı Tarihi: ${safeDate}</div>
</body>
</html>`;
}

export function printOfficeHoursReport(options) {
  const html = buildOfficeHoursPrintHtml(options);
  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) {
    throw new Error('Yazdırma penceresi açılamadı. Tarayıcınızın açılır pencere (popup) iznini kontrol ediniz.');
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 150);
}

export async function createOfficeHoursWorkbook(rows = [], sheetTitle = 'Görüşme Saatleri') {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetTitle.slice(0, 31));
  worksheet.columns = [
    { header: 'Akademik Danışman', key: 'danisman', width: 28 },
    { header: 'E-Posta', key: 'eposta', width: 28 },
    { header: 'Gün', key: 'gun', width: 14 },
    { header: 'Başlangıç', key: 'baslangic', width: 12 },
    { header: 'Bitiş', key: 'bitis', width: 12 },
    { header: 'Açıklama', key: 'aciklama', width: 34 }
  ];
  worksheet.addRows(rows.map((row) => ({
    danisman: row.danisman_ad_soyad || '',
    eposta: row.danisman_eposta || '',
    gun: OFFICE_HOUR_DAY_LABELS[row.gun] || row.gun || '',
    baslangic: row.baslangic_saati || '',
    bitis: row.bitis_saati || '',
    aciklama: row.aciklama || ''
  })));
  worksheet.getRow(1).font = { bold: true };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  return workbook.xlsx.writeBuffer();
}
