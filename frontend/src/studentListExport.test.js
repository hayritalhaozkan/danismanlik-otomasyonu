import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { createStudentListWorkbook } from './studentListExport.js';

test('student export contains only supplied filtered rows and relevant criteria', async () => {
  const students = [
    {
      ogrenci_no: '213301001',
      ad_soyad: 'Ali Kaya',
      sinif: 3,
      ogretim_turu: 'N.Ö.',
      genel_akademik_not_ortalamasi: 3.65,
      dogum_yeri: 'Ankara',
      dogum_tarihi: '2004-04-15',
      uyruk: 'T.C.',
      onceki_mezun_okul: 'Selçuk Anadolu Lisesi',
      aile_ili: 'Ankara',
      kan_grubu: 'AB Rh+',
      sehit_gazi_cocugu: 'HAYIR',
      engel_durumu: 'VAR',
      engel_belgesi_var_mi: 'HAYIR',
      burs_aliyor_mu: 'EVET',
      ogrenim_kredisi_aliyor_mu: 'HAYIR'
    },
    { ogrenci_no: '213301002', ad_soyad: 'Ayşe Demir' }
  ];
  const bytes = await createStudentListWorkbook(students);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(bytes));
  const worksheet = workbook.worksheets[0];
  const rows = worksheet.getSheetValues().slice(1).map((row) => row.slice(1));

  assert.equal(worksheet.rowCount, 3);
  assert.deepEqual(rows[0], [
    'Öğrenci No',
    'Ad Soyad',
    'Sınıf',
    'Öğretim Türü',
    'GANO',
    'Doğum Yeri',
    'Doğum Tarihi',
    'Uyruk',
    'Önceki Mezun Olduğu Okul',
    'Ailenin Yaşadığı İl',
    'Kan Grubu',
    'Şehit/Gazi Yakını',
    'Engellilik Durumu',
    'Burs Alıyor mu?',
    'Öğrenim Kredisi Alıyor mu?'
  ]);
  assert.deepEqual(rows[1], [
    '213301001',
    'Ali Kaya',
    3,
    'N.Ö.',
    3.65,
    'Ankara',
    '2004-04-15',
    'T.C.',
    'Selçuk Anadolu Lisesi',
    'Ankara',
    'AB Rh+',
    'HAYIR',
    'Belgesiz',
    'EVET',
    'HAYIR'
  ]);
  assert.equal(rows[2][12], 'Belirtilmedi');
});
