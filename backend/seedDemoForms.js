const { logger } = require('./services/logger');

const seedLogger = logger.child({ module: 'seed' });

const HANDCRAFTED_STUDENT_FORMS = {
  '202633001': {
    tc_kimlik_no: '14829304712',
    ogretim_turu: 'N.Ö.',
    cep_tel: '532 418 29 10',
    eposta: 'erkan.yavuz07@gmail.com',
    kan_grubu: 'AB Rh+',
    ikamet_turu: 'KYK Yurdu',
    adres: 'Bosna Hersek Mah. Yeni İstanbul Cad. Selçuklu KYK Yurdu / KONYA',
    aile_ili: 'Ankara',
    aile_telefon: '535 712 44 08',
    aile_adres: 'Keçiören Etlik Mah. Adnan Yüksel Cad. No:42/8 ANKARA',
    dogum_yeri: 'Ankara',
    dogum_tarihi: '2007-03-14',
    onceki_mezun_okul: 'Ankara Fen Lisesi',
    engel_durumu: 'YOK',
    engel_belgesi_var_mi: '',
    kronik_hastalik_durumu: 'YOK',
    sehit_gazi_cocugu: 'EVET',
    yetistirme_yurdu: 'HAYIR',
    anne_ad_soyad: 'Fatma Yavuz',
    anne_cep_tel: '535 712 44 08',
    anne_meslek: 'Ev Hanımı',
    anne_sosyal_guvence: 'VAR',
    anne_isyeri: '',
    anne_aylik_gelir: 0,
    anne_ogrenim_durumu: 'Lise',
    anne_hayatta: 'SAĞ',
    baba_ad_soyad: 'Hasan Yavuz',
    baba_cep_tel: '533 601 88 21',
    baba_meslek: 'Emekli',
    baba_sosyal_guvence: 'VAR',
    baba_isyeri: '',
    baba_aylik_gelir: 18500,
    baba_ogrenim_durumu: 'Lise',
    baba_hayatta: 'SAĞ',
    anne_baba_birlikte_mi: 'BİRLİKTE',
    ailede_engelli_birey: 'YOK',
    aile_aylik_gelir: 18500,
    aile_oturdugu_ev: 'KİRA',
    aile_mulkleri: '',
    kardes_okul_oncesi_ilkogretim: 1,
    kardes_lise: 1,
    kardes_uni_kent_ici: 1,
    kardes_uni_kent_disi: 0,
    toplam_kardes_sayisi: 3,
    burs_aliyor_mu: 'HAYIR',
    burs_miktari: 0,
    burslar: [],
    ogrenim_kredisi_aliyor_mu: 'HAYIR',
    ogrenim_kredisi_miktari: 0,
    calisiyor_musunuz: 'HAYIR',
    calisma_gelir_miktari: 0
  },
  '210234084': {
    tc_kimlik_no: '99418273614',
    ogretim_turu: 'N.Ö.',
    cep_tel: '544 820 15 63',
    eposta: 'ayna.orazova03@gmail.com',
    kan_grubu: 'A Rh+',
    ikamet_turu: 'Özel Yurt',
    adres: 'Bosna Hersek Mah. Osmanlı Cad. No:18 Selçuklu / KONYA',
    aile_ili: 'İstanbul',
    aile_telefon: '542 310 77 45',
    aile_adres: 'Avcılar Merkez Mah. Marmara Cad. No:11/4 İSTANBUL',
    dogum_yeri: 'Aşkabat',
    dogum_tarihi: '2003-09-22',
    onceki_mezun_okul: 'Atatürk Anadolu Lisesi',
    engel_durumu: 'VAR',
    engel_orani: '45',
    engel_aciklama: 'Ortopedik engel',
    engel_belgesi_var_mi: 'EVET',
    kronik_hastalik_durumu: 'YOK',
    sehit_gazi_cocugu: 'HAYIR',
    yetistirme_yurdu: 'HAYIR',
    anne_ad_soyad: 'Gülbahar Orazova',
    anne_cep_tel: '542 310 77 45',
    anne_meslek: 'Tekstil İşçisi',
    anne_sosyal_guvence: 'VAR',
    anne_isyeri: 'Anadolu Tekstil',
    anne_aylik_gelir: 24000,
    anne_ogrenim_durumu: 'Lise',
    anne_hayatta: 'SAĞ',
    baba_ad_soyad: 'Murat Orazov',
    baba_cep_tel: '',
    baba_meslek: 'Serbest Meslek',
    baba_sosyal_guvence: 'YOK',
    baba_isyeri: '',
    baba_aylik_gelir: 0,
    baba_ogrenim_durumu: 'Ortaokul',
    baba_hayatta: 'VEFAT',
    baba_vefat_yili: '2019',
    anne_baba_birlikte_mi: 'BİRLİKTE',
    ailede_engelli_birey: 'YOK',
    aile_aylik_gelir: 24000,
    aile_oturdugu_ev: 'KİRA',
    aile_mulkleri: '',
    kardes_okul_oncesi_ilkogretim: 0,
    kardes_lise: 1,
    kardes_uni_kent_ici: 0,
    kardes_uni_kent_disi: 1,
    toplam_kardes_sayisi: 2,
    burs_aliyor_mu: 'EVET',
    burs_miktari: 5500,
    burslar: [
      { kurum: 'KYK Bursu', miktar: 3000 },
      { kurum: 'TEV Eğitim Bursu', miktar: 2500 }
    ],
    ogrenim_kredisi_aliyor_mu: 'HAYIR',
    ogrenim_kredisi_miktari: 0,
    calisiyor_musunuz: 'HAYIR',
    calisma_gelir_miktari: 0
  },
  '220234001': {
    tc_kimlik_no: '27519403826',
    ogretim_turu: 'N.Ö.',
    cep_tel: '505 634 92 14',
    eposta: 'furkan.tas42@gmail.com',
    kan_grubu: '0 Rh+',
    ikamet_turu: 'Ailesiyle',
    adres: 'Meram Yeni Yol Cad. No:112/5 Meram / KONYA',
    aile_ili: 'Konya',
    aile_telefon: '532 214 55 80',
    aile_adres: 'Meram Yeni Yol Cad. No:112/5 Meram / KONYA',
    dogum_yeri: 'Konya',
    dogum_tarihi: '2004-06-11',
    onceki_mezun_okul: 'Meram Anadolu Lisesi',
    engel_durumu: 'YOK',
    engel_belgesi_var_mi: '',
    kronik_hastalik_durumu: 'YOK',
    sehit_gazi_cocugu: 'HAYIR',
    yetistirme_yurdu: 'HAYIR',
    anne_ad_soyad: 'Zeynep Taş',
    anne_cep_tel: '532 214 55 81',
    anne_meslek: 'Öğretmen',
    anne_sosyal_guvence: 'VAR',
    anne_isyeri: 'MEB',
    anne_aylik_gelir: 42000,
    anne_ogrenim_durumu: 'Lisans',
    anne_hayatta: 'SAĞ',
    baba_ad_soyad: 'Ahmet Taş',
    baba_cep_tel: '532 214 55 80',
    baba_meslek: 'Mühendis',
    baba_sosyal_guvence: 'VAR',
    baba_isyeri: 'Konya Organize Sanayi',
    baba_aylik_gelir: 55000,
    baba_ogrenim_durumu: 'Lisans',
    baba_hayatta: 'SAĞ',
    anne_baba_birlikte_mi: 'BİRLİKTE',
    ailede_engelli_birey: 'YOK',
    aile_aylik_gelir: 97000,
    aile_oturdugu_ev: 'KENDİ EVİ',
    aile_mulkleri: 'Araba, Kira Getiren Ev',
    kardes_okul_oncesi_ilkogretim: 0,
    kardes_lise: 1,
    kardes_uni_kent_ici: 0,
    kardes_uni_kent_disi: 0,
    toplam_kardes_sayisi: 1,
    burs_aliyor_mu: 'HAYIR',
    burs_miktari: 0,
    burslar: [],
    ogrenim_kredisi_aliyor_mu: 'HAYIR',
    ogrenim_kredisi_miktari: 0,
    calisiyor_musunuz: 'EVET',
    calisma_gelir_miktari: 16000
  },
  '230234012': {
    tc_kimlik_no: '38491027548',
    ogretim_turu: 'İ.Ö.',
    cep_tel: '553 912 34 78',
    eposta: 'ceren.tunc35@gmail.com',
    kan_grubu: 'B Rh+',
    ikamet_turu: 'Ev',
    adres: 'Sancak Mah. Veysel Karani Cad. No:24/6 Selçuklu / KONYA',
    aile_ili: 'İzmir',
    aile_telefon: '536 440 19 22',
    aile_adres: 'Karşıyaka Bostanlı Mah. 1812 Sok. No:7/3 İZMİR',
    dogum_yeri: 'İzmir',
    dogum_tarihi: '2005-01-27',
    onceki_mezun_okul: 'Karşıyaka Anadolu Lisesi',
    engel_durumu: 'YOK',
    engel_belgesi_var_mi: '',
    kronik_hastalik_durumu: 'VAR',
    kronik_hastalik_aciklama: 'Alerjik Astım',
    sehit_gazi_cocugu: 'HAYIR',
    yetistirme_yurdu: 'HAYIR',
    anne_ad_soyad: 'Sevgi Tunç',
    anne_cep_tel: '536 440 19 22',
    anne_meslek: 'Muhasebe Elemanı',
    anne_sosyal_guvence: 'VAR',
    anne_isyeri: 'Ege Mali Müşavirlik',
    anne_aylik_gelir: 27000,
    anne_ogrenim_durumu: 'Önlisans',
    anne_hayatta: 'SAĞ',
    baba_ad_soyad: 'Kemal Tunç',
    baba_cep_tel: '533 881 20 11',
    baba_meslek: 'Serbest',
    baba_sosyal_guvence: 'YOK',
    baba_isyeri: '',
    baba_aylik_gelir: 0,
    baba_ogrenim_durumu: 'Lise',
    baba_hayatta: 'SAĞ',
    anne_baba_birlikte_mi: 'BOŞANMIŞ',
    ailede_engelli_birey: 'KARDEŞ',
    ailede_engelli_aciklama: '1 kardeş %50 işitme engelli',
    aile_aylik_gelir: 27000,
    aile_oturdugu_ev: 'KİRA',
    aile_mulkleri: '',
    kardes_okul_oncesi_ilkogretim: 1,
    kardes_lise: 0,
    kardes_uni_kent_ici: 0,
    kardes_uni_kent_disi: 1,
    toplam_kardes_sayisi: 2,
    burs_aliyor_mu: 'HAYIR',
    burs_miktari: 0,
    burslar: [],
    ogrenim_kredisi_aliyor_mu: 'EVET',
    ogrenim_kredisi_miktari: 3000,
    calisiyor_musunuz: 'HAYIR',
    calisma_gelir_miktari: 0
  },
  '240234020': {
    tc_kimlik_no: '49201837462',
    ogretim_turu: 'N.Ö.',
    cep_tel: '541 209 66 34',
    eposta: 'nur.yildiz38@gmail.com',
    kan_grubu: 'A Rh-',
    ikamet_turu: 'KYK Yurdu',
    adres: 'Bosna Hersek Mah. Alaeddin Keykubat Kampüsü Kız KYK / KONYA',
    aile_ili: 'Kayseri',
    aile_telefon: '538 119 42 50',
    aile_adres: 'Melikgazi Gültepe Mah. No:14/2 KAYSERİ',
    dogum_yeri: 'Kayseri',
    dogum_tarihi: '2006-05-09',
    onceki_mezun_okul: 'Kayseri Sosyal Bilimler Lisesi',
    engel_durumu: 'YOK',
    engel_belgesi_var_mi: '',
    kronik_hastalik_durumu: 'YOK',
    sehit_gazi_cocugu: 'HAYIR',
    yetistirme_yurdu: 'EVET',
    anne_ad_soyad: 'Ayşe Yıldız',
    anne_cep_tel: '',
    anne_meslek: '',
    anne_sosyal_guvence: 'YOK',
    anne_isyeri: '',
    anne_aylik_gelir: 0,
    anne_ogrenim_durumu: 'İlkokul',
    anne_hayatta: 'VEFAT',
    anne_vefat_yili: '2016',
    baba_ad_soyad: 'Mustafa Yıldız',
    baba_cep_tel: '',
    baba_meslek: '',
    baba_sosyal_guvence: 'YOK',
    baba_isyeri: '',
    baba_aylik_gelir: 0,
    baba_ogrenim_durumu: 'İlkokul',
    baba_hayatta: 'VEFAT',
    baba_vefat_yili: '2017',
    anne_baba_birlikte_mi: 'BİRLİKTE',
    ailede_engelli_birey: 'YOK',
    aile_aylik_gelir: 10000,
    aile_oturdugu_ev: 'LOJMAN',
    aile_mulkleri: '',
    kardes_okul_oncesi_ilkogretim: 0,
    kardes_lise: 1,
    kardes_uni_kent_ici: 0,
    kardes_uni_kent_disi: 0,
    toplam_kardes_sayisi: 1,
    burs_aliyor_mu: 'HAYIR',
    burs_miktari: 0,
    burslar: [],
    ogrenim_kredisi_aliyor_mu: 'HAYIR',
    ogrenim_kredisi_miktari: 0,
    calisiyor_musunuz: 'HAYIR',
    calisma_gelir_miktari: 0
  },
  '250234111': {
    tc_kimlik_no: '51928374650',
    ogretim_turu: 'N.Ö.',
    cep_tel: '507 345 81 29',
    eposta: 'meryem.simsek16@gmail.com',
    kan_grubu: '0 Rh-',
    ikamet_turu: 'Özel Yurt',
    adres: 'Yazır Mah. Sultan Cad. No:33 Selçuklu / KONYA',
    aile_ili: 'Bursa',
    aile_telefon: '532 890 12 44',
    aile_adres: 'Nilüfer Özlüce Mah. 214. Sok. No:9/4 BURSA',
    dogum_yeri: 'Bursa',
    dogum_tarihi: '2006-11-18',
    onceki_mezun_okul: 'Bursa Anadolu Lisesi',
    engel_durumu: 'VAR',
    engel_orani: '30',
    engel_aciklama: 'Skolyoz (rapor yenileme aşamasında)',
    engel_belgesi_var_mi: 'HAYIR',
    kronik_hastalik_durumu: 'YOK',
    sehit_gazi_cocugu: 'HAYIR',
    yetistirme_yurdu: 'HAYIR',
    anne_ad_soyad: 'Hatice Şimşek',
    anne_cep_tel: '532 890 12 45',
    anne_meslek: 'Ev Hanımı',
    anne_sosyal_guvence: 'VAR',
    anne_isyeri: '',
    anne_aylik_gelir: 0,
    anne_ogrenim_durumu: 'Ortaokul',
    anne_hayatta: 'SAĞ',
    baba_ad_soyad: 'İbrahim Şimşek',
    baba_cep_tel: '532 890 12 44',
    baba_meslek: 'Fabrika İşçisi',
    baba_sosyal_guvence: 'VAR',
    baba_isyeri: 'Bursa Otomotiv A.Ş.',
    baba_aylik_gelir: 36000,
    baba_ogrenim_durumu: 'Lise',
    baba_hayatta: 'SAĞ',
    anne_baba_birlikte_mi: 'BİRLİKTE',
    ailede_engelli_birey: 'YOK',
    aile_aylik_gelir: 36000,
    aile_oturdugu_ev: 'KREDİ ÖDEMELİ KENDİ EVİ',
    aile_mulkleri: 'Araba',
    kardes_okul_oncesi_ilkogretim: 1,
    kardes_lise: 1,
    kardes_uni_kent_ici: 0,
    kardes_uni_kent_disi: 0,
    toplam_kardes_sayisi: 2,
    burs_aliyor_mu: 'EVET',
    burs_miktari: 4200,
    burslar: [
      { kurum: 'KYK Bursu', miktar: 3000 },
      { kurum: 'Bursa Büyükşehir Bursu', miktar: 1200 }
    ],
    ogrenim_kredisi_aliyor_mu: 'HAYIR',
    ogrenim_kredisi_miktari: 0,
    calisiyor_musunuz: 'HAYIR',
    calisma_gelir_miktari: 0
  }
};

