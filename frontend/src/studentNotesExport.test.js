import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { createNotesCsv, createNotesWorkbook } from './studentNotesExport.js';

const notes = [{
  ogrenci_no: '202633001',
  not_turu: 'GENEL',
  icerik: 'Toplantı, yapıldı.\nTakip edilecek.',
  olusturulma_tarihi: '2026-12-02T15:40:00.000Z',
  yazan_danisman_sicil_no: '7121',
  yazan_danisman_ad_soyad: 'Doç. Dr. Ecrin Karaca',
  guncelleyen_danisman_sicil_no: null,
  guncelleyen_danisman_ad_soyad: null
}];
const studentsByNo = new Map([
  ['202633001', { ogrenci_no: '202633001', ad_soyad: 'Erkan Yavuz' }]
]);

test('CSV export includes student and note metadata and escapes delimiters', () => {
  const csv = createNotesCsv(notes, studentsByNo);

  assert.equal(
    csv,
    '\uFEFF"Öğrenci No","Öğrenci Adı Soyadı","Not Türü","Not İçeriği","Oluşturulma Tarihi","Yazan Danışman","Son Güncelleyen"\r\n' +
      '"202633001","Erkan Yavuz","Genel","Toplantı, yapıldı.\nTakip edilecek.","2026-12-02T15:40:00.000Z","Doç. Dr. Ecrin Karaca (7121)",""'
  );
});

test('CSV export marks formula-like note contents as text', () => {
  const csv = createNotesCsv([{ ...notes[0], icerik: '=HYPERLINK("https://example.test")' }], studentsByNo);

  assert.match(csv, /,"'=HYPERLINK\(""https:\/\/example\.test""\)"/);
});

test('XLSX export contains every note with the agreed columns', async () => {
  const workbookBytes = await createNotesWorkbook([
    ...notes,
    { ...notes[0], id: 2, icerik: '=1+1' }
  ], studentsByNo);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(workbookBytes));
  const worksheet = workbook.worksheets[0];
  const rows = worksheet.getSheetValues().slice(1).map((row) => row.slice(1));

  assert.deepEqual(rows[0], [
    'Öğrenci No',
    'Öğrenci Adı Soyadı',
    'Not Türü',
    'Not İçeriği',
    'Oluşturulma Tarihi',
    'Yazan Danışman',
    'Son Güncelleyen'
  ]);
  assert.deepEqual(rows[1], [
    '202633001',
    'Erkan Yavuz',
    'Genel',
    'Toplantı, yapıldı.\nTakip edilecek.',
    '2026-12-02T15:40:00.000Z',
    'Doç. Dr. Ecrin Karaca (7121)',
    ''
  ]);
  assert.equal(rows[2][3], '=1+1');
  assert.equal(worksheet.getCell('D3').type, ExcelJS.ValueType.String);
});
