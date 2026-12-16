import {
  calculateScholarshipScore,
  getStudentScholarshipsTotal,
  getStudentTotalSiblings
} from './scholarshipScoring.js';

const STUDENT_COLUMNS = [
  { header: 'Öğrenci No', key: 'ogrenciNo', width: 16 },
  { header: 'Ad Soyad', key: 'adSoyad', width: 26 },
  { header: 'T.C. Kimlik No', key: 'tcKimlikNo', width: 16 },
  { header: 'Fakülte', key: 'fakulte', width: 26 },
  { header: 'Bölüm', key: 'bolum', width: 30 },
  { header: 'Öğretim Türü', key: 'ogretimTuru', width: 14 },
  { header: 'Sınıf', key: 'sinif', width: 10 },
  { header: 'GANO', key: 'gano', width: 10 },
  { header: 'Öğrenim Durumu', key: 'ogrenimDurumu', width: 20 },
  { header: 'Mezun Olabilir', key: 'mezunOlabilir', width: 15 },
  { header: 'Danışman', key: 'danisman', width: 26 },
  { header: 'Cep Tel No', key: 'cepTel', width: 18 },
  { header: 'E-Posta', key: 'eposta', width: 28 },
  { header: 'Kan Grubu', key: 'kanGrubu', width: 12 },
  { header: 'Uyruk', key: 'uyruk', width: 16 },
  { header: 'Doğum Yeri', key: 'dogumYeri', width: 18 },
  { header: 'Doğum Tarihi', key: 'dogumTarihi', width: 15 },
  { header: 'Önceki Mezun Olduğu Okul', key: 'oncekiOkul', width: 28 },
  { header: 'İkametgah Türü', key: 'ikametTuru', width: 20 },
  { header: 'Konya İkametgah Adresi', key: 'adres', width: 36 },
  { header: 'Ailenin Yaşadığı İl', key: 'aileIli', width: 18 },
  { header: 'Aile Telefonu', key: 'aileTelefon', width: 18 },
  { header: 'Aile Ev Adresi', key: 'aileAdres', width: 36 },
  { header: 'Engellilik Durumu', key: 'engelDurumu', width: 24 },
  { header: 'Engel Oranı (%)', key: 'engelOrani', width: 15 },
  { header: 'Engel Açıklaması', key: 'engelAciklama', width: 26 },
  { header: 'Kronik Hastalık', key: 'kronikHastalik', width: 18 },
  { header: 'Kronik Hastalık Açıklaması', key: 'kronikAciklama', width: 26 },
  { header: 'Şehit/Gazi Yakını', key: 'sehitGazi', width: 18 },
  { header: 'Yetiştirme Yurdu', key: 'yetistirmeYurdu', width: 18 },
  { header: 'Anne Adı Soyadı', key: 'anneAdSoyad', width: 24 },
  { header: 'Anne Cep Tel', key: 'anneCepTel', width: 18 },
  { header: 'Anne Hayatta Olma', key: 'anneHayatta', width: 18 },
  { header: 'Anne Vefat Yılı', key: 'anneVefatYili', width: 15 },
  { header: 'Anne Mesleği', key: 'anneMeslek', width: 20 },
  { header: 'Anne İş Yeri', key: 'anneIsyeri', width: 22 },
  { header: 'Anne Öğrenim Durumu', key: 'anneOgrenim', width: 18 },
  { header: 'Anne Sosyal Güvence', key: 'anneSosyalGuvence', width: 18 },
  { header: 'Anne Aylık Geliri (TL)', key: 'anneGelir', width: 18 },
  { header: 'Baba Adı Soyadı', key: 'babaAdSoyad', width: 24 },
  { header: 'Baba Cep Tel', key: 'babaCepTel', width: 18 },
  { header: 'Baba Hayatta Olma', key: 'babaHayatta', width: 18 },
  { header: 'Baba Vefat Yılı', key: 'babaVefatYili', width: 15 },
  { header: 'Baba Mesleği', key: 'babaMeslek', width: 20 },
  { header: 'Baba İş Yeri', key: 'babaIsyeri', width: 22 },
  { header: 'Baba Öğrenim Durumu', key: 'babaOgrenim', width: 18 },
  { header: 'Baba Sosyal Güvence', key: 'babaSosyalGuvence', width: 18 },
  { header: 'Baba Aylık Geliri (TL)', key: 'babaGelir', width: 18 },
  { header: 'Anne-Baba Birlikteliği', key: 'anneBabaBirlikte', width: 20 },
  { header: 'Ailede Engelli Birey', key: 'ailedeEngelli', width: 20 },
  { header: 'Ailede Engelli Açıklaması', key: 'ailedeEngelliAciklama', width: 26 },
  { header: 'Aile Aylık Geliri (TL)', key: 'aileGelir', width: 18 },
  { header: 'Ailenin Oturduğu Ev', key: 'aileEvi', width: 24 },
  { header: 'Ailenin Sahip Olduğu Mülkler', key: 'aileMulkleri', width: 28 },
  { header: 'İlk/Ortaokul Kardeş', key: 'kardesIlk', width: 18 },
  { header: 'Lise Kardeş', key: 'kardesLise', width: 14 },
  { header: 'Üni (Kent İçi) Kardeş', key: 'kardesUniIci', width: 18 },
  { header: 'Üni (Kent Dışı) Kardeş', key: 'kardesUniDisi', width: 18 },
  { header: 'Toplam Kardeş Sayısı', key: 'toplamKardes', width: 18 },
  { header: 'Burs Alıyor mu?', key: 'burs', width: 16 },
  { header: 'Toplam Burs Tutarı (TL)', key: 'bursToplam', width: 20 },
  { header: 'Burs Kurumları ve Tutarları', key: 'bursDetay', width: 34 },
  { header: 'Öğrenim Kredisi Alıyor mu?', key: 'kredi', width: 22 },
  { header: 'Öğrenim Kredisi Tutarı (TL)', key: 'krediMiktari', width: 22 },
  { header: 'Çalışıyor mu?', key: 'calisiyor', width: 16 },
  { header: 'Çalışma Geliri (TL)', key: 'calismaGeliri', width: 18 },
  { header: 'Burs Puanı', key: 'bursPuani', width: 14 },
  { header: 'Öncelikli Grup', key: 'oncelikliGrup', width: 28 }
];