const CITIES = ['Konya', 'Ankara', 'İstanbul', 'İzmir', 'Antalya', 'Bursa', 'Kayseri', 'Eskişehir', 'Adana', 'Samsun'];
const BLOOD_GROUPS = ['A Rh+', '0 Rh+', 'B Rh+', 'AB Rh+', 'A Rh-', '0 Rh-', 'B Rh-', 'AB Rh-'];
const HOUSING_TYPES = ['KYK Yurdu', 'Ev', 'Özel Yurt', 'Ailesiyle'];
const FAMILY_HOMES = ['KİRA', 'KENDİ EVİ', 'KREDİ ÖDEMELİ KENDİ EVİ', 'LOJMAN'];
const MOTHER_JOBS = ['Ev Hanımı', 'Öğretmen', 'Hemşire', 'Muhasebeci', 'Tekstil İşçisi', 'Memur'];
const FATHER_JOBS = ['İşçi', 'Memur', 'Esnaf', 'Emekli', 'Şoför', 'Mühendis', 'Çiftçi'];
const SCHOOLS = [
  'Atatürk Anadolu Lisesi',
  'Cumhuriyet Fen Lisesi',
  'Selçuklu Anadolu Lisesi',
  'Meram Fen Lisesi',
  'Gazi Anadolu Lisesi',
  'Mehmet Akif Ersoy Lisesi'
];

