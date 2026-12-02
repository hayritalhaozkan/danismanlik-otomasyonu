const NOTE_TYPE_LABELS = {
  GENEL: 'Genel',
  AKADEMIK: 'Akademik',
  BURSLAR: 'Burs',
  GORUSME: 'Görüşme'
};

const COLUMNS = [
  { header: 'Öğrenci No', key: 'ogrenciNo', width: 18 },
  { header: 'Öğrenci Adı Soyadı', key: 'ogrenciAdi', width: 26 },
  { header: 'Not Türü', key: 'notTuru', width: 18 },
  { header: 'Not İçeriği', key: 'icerik', width: 60 },
  { header: 'Oluşturulma Tarihi', key: 'olusturulmaTarihi', width: 26 },
  { header: 'Yazan Danışman', key: 'yazanDanisman', width: 30 },
  { header: 'Son Güncelleyen', key: 'guncelleyenDanisman', width: 30 }
];

function getStudent(studentsByNo, studentNo) {
  return studentsByNo instanceof Map ? studentsByNo.get(studentNo) : studentsByNo?.[studentNo];
}

function getAdvisorLabel(name, registrationNo) {
  if (!name && !registrationNo) return '';
  return `${name || ''}${registrationNo ? ` (${registrationNo})` : ''}`;
}

function toExportRows(notes, studentsByNo) {
  return notes.map((note) => {
    const student = getStudent(studentsByNo, note.ogrenci_no);
    return {
      ogrenciNo: note.ogrenci_no || student?.ogrenci_no || '',
      ogrenciAdi: note.ogrenci_ad_soyad || student?.ad_soyad || '',
      notTuru: NOTE_TYPE_LABELS[note.not_turu] || note.not_turu || '',
      icerik: note.icerik || '',
      olusturulmaTarihi: note.olusturulma_tarihi || '',
      yazanDanisman: getAdvisorLabel(
        note.yazan_danisman_ad_soyad,
        note.yazan_danisman_sicil_no
      ),
      guncelleyenDanisman: getAdvisorLabel(
        note.guncelleyen_danisman_ad_soyad,
        note.guncelleyen_danisman_sicil_no
      )
    };
  });
}

function csvEscape(value) {
  const text = String(value ?? '');
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function createNotesCsv(notes, studentsByNo) {
  const rows = toExportRows(notes, studentsByNo);
  const header = COLUMNS.map((column) => csvEscape(column.header)).join(',');
  const data = rows.map((row) => COLUMNS
    .map((column) => csvEscape(row[column.key]))
    .join(','));
  return `\uFEFF${[header, ...data].join('\r\n')}`;
}

export async function createNotesWorkbook(notes, studentsByNo) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Danışman Notları');
  worksheet.columns = COLUMNS;
  worksheet.addRows(toExportRows(notes, studentsByNo));
  worksheet.getRow(1).font = { bold: true };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  return workbook.xlsx.writeBuffer();
}
