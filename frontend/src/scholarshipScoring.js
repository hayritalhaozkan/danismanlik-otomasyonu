export const DEFAULT_SCHOLARSHIP_CRITERIA = {
  net_asgari_ucret: 22104,
  ekonomik: {
    maks_puan: 40,
    esik_25: 40,
    esik_40: 30,
    esik_60: 20,
    esik_80: 10,
    ustu: 0
  },
  aile: {
    maks_puan: 20,
    ikisi_vefat_veya_yurt: 20,
    biri_vefat: 12,
    bosanmis_ayri: 8,
    ailede_engelli: 8
  },
  barinma: {
    maks_puan: 15,
    aile_kira: 6,
    ogrenci_ozel_yurt_ev: 9,
    ogrenci_kyk: 5,
    ogrenci_ailesiyle: 0
  },
  kardes: {
    maks_puan: 10,
    uni_kardes_basi: 4,
    uni_maks: 8,
    ilk_lise_kardes_basi: 2,
    ilk_lise_maks: 6
  },
  gelir_burs: {
    maks_puan: 10,
    burs_yok_calismiyor: 10,
    sadece_kredi: 7,
    karsiliksiz_burs: 2,
    calisiyor: 0
  },
  akademik: {
    maks_puan: 5,
    gano_300_veya_sinif1: 5,
    gano_250: 3,
    gano_200: 1,
    gano_alti: 0
  },
  oncelikli_grup: {
    ek_puan: 30,
    engel_orani_esik: 40
  }
};

export const STANDARD_SCHOLARSHIP_INSTITUTIONS = [
  'KYK Bursu'
];

export function mergeScholarshipCriteria(custom) {
  if (!custom || typeof custom !== 'object') {
    return structuredClone(DEFAULT_SCHOLARSHIP_CRITERIA);
  }
  return {
    net_asgari_ucret: Number(custom.net_asgari_ucret) > 0
      ? Number(custom.net_asgari_ucret)
      : DEFAULT_SCHOLARSHIP_CRITERIA.net_asgari_ucret,
    ekonomik: { ...DEFAULT_SCHOLARSHIP_CRITERIA.ekonomik, ...(custom.ekonomik || {}) },
    aile: { ...DEFAULT_SCHOLARSHIP_CRITERIA.aile, ...(custom.aile || {}) },
    barinma: { ...DEFAULT_SCHOLARSHIP_CRITERIA.barinma, ...(custom.barinma || {}) },
    kardes: { ...DEFAULT_SCHOLARSHIP_CRITERIA.kardes, ...(custom.kardes || {}) },
    gelir_burs: { ...DEFAULT_SCHOLARSHIP_CRITERIA.gelir_burs, ...(custom.gelir_burs || {}) },
    akademik: { ...DEFAULT_SCHOLARSHIP_CRITERIA.akademik, ...(custom.akademik || {}) },
    oncelikli_grup: { ...DEFAULT_SCHOLARSHIP_CRITERIA.oncelikli_grup, ...(custom.oncelikli_grup || {}) }
  };
}

export function getStudentTotalSiblings(student) {
  const sum =
    (Number(student?.kardes_okul_oncesi_ilkogretim) || 0) +
    (Number(student?.kardes_lise) || 0) +
    (Number(student?.kardes_uni_kent_ici) || 0) +
    (Number(student?.kardes_uni_kent_disi) || 0);
  return sum > 0 ? sum : (Number(student?.toplam_kardes_sayisi) || 0);
}

export function getHouseholdSize(student) {
  const motherAlive = student?.anne_hayatta === 'VEFAT' ? 0 : 1;
  const fatherAlive = student?.baba_hayatta === 'VEFAT' ? 0 : 1;
  const siblings = getStudentTotalSiblings(student);
  return Math.max(1, motherAlive + fatherAlive + 1 + siblings);
}