function toGmailSlug(fullName, fallbackNo) {
  const trMap = { ç: 'c', ğ: 'g', ı: 'i', İ: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
  const cleaned = String(fullName || '')
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (ch) => trMap[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length >= 2) {
    return `${cleaned[0]}.${cleaned[cleaned.length - 1]}${String(fallbackNo).slice(-2)}`;
  }
  return `ogrenci.${String(fallbackNo).slice(-4)}`;
}

function generateDemoFormForStudent(student) {
  const no = String(student.ogrenci_no || '');
  if (HANDCRAFTED_STUDENT_FORMS[no]) {
    return HANDCRAFTED_STUDENT_FORMS[no];
  }

  let hash = 0;
  for (let i = 0; i < no.length; i += 1) {
    hash = ((hash << 5) - hash + no.charCodeAt(i)) | 0;
  }
  const n = Math.abs(hash);

  const city = CITIES[n % CITIES.length];
  const blood = BLOOD_GROUPS[n % BLOOD_GROUPS.length];
  const ikamet = HOUSING_TYPES[n % HOUSING_TYPES.length];
  const familyHome = FAMILY_HOMES[(n >> 2) % FAMILY_HOMES.length];
  const incomeSteps = [18000, 22000, 28000, 34000, 45000, 62000, 82000];
  const familyIncome = incomeSteps[n % incomeSteps.length];

  const ilk = n % 2;
  const lise = (n >> 1) % 2;
  const uniIci = (n >> 2) % 2;
  const uniDisi = (n % 5 === 0) ? 1 : 0;
  const totalSiblings = ilk + lise + uniIci + uniDisi;

  const hasBurs = n % 3 === 0;
  const hasKredi = !hasBurs && (n % 2 === 0);
  const working = n % 7 === 0;
  const divorced = n % 6 === 0;
  const hasDisability = n % 9 === 0;
  const hasChronic = !hasDisability && (n % 8 === 0);

  const burslar = hasBurs
    ? (n % 6 === 0
      ? [{ kurum: 'KYK Bursu', miktar: 3000 }, { kurum: 'Vakıf Bursu', miktar: 1500 }]
      : [{ kurum: 'KYK Bursu', miktar: 3000 }])
    : [];
  const bursTotal = burslar.reduce((s, b) => s + b.miktar, 0);

  const surname = (student.ad_soyad || 'Öğrenci').trim().split(/\s+/).slice(-1)[0];
  const birthYear = Math.max(2001, Math.min(2007, 2008 - (Number(student.sinif) || 1)));
  const birthMonth = String((n % 12) + 1).padStart(2, '0');
  const birthDay = String((n % 26) + 1).padStart(2, '0');
  const tcDigits = `${(n % 8) + 1}${String(n).padStart(10, '3').slice(0, 10)}`;

  return {
    tc_kimlik_no: tcDigits,
    ogretim_turu: n % 4 === 0 ? 'İ.Ö.' : 'N.Ö.',
    cep_tel: `5${30 + (n % 25)} ${String(100 + (n % 899))} ${String(10 + (n % 89))} ${String(10 + ((n >> 3) % 89))}`,
    eposta: `${toGmailSlug(student.ad_soyad, no)}@gmail.com`,
    kan_grubu: blood,
    ikamet_turu: ikamet,
    adres: ikamet === 'Ailesiyle'
      ? `Meram Mah. Atatürk Cad. No:${10 + (n % 90)} / KONYA`
      : `Bosna Hersek Mah. Yeni İstanbul Cad. No:${12 + (n % 80)} Selçuklu / KONYA`,
    aile_ili: city,
    aile_telefon: `5${30 + ((n + 5) % 25)} ${String(200 + (n % 799))} ${String(10 + ((n >> 2) % 89))} ${String(10 + ((n >> 4) % 89))}`,
    aile_adres: `Merkez Mah. Cumhuriyet Cad. No:${5 + (n % 70)} ${city.toLocaleUpperCase('tr-TR')}`,
    dogum_yeri: city,
    dogum_tarihi: `${birthYear}-${birthMonth}-${birthDay}`,
    onceki_mezun_okul: SCHOOLS[n % SCHOOLS.length],
    engel_durumu: hasDisability ? 'VAR' : 'YOK',
    engel_orani: hasDisability ? (n % 2 === 0 ? '42' : '25') : '',
    engel_aciklama: hasDisability ? 'Ortopedik engel' : '',
    engel_belgesi_var_mi: hasDisability ? (n % 2 === 0 ? 'EVET' : 'HAYIR') : '',
    kronik_hastalik_durumu: hasChronic ? 'VAR' : 'YOK',
    kronik_hastalik_aciklama: hasChronic ? 'Astım' : '',
    sehit_gazi_cocugu: n % 17 === 0 ? 'EVET' : 'HAYIR',
    yetistirme_yurdu: 'HAYIR',
    anne_ad_soyad: `Ayşe ${surname}`,
    anne_cep_tel: `5${32 + (n % 20)} ${String(300 + (n % 699))} ${String(10 + (n % 89))} ${String(10 + ((n >> 1) % 89))}`,
    anne_meslek: MOTHER_JOBS[n % MOTHER_JOBS.length],
    anne_sosyal_guvence: 'VAR',
    anne_isyeri: MOTHER_JOBS[n % MOTHER_JOBS.length] === 'Ev Hanımı' ? '' : `${city} Kurumu`,
    anne_aylik_gelir: MOTHER_JOBS[n % MOTHER_JOBS.length] === 'Ev Hanımı' ? 0 : Math.round(familyIncome * 0.4),
    anne_ogrenim_durumu: n % 2 === 0 ? 'Lise' : 'Ortaokul',
    anne_hayatta: 'SAĞ',
    baba_ad_soyad: `Mehmet ${surname}`,
    baba_cep_tel: `5${31 + (n % 20)} ${String(400 + (n % 599))} ${String(10 + ((n >> 2) % 89))} ${String(10 + (n % 89))}`,
    baba_meslek: FATHER_JOBS[n % FATHER_JOBS.length],
    baba_sosyal_guvence: 'VAR',
    baba_isyeri: `${city} İşletmesi`,
    baba_aylik_gelir: MOTHER_JOBS[n % MOTHER_JOBS.length] === 'Ev Hanımı' ? familyIncome : Math.round(familyIncome * 0.6),
    baba_ogrenim_durumu: n % 3 === 0 ? 'Lisans' : 'Lise',
    baba_hayatta: 'SAĞ',
    anne_baba_birlikte_mi: divorced ? 'BOŞANMIŞ' : 'BİRLİKTE',
    ailede_engelli_birey: n % 11 === 0 ? 'BABA' : 'YOK',
    aile_aylik_gelir: familyIncome,
    aile_oturdugu_ev: familyHome,
    aile_mulkleri: familyIncome >= 60000 ? 'Araba' : '',
    kardes_okul_oncesi_ilkogretim: ilk,
    kardes_lise: lise,
    kardes_uni_kent_ici: uniIci,
    kardes_uni_kent_disi: uniDisi,
    toplam_kardes_sayisi: totalSiblings,
    burs_aliyor_mu: hasBurs ? 'EVET' : 'HAYIR',
    burs_miktari: bursTotal,
    burslar,
    ogrenim_kredisi_aliyor_mu: hasKredi ? 'EVET' : 'HAYIR',
    ogrenim_kredisi_miktari: hasKredi ? 3000 : 0,
    calisiyor_musunuz: working ? 'EVET' : 'HAYIR',
    calisma_gelir_miktari: working ? 12000 : 0
  };
}

const DEMO_OFFICE_HOUR_TEMPLATES = [
  [
    { gun: 'PAZARTESI', baslangic_saati: '10:00', bitis_saati: '12:00', aciklama: 'Randevusuz açık görüşme' },
    { gun: 'CARSAMBA', baslangic_saati: '13:30', bitis_saati: '15:30', aciklama: 'Akademik danışmanlık ve ders seçimi' }
  ],
  [
    { gun: 'SALI', baslangic_saati: '09:30', bitis_saati: '11:30', aciklama: 'Öğrenci görüşme saati' },
    { gun: 'PERSEMBE', baslangic_saati: '14:00', bitis_saati: '16:00', aciklama: 'Staj ve bitirme projesi danışmanlığı' }
  ],
  [
    { gun: 'PAZARTESI', baslangic_saati: '13:30', bitis_saati: '15:00', aciklama: '' },
    { gun: 'CUMA', baslangic_saati: '10:00', bitis_saati: '12:00', aciklama: 'Burs ve belge teslimi' }
  ],
  [
    { gun: 'SALI', baslangic_saati: '13:00', bitis_saati: '15:00', aciklama: 'Randevusuz görüşme' },
    { gun: 'CARSAMBA', baslangic_saati: '10:00', bitis_saati: '11:30', aciklama: '' },
    { gun: 'PERSEMBE', baslangic_saati: '10:30', bitis_saati: '12:00', aciklama: 'Proje değerlendirme' }
  ]
];

const DEMO_NOTE_TEMPLATES = [
  {
    not_turu: 'GORUSME',
    icerik: 'Dönem başı akademik danışmanlık görüşmesi yapıldı. Ders programı ve kredi durumu gözden geçirildi.'
  },
  {
    not_turu: 'AKADEMIK',
    icerik: 'GANO takibi ve seçmeli ders planlaması hakkında bilgilendirme yapıldı.'
  },
  {
    not_turu: 'BURSLAR',
    icerik: 'Sosyo-ekonomik bilgi formu incelendi, fakülte burs başvurusu için uygunluk değerlendirildi.'
  },
  {
    not_turu: 'GENEL',
    icerik: 'Staj takvimi ve zorunlu belge teslim tarihleri hakkında öğrenciye bilgi verildi.'
  }
];

const DEMO_DOCUMENT_TEMPLATES = [
  {
    dosya_adi: 'transkript-2026.pdf',
    aciklama: 'Güncel dönem not dökümü',
    pdfTitle: 'Selcuk Universitesi - Ogrenci Not Dokumu (Ornek Belge)'
  },
  {
    dosya_adi: 'burs-basvuru-dilekcesi.pdf',
    aciklama: 'Fakülte burs değerlendirme dilekçesi',
    pdfTitle: 'Selcuk Universitesi - Burs Basvuru Dilekcesi (Ornek Belge)'
  },
  {
    dosya_adi: 'staj-onay-formu.pdf',
    aciklama: 'Yaz stajı ön onay belgesi',
    pdfTitle: 'Selcuk Universitesi - Staj On Onay Formu (Ornek Belge)'
  }
];

function stableHash(text) {
  let hash = 0;
  const str = String(text || '');
  for (let i = 0; i < str.length; i += 1) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function toAscii(text) {
  const trMap = {
    ç: 'c', ğ: 'g', ı: 'i', İ: 'I', ö: 'o', ş: 's', ü: 'u',
    Ç: 'C', Ğ: 'G', Ö: 'O', Ş: 'S', Ü: 'U'
  };
  return String(text || '')
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (ch) => trMap[ch] || ch)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/[()\\]/g, '');
}

