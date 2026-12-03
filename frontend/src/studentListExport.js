const STUDENT_COLUMNS = [
  { header: 'Öğrenci No', key: 'ogrenciNo', width: 18 },
  { header: 'Ad Soyad', key: 'adSoyad', width: 28 },
  { header: 'Fakülte', key: 'fakulte', width: 28 },
  { header: 'Bölüm', key: 'bolum', width: 32 },
  { header: 'Sınıf', key: 'sinif', width: 12 },
  { header: 'GANO', key: 'gano', width: 12 },
  { header: 'Öğrenim Durumu', key: 'ogrenimDurumu', width: 24 },
  { header: 'Mezun Olabilir', key: 'mezunOlabilir', width: 18 },
  { header: 'Uyruk', key: 'uyruk', width: 20 },
  { header: 'Doğum Yeri', key: 'dogumYeri', width: 20 },
  { header: 'Doğum Tarihi', key: 'dogumTarihi', width: 18 },
  { header: 'Önceki Mezun Olduğu Okul', key: 'oncekiOkul', width: 32 },
  { header: 'Ailenin Yaşadığı İl', key: 'aileIli', width: 22 },
  { header: 'Kan Grubu', key: 'kanGrubu', width: 14 },
  { header: 'Şehit/Gazi Yakını', key: 'sehitGazi', width: 20 },
  { header: 'Engellilik Durumu', key: 'engelDurumu', width: 32 },
  { header: 'Burs Alıyor mu?', key: 'burs', width: 18 },
  { header: 'Öğrenim Kredisi Alıyor mu?', key: 'kredi', width: 28 }
];

function getDisabilityLabel(student) {
  if (student.engel_durumu === 'YOK') return 'Engel bildirimi yok';
  if (student.engel_durumu !== 'VAR') return 'Belirtilmedi';
  if (student.engel_belgesi_var_mi === 'EVET') return 'Belgeli';
  if (student.engel_belgesi_var_mi === 'HAYIR') return 'Belgesiz';
  return 'Belge durumu belirtilmemiş';
}

function mapStudentRow(student) {
  return {
    ogrenciNo: student.ogrenci_no || '',
    adSoyad: student.ad_soyad || '',
    sinif: student.sinif ?? '',
    fakulte: student.fakulte || '',
    bolum: student.bolum || '',
    gano: student.gano ?? '',
    ogrenimDurumu: student.ogrenim_durumu || '',
    mezunOlabilir: student.mezun_olabilir === true ? 'Evet' : 'Hayır',
    uyruk: student.uyruk || '',
    dogumYeri: student.dogum_yeri || '',
    dogumTarihi: student.dogum_tarihi || '',
    oncekiOkul: student.onceki_mezun_okul || '',
    aileIli: student.aile_ili || '',
    kanGrubu: student.kan_grubu || '',
    sehitGazi: student.sehit_gazi_cocugu || '',
    engelDurumu: getDisabilityLabel(student),
    burs: student.burs_aliyor_mu || '',
    kredi: student.ogrenim_kredisi_aliyor_mu || ''
  };
}

export async function createStudentListWorkbook(students) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Filtrelenen Öğrenciler');
  worksheet.columns = STUDENT_COLUMNS;
  worksheet.addRows(students.map(mapStudentRow));
  worksheet.getRow(1).font = { bold: true };
  worksheet.autoFilter = { from: 'A1', to: 'R1' };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  return workbook.xlsx.writeBuffer();
}