export function getStudentScholarshipsTotal(student) {
  if (Array.isArray(student?.burslar) && student.burslar.length > 0) {
    return student.burslar.reduce((sum, item) => sum + (Number(item?.miktar) || 0), 0);
  }
  return student?.burs_aliyor_mu === 'EVET' ? (Number(student?.burs_miktari) || 0) : 0;
}

export function hasAnyNonRepayableScholarship(student) {
  if (Array.isArray(student?.burslar) && student.burslar.some((item) => (Number(item?.miktar) || 0) > 0)) {
    return true;
  }
  return student?.burs_aliyor_mu === 'EVET';
}

export function calculateScholarshipScore(student, rawCriteria = DEFAULT_SCHOLARSHIP_CRITERIA) {
  const c = mergeScholarshipCriteria(rawCriteria);
  if (!student) {
    return {
      toplam: 0,
      temel_puan: 0,
      oncelikli_ek_puan: 0,
      oncelikli_nedenler: [],
      hane_kisi_sayisi: 1,
      kisi_basi_gelir: 0,
      detay: { ekonomik: 0, aile: 0, barinma: 0, kardes: 0, gelir_burs: 0, akademik: 0 }
    };
  }

  // A. Ekonomik Durum (Kişi başına gelir / Net Asgari Ücret)
  const haneKisiSayisi = getHouseholdSize(student);
  const aileGelir = Math.max(0, Number(student.aile_aylik_gelir) || 0);
  const kisiBasiGelir = Math.round(aileGelir / haneKisiSayisi);
  const oranYuzde = c.net_asgari_ucret > 0 ? (kisiBasiGelir / c.net_asgari_ucret) * 100 : 100;

  let ekonomik = Number(c.ekonomik.ustu) || 0;
  if (oranYuzde < 25) ekonomik = Number(c.ekonomik.esik_25) || 0;
  else if (oranYuzde <= 40) ekonomik = Number(c.ekonomik.esik_40) || 0;
  else if (oranYuzde <= 60) ekonomik = Number(c.ekonomik.esik_60) || 0;
  else if (oranYuzde <= 80) ekonomik = Number(c.ekonomik.esik_80) || 0;
  ekonomik = Math.min(Number(c.ekonomik.maks_puan) || 40, ekonomik);

  // B. Aile ve Sosyal Durum
  const anneVefat = student.anne_hayatta === 'VEFAT';
  const babaVefat = student.baba_hayatta === 'VEFAT';
  const yetistirmeYurdu = student.yetistirme_yurdu === 'EVET';
  let aile = 0;
  if ((anneVefat && babaVefat) || yetistirmeYurdu) {
    aile += Number(c.aile.ikisi_vefat_veya_yurt) || 0;
  } else if (anneVefat || babaVefat) {
    aile += Number(c.aile.biri_vefat) || 0;
  } else if (student.anne_baba_birlikte_mi === 'BOŞANMIŞ' || student.anne_baba_birlikte_mi === 'AYRI') {
    aile += Number(c.aile.bosanmis_ayri) || 0;
  }
  if (student.ailede_engelli_birey && student.ailede_engelli_birey !== 'YOK') {
    aile += Number(c.aile.ailede_engelli) || 0;
  }
  aile = Math.min(Number(c.aile.maks_puan) || 20, aile);

  // C. Barınma ve İkamet Durumu
  let barinma = 0;
  if (student.aile_oturdugu_ev === 'KİRA') {
    barinma += Number(c.barinma.aile_kira) || 0;
  }
  if (student.ikamet_turu === 'Özel Yurt' || student.ikamet_turu === 'Ev' || student.ikamet_turu === 'Diğer') {
    barinma += Number(c.barinma.ogrenci_ozel_yurt_ev) || 0;
  } else if (student.ikamet_turu === 'KYK Yurdu') {
    barinma += Number(c.barinma.ogrenci_kyk) || 0;
  } else if (student.ikamet_turu === 'Ailesiyle') {
    barinma += Number(c.barinma.ogrenci_ailesiyle) || 0;
  }
  barinma = Math.min(Number(c.barinma.maks_puan) || 15, barinma);

  // D. Okuyan Kardeş Sayısı
  const uniKardes = (Number(student.kardes_uni_kent_ici) || 0) + (Number(student.kardes_uni_kent_disi) || 0);
  const ilkLiseKardes = (Number(student.kardes_okul_oncesi_ilkogretim) || 0) + (Number(student.kardes_lise) || 0);
  const uniPuan = Math.min(Number(c.kardes.uni_maks) || 8, uniKardes * (Number(c.kardes.uni_kardes_basi) || 0));
  const ilkLisePuan = Math.min(Number(c.kardes.ilk_lise_maks) || 6, ilkLiseKardes * (Number(c.kardes.ilk_lise_kardes_basi) || 0));
  const kardes = Math.min(Number(c.kardes.maks_puan) || 10, uniPuan + ilkLisePuan);

  // E. Öğrencinin Gelir ve Burs Durumu (Çalışma: sadece çalışıyor / çalışmıyor)
  const calisiyor = student.calisiyor_musunuz === 'EVET';
  const karsiliksizBurs = hasAnyNonRepayableScholarship(student);
  const krediAliyor = student.ogrenim_kredisi_aliyor_mu === 'EVET';
  let gelirBurs = 0;
  if (calisiyor) {
    gelirBurs = Number(c.gelir_burs.calisiyor) || 0;
  } else if (karsiliksizBurs) {
    gelirBurs = Number(c.gelir_burs.karsiliksiz_burs) || 0;
  } else if (krediAliyor) {
    gelirBurs = Number(c.gelir_burs.sadece_kredi) || 0;
  } else {
    gelirBurs = Number(c.gelir_burs.burs_yok_calismiyor) || 0;
  }
  gelirBurs = Math.min(Number(c.gelir_burs.maks_puan) || 10, gelirBurs);

  // F. Akademik Başarı / AGNO
  const gano = Number(student.gano);
  const isFirstYear = Number(student.sinif) === 1;
  let akademik = Number(c.akademik.gano_alti) || 0;
  if (isFirstYear || (Number.isFinite(gano) && gano >= 3.0)) {
    akademik = Number(c.akademik.gano_300_veya_sinif1) || 0;
  } else if (Number.isFinite(gano) && gano >= 2.5) {
    akademik = Number(c.akademik.gano_250) || 0;
  } else if (Number.isFinite(gano) && gano >= 2.0) {
    akademik = Number(c.akademik.gano_200) || 0;
  }
  akademik = Math.min(Number(c.akademik.maks_puan) || 5, akademik);

  // G. Öncelikli Gruplar (+30 Ek Puan)
  const oncelikliNedenler = [];
  if (student.sehit_gazi_cocugu === 'EVET') oncelikliNedenler.push('Şehit / Gazi Çocuğu');
  if (yetistirmeYurdu) oncelikliNedenler.push('Yetiştirme Yurdu');
  const engelEsik = Number(c.oncelikli_grup.engel_orani_esik) || 40;
  if (student.engel_durumu === 'VAR' && Number(student.engel_orani) >= engelEsik) {
    oncelikliNedenler.push(`%${engelEsik}+ Engelli`);
  }
  const oncelikliEkPuan = oncelikliNedenler.length > 0 ? (Number(c.oncelikli_grup.ek_puan) || 0) : 0;

  const temelPuan = ekonomik + aile + barinma + kardes + gelirBurs + akademik;
  const toplam = temelPuan + oncelikliEkPuan;

  return {
    toplam,
    temel_puan: temelPuan,
    oncelikli_ek_puan: oncelikliEkPuan,
    oncelikli_nedenler: oncelikliNedenler,
    hane_kisi_sayisi: haneKisiSayisi,
    kisi_basi_gelir: kisiBasiGelir,
    detay: {
      ekonomik,
      aile,
      barinma,
      kardes,
      gelir_burs: gelirBurs,
      akademik
    }
  };
}