function createSamplePdfBuffer(title, lines = []) {
  const contentLines = [
    'BT',
    '/F1 14 Tf',
    '50 760 Td',
    `(${toAscii(title)}) Tj`,
    '/F1 11 Tf',
    ...lines.map((line, idx) => `0 ${idx === 0 ? -28 : -18} Td (${toAscii(line)}) Tj`),
    'ET'
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentLines, 'utf8')} >>\nstream\n${contentLines}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

async function seedMissingStudentForms(pool, universityApi, preloadedAdvisors = null) {
  const advisors = preloadedAdvisors || await universityApi.getAllAdvisorsWithStudents();
  const seen = new Set();
  const allStudents = [];
  for (const advisor of advisors) {
    for (const student of advisor.ogrenciler || []) {
      if (student?.ogrenci_no && !seen.has(student.ogrenci_no)) {
        seen.add(student.ogrenci_no);
        allStudents.push(student);
      }
    }
  }

  let seededCount = 0;
  for (const student of allStudents) {
    const studentNo = String(student.ogrenci_no);
    const studentId = Number(studentNo);
    if (!Number.isSafeInteger(studentId)) continue;
    const formData = generateDemoFormForStudent(student);
    const result = await pool.query(
      `INSERT INTO ogrenci_formlari (ogrenci_id, ogrenci_no, form_data)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (ogrenci_id) DO UPDATE SET
         form_data = EXCLUDED.form_data,
         guncellenme_tarihi = CURRENT_TIMESTAMP
       WHERE ogrenci_formlari.form_data = '{}'::jsonb
          OR ogrenci_formlari.form_data->>'eposta' LIKE '%@ogr.selcuk.edu.tr'`,
      [studentId, studentNo, JSON.stringify(formData)]
    );
    if (result.rowCount > 0) seededCount += 1;
  }

  seedLogger.info('Öğrenci formları seed edildi', {
    checkedCount: allStudents.length,
    seededCount
  });
  return seededCount;
}