function getDisabilityLabel(student) {
  if (student.engel_durumu === 'YOK') return 'Engel bildirimi yok';
  if (student.engel_durumu !== 'VAR') return 'Belirtilmedi';
  if (student.engel_belgesi_var_mi === 'EVET') return 'Belgeli';
  if (student.engel_belgesi_var_mi === 'HAYIR') return 'Belgesiz';
  return 'Belge durumu belirtilmemiş';
}

function formatHousingLabel(student) {
  if (!student.ikamet_turu) return '';
  if (student.ikamet_turu === 'Diğer' && student.ikamet_diger_aciklama) {
    return `Diğer (${student.ikamet_diger_aciklama})`;
  }
  return student.ikamet_turu;
}

function formatScholarshipsDetail(student) {
  if (Array.isArray(student.burslar) && student.burslar.length > 0) {
    return student.burslar
      .filter((item) => item && (item.kurum || Number(item.miktar) > 0))
      .map((item) => `${item.kurum || 'Diğer'}: ${Number(item.miktar) || 0} TL`)
      .join(', ');
  }
  return student.burs_aliyor_mu === 'EVET' && student.burs_miktari
    ? `${student.burs_miktari} TL`
    : '';
}

function columnIndexToLetter(index) {
  let num = index;
  let letters = '';
  while (num > 0) {
    const rem = (num - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters;
}

function mapStudentRow(student, criteria) {
  const score = calculateScholarshipScore(student, criteria);
  return {
    ogrenciNo: student.ogrenci_no || '',
    adSoyad: student.ad_soyad || '',
    tcKimlikNo: student.tc_kimlik_no || '',
    fakulte: student.fakulte || '',
    bolum: student.bolum || '',
    ogretimTuru: student.ogretim_turu || '',
    sinif: student.sinif ?? '',
    gano: student.gano ?? '',
    ogrenimDurumu: student.ogrenim_durumu || '',
    mezunOlabilir: student.mezun_olabilir === true ? 'Evet' : 'Hayır',
    danisman: student.danisman || '',
    cepTel: student.cep_tel || '',
    eposta: student.eposta || '',
    kanGrubu: student.kan_grubu || '',
    uyruk: student.uyruk || '',
    dogumYeri: student.dogum_yeri || '',
    dogumTarihi: student.dogum_tarihi || '',
    oncekiOkul: student.onceki_mezun_okul || '',
    ikametTuru: formatHousingLabel(student),
    adres: student.adres || '',
    aileIli: student.aile_ili || '',
    aileTelefon: student.aile_telefon || '',
    aileAdres: student.aile_adres || '',
    engelDurumu: getDisabilityLabel(student),
    engelOrani: student.engel_durumu === 'VAR' ? (student.engel_orani || '') : '',
    engelAciklama: student.engel_durumu === 'VAR' ? (student.engel_aciklama || '') : '',
    kronikHastalik: student.kronik_hastalik_durumu || '',
    kronikAciklama: student.kronik_hastalik_durumu === 'VAR' ? (student.kronik_hastalik_aciklama || '') : '',
    sehitGazi: student.sehit_gazi_cocugu || '',
    yetistirmeYurdu: student.yetistirme_yurdu || '',
    anneAdSoyad: student.anne_ad_soyad || '',
    anneCepTel: student.anne_cep_tel || '',
    anneHayatta: student.anne_hayatta || '',
    anneVefatYili: student.anne_hayatta === 'VEFAT' ? (student.anne_vefat_yili || '') : '',
    anneMeslek: student.anne_meslek || '',
    anneIsyeri: student.anne_isyeri || '',
    anneOgrenim: student.anne_ogrenim_durumu || '',
    anneSosyalGuvence: student.anne_sosyal_guvence || '',
    anneGelir: student.anne_aylik_gelir ?? 0,
    babaAdSoyad: student.baba_ad_soyad || '',
    babaCepTel: student.baba_cep_tel || '',
    babaHayatta: student.baba_hayatta || '',
    babaVefatYili: student.baba_hayatta === 'VEFAT' ? (student.baba_vefat_yili || '') : '',
    babaMeslek: student.baba_meslek || '',
    babaIsyeri: student.baba_isyeri || '',
    babaOgrenim: student.baba_ogrenim_durumu || '',
    babaSosyalGuvence: student.baba_sosyal_guvence || '',
    babaGelir: student.baba_aylik_gelir ?? 0,
    anneBabaBirlikte: student.anne_baba_birlikte_mi || '',
    ailedeEngelli: student.ailede_engelli_birey || '',
    ailedeEngelliAciklama: student.ailede_engelli_aciklama || '',
    aileGelir: student.aile_aylik_gelir ?? 0,
    aileEvi: student.aile_oturdugu_ev || '',
    aileMulkleri: student.aile_mulkleri || '',
    kardesIlk: student.kardes_okul_oncesi_ilkogretim ?? 0,
    kardesLise: student.kardes_lise ?? 0,
    kardesUniIci: student.kardes_uni_kent_ici ?? 0,
    kardesUniDisi: student.kardes_uni_kent_disi ?? 0,
    toplamKardes: getStudentTotalSiblings(student),
    burs: student.burs_aliyor_mu || '',
    bursToplam: getStudentScholarshipsTotal(student),
    bursDetay: formatScholarshipsDetail(student),
    kredi: student.ogrenim_kredisi_aliyor_mu || '',
    krediMiktari: student.ogrenim_kredisi_aliyor_mu === 'EVET' ? (student.ogrenim_kredisi_miktari ?? 0) : 0,
    calisiyor: student.calisiyor_musunuz || '',
    calismaGeliri: student.calisiyor_musunuz === 'EVET' ? (student.calisma_gelir_miktari ?? 0) : 0,
    bursPuani: score.toplam,
    oncelikliGrup: score.oncelikli_nedenler.join(', ')
  };
}

export async function createStudentListWorkbook(students, criteria) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Filtrelenen Öğrenciler');
  worksheet.columns = STUDENT_COLUMNS;
  worksheet.addRows(students.map((student) => mapStudentRow(student, criteria)));
  worksheet.getRow(1).font = { bold: true };
  worksheet.autoFilter = { from: 'A1', to: `${columnIndexToLetter(STUDENT_COLUMNS.length)}1` };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  return workbook.xlsx.writeBuffer();
}

const NOTE_TYPE_LABELS = {
  GENEL: 'Genel',
  AKADEMIK: 'Akademik',
  BURSLAR: 'Burs',
  GORUSME: 'Görüşme'
};

function formatNoteDate24(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

export async function createSingleStudentWorkbook(student, criteria, notes = []) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Öğrenci Bilgi Formu');
  worksheet.columns = [
    { header: 'Bilgi Alanı', key: 'alan', width: 34 },
    { header: 'Değer', key: 'deger', width: 56 }
  ];

  const rowData = mapStudentRow(student, criteria);
  const score = calculateScholarshipScore(student, criteria);

  const rows = [
    ...STUDENT_COLUMNS.map((col) => ({
      alan: col.header,
      deger: rowData[col.key] === '' || rowData[col.key] === undefined ? '—' : rowData[col.key]
    })),
    { alan: 'Burs Puanı Dökümü — Ekonomik', deger: `${score.detay.ekonomik} Puan` },
    { alan: 'Burs Puanı Dökümü — Aile', deger: `${score.detay.aile} Puan` },
    { alan: 'Burs Puanı Dökümü — Barınma', deger: `${score.detay.barinma} Puan` },
    { alan: 'Burs Puanı Dökümü — Kardeş', deger: `${score.detay.kardes} Puan` },
    { alan: 'Burs Puanı Dökümü — Burs / İş', deger: `${score.detay.gelir_burs} Puan` },
    { alan: 'Burs Puanı Dökümü — GANO', deger: `${score.detay.akademik} Puan` },
    { alan: 'Burs Puanı Dökümü — Öncelikli Ek Puan', deger: `${score.oncelikli_ek_puan} Puan` }
  ];

  worksheet.addRows(rows);
  worksheet.getRow(1).font = { bold: true };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];

  // 2. Sayfa: Danışman Notları (notu alan danışman bilgisiyle)
  const notesSheet = workbook.addWorksheet('Danışman Notları');
  notesSheet.columns = [
    { header: 'Tarih', key: 'tarih', width: 18 },
    { header: 'Not Türü', key: 'not_turu', width: 14 },
    { header: 'Notu Alan Danışman', key: 'yazan_danisman', width: 28 },
    { header: 'Danışman E-posta', key: 'yazan_eposta', width: 28 },
    { header: 'Not İçeriği', key: 'icerik', width: 56 },
    { header: 'Son Güncelleyen Danışman', key: 'guncelleyen_danisman', width: 28 },
    { header: 'Güncellenme Tarihi', key: 'guncellenme_tarihi', width: 18 }
  ];

  const noteList = Array.isArray(notes) ? notes : [];
  if (noteList.length === 0) {
    notesSheet.addRow({
      tarih: '—',
      not_turu: '—',
      yazan_danisman: '—',
      yazan_eposta: '—',
      icerik: 'Bu öğrenci için kayıtlı danışman notu bulunmamaktadır.',
      guncelleyen_danisman: '—',
      guncellenme_tarihi: '—'
    });
  } else {
    notesSheet.addRows(
      noteList.map((note) => ({
        tarih: formatNoteDate24(note.olusturulma_tarihi),
        not_turu: NOTE_TYPE_LABELS[note.not_turu] || note.not_turu || 'Genel',
        yazan_danisman: note.yazan_danisman_ad_soyad || '—',
        yazan_eposta: note.yazan_danisman_sicil_no || '—',
        icerik: note.icerik || '',
        guncelleyen_danisman: note.guncelleyen_danisman_ad_soyad || '—',
        guncellenme_tarihi: note.guncelleyen_danisman_ad_soyad
          ? formatNoteDate24(note.guncellenme_tarihi)
          : '—'
      }))
    );
  }

  notesSheet.getRow(1).font = { bold: true };
  notesSheet.getColumn('icerik').alignment = { wrapText: true, vertical: 'top' };
  notesSheet.views = [{ state: 'frozen', ySplit: 1 }];

  return workbook.xlsx.writeBuffer();
}