async function seedMissingOfficeHours(pool, advisors = []) {
  let seededAdvisors = 0;
  let seededSlots = 0;

  for (const advisor of advisors) {
    const email = String(advisor?.eposta || '').trim().toLocaleLowerCase('en-US');
    const name = advisor?.ad_soyad || advisor?.unvan_ad_soyad || email;
    if (!email) continue;

    const existing = await pool.query(
      'SELECT COUNT(*)::int AS cnt FROM danisman_gorusme_saatleri WHERE danisman_eposta = $1',
      [email]
    );
    if ((existing.rows[0]?.cnt || 0) > 0) continue;

    const template = DEMO_OFFICE_HOUR_TEMPLATES[stableHash(email) % DEMO_OFFICE_HOUR_TEMPLATES.length];
    for (const slot of template) {
      await pool.query(
        `INSERT INTO danisman_gorusme_saatleri (
           danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama
         )
         VALUES ($1, $2, $3, $4, $5, '', $6)`,
        [email, name, slot.gun, slot.baslangic_saati, slot.bitis_saati, slot.aciklama]
      );
      seededSlots += 1;
    }
    seededAdvisors += 1;
  }

  seedLogger.info('Görüşme saatleri seed edildi', { seededAdvisors, seededSlots });
  return { seededAdvisors, seededSlots };
}

async function seedMissingAdvisorNotes(pool, advisors = []) {
  const existingTotal = await pool.query('SELECT COUNT(*)::int AS cnt FROM ogrenci_notlari');
  if ((existingTotal.rows[0]?.cnt || 0) > 0) {
    return 0;
  }

  let insertedCount = 0;
  for (const advisor of advisors) {
    const email = String(advisor?.eposta || '').trim().toLocaleLowerCase('en-US');
    const name = advisor?.ad_soyad || advisor?.unvan_ad_soyad || email;
    const students = (advisor?.ogrenciler || []).slice(0, 2);
    if (!email || students.length === 0) continue;

    for (let i = 0; i < students.length; i += 1) {
      const student = students[i];
      const tpl = DEMO_NOTE_TEMPLATES[(stableHash(student.ogrenci_no) + i) % DEMO_NOTE_TEMPLATES.length];
      await pool.query(
        `INSERT INTO ogrenci_notlari (
           ogrenci_no, not_turu, icerik, yazan_danisman_sicil_no, yazan_danisman_ad_soyad
         )
         VALUES ($1, $2, $3, $4, $5)`,
        [student.ogrenci_no, tpl.not_turu, tpl.icerik, email, name]
      );
      insertedCount += 1;
    }
  }

  seedLogger.info('Danışman notları seed edildi', { insertedCount });
  return insertedCount;
}

async function seedMissingStudentDocuments(pool, advisors = []) {
  const existingTotal = await pool.query('SELECT COUNT(*)::int AS cnt FROM ogrenci_belgeleri');
  if ((existingTotal.rows[0]?.cnt || 0) > 0) {
    return 0;
  }

  let insertedCount = 0;
  for (const advisor of advisors) {
    const email = String(advisor?.eposta || '').trim().toLocaleLowerCase('en-US');
    const advisorName = advisor?.ad_soyad || advisor?.unvan_ad_soyad || email;
    const students = (advisor?.ogrenciler || []).slice(0, 2);
    if (!email || students.length === 0) continue;

    for (let i = 0; i < students.length; i += 1) {
      const student = students[i];
      const tpl = DEMO_DOCUMENT_TEMPLATES[(stableHash(student.ogrenci_no) + i) % DEMO_DOCUMENT_TEMPLATES.length];
      const pdfBuffer = createSamplePdfBuffer(tpl.pdfTitle, [
        `Ogrenci: ${student.ad_soyad || ''} (${student.ogrenci_no})`,
        `Danisman: ${advisorName} (${email})`,
        `Aciklama: ${tpl.aciklama}`,
        'Bu dosya demo seed verisi olarak otomatik olusturulmustur.'
      ]);

      await pool.query(
        `INSERT INTO ogrenci_belgeleri (
           ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
           dosya_adi, mime_type, dosya_boyutu, dosya_icerik
         )
         VALUES ($1, $2, $3, 'DIGER', $4, $5, 'application/pdf', $6, $7)`,
        [
          student.ogrenci_no,
          student.ad_soyad || student.ogrenci_no,
          email,
          tpl.aciklama,
          tpl.dosya_adi,
          pdfBuffer.length,
          pdfBuffer
        ]
      );
      insertedCount += 1;
    }
  }

  seedLogger.info('Öğrenci belgeleri (PDF) seed edildi', { insertedCount });
  return insertedCount;
}

async function seedAllDemoData(pool, universityApi) {
  const advisors = await universityApi.getAllAdvisorsWithStudents();
  const forms = await seedMissingStudentForms(pool, universityApi, advisors);
  const officeHours = await seedMissingOfficeHours(pool, advisors);
  const notes = await seedMissingAdvisorNotes(pool, advisors);
  const documents = await seedMissingStudentDocuments(pool, advisors);
  return { forms, officeHours, notes, documents };
}

module.exports = {
  HANDCRAFTED_STUDENT_FORMS,
  generateDemoFormForStudent,
  seedMissingStudentForms,
  seedMissingOfficeHours,
  seedMissingAdvisorNotes,
  seedMissingStudentDocuments,
  seedAllDemoData
};
