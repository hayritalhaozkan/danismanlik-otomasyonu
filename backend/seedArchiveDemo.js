function buildSamplePdf(text) {
  const safeText = String(text || 'Ornek Arsiv Belgesi').replace(/[()\\]/g, '');
  const stream = `BT /F1 12 Tf 50 760 Td (${safeText}) Tj ET`;
  return Buffer.from(
    '%PDF-1.4\n' +
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n' +
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n` +
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n' +
    'xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000356 00000 n \n' +
    'trailer << /Size 6 /Root 1 0 R >>\nstartxref\n426\n%%EOF\n',
    'utf8'
  );
}

const DEMO_ARCHIVED_STUDENTS = [
  {
    ogrenci_no: '202133001', ad_soyad: 'Mehmet Demir', bolum: 'Bilgisayar Mühendisliği', birimkod: '3301',
    sinif: 4, gano: 3.42, danisman: 'Prof. Dr. Onur Ekinci', danisman_eposta: 'oekinci@selcuk.edu.tr',
    daysAgo: 12, il: 'Konya', ikamet: 'KYK Yurdu', kan: 'A Rh+', gelir: 28000, burs: 'HAYIR', kredi: 'EVET'
  },
  {
    ogrenci_no: '202133002', ad_soyad: 'Zeynep Kaya', bolum: 'Bilgisayar Mühendisliği', birimkod: '3301',
    sinif: 4, gano: 3.78, danisman: 'Prof. Dr. Onur Ekinci', danisman_eposta: 'oekinci@selcuk.edu.tr',
    daysAgo: 18, il: 'Ankara', ikamet: 'Ev', kan: '0 Rh+', gelir: 42000, burs: 'EVET', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202133003', ad_soyad: 'Burak Yılmaz', bolum: 'Bilgisayar Mühendisliği', birimkod: '3301',
    sinif: 3, gano: 2.65, danisman: 'Doç. Dr. Ecrin Karaca', danisman_eposta: 'ekaraca@selcuk.edu.tr',
    daysAgo: 25, il: 'Kayseri', ikamet: 'Özel Yurt', kan: 'B Rh+', gelir: 24000, burs: 'HAYIR', kredi: 'EVET'
  },
  {
    ogrenci_no: '202133004', ad_soyad: 'Elif Şahin', bolum: 'Bilgisayar Mühendisliği', birimkod: '3301',
    sinif: 4, gano: 3.55, danisman: 'Doç. Dr. Ecrin Karaca', danisman_eposta: 'ekaraca@selcuk.edu.tr',
    daysAgo: 31, il: 'İzmir', ikamet: 'KYK Yurdu', kan: 'AB Rh+', gelir: 31000, burs: 'EVET', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202133005', ad_soyad: 'Emre Çelik', bolum: 'Bilgisayar Mühendisliği', birimkod: '3301',
    sinif: 2, gano: 2.18, danisman: 'Prof. Dr. Onur Ekinci', danisman_eposta: 'oekinci@selcuk.edu.tr',
    daysAgo: 40, il: 'Antalya', ikamet: 'Ailesiyle', kan: 'A Rh-', gelir: 35000, burs: 'HAYIR', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202133006', ad_soyad: 'Selin Arslan', bolum: 'Bilgisayar Mühendisliği', birimkod: '3301',
    sinif: 4, gano: 3.91, danisman: 'Doç. Dr. Ecrin Karaca', danisman_eposta: 'ekaraca@selcuk.edu.tr',
    daysAgo: 52, il: 'Bursa', ikamet: 'Ev', kan: '0 Rh-', gelir: 22000, burs: 'EVET', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202133007', ad_soyad: 'Kaan Öztürk', bolum: 'Bilgisayar Mühendisliği', birimkod: '3301',
    sinif: 4, gano: 3.12, danisman: 'Prof. Dr. Onur Ekinci', danisman_eposta: 'oekinci@selcuk.edu.tr',
    daysAgo: 64, il: 'Konya', ikamet: 'Ailesiyle', kan: 'B Rh-', gelir: 29500, burs: 'HAYIR', kredi: 'EVET'
  },
  {
    ogrenci_no: '202134001', ad_soyad: 'Merve Aydın', bolum: 'Elektrik-Elektronik Mühendisliği', birimkod: '3302',
    sinif: 4, gano: 3.34, danisman: 'Prof. Dr. Ayşe Sezer', danisman_eposta: 'asezer@selcuk.edu.tr',
    daysAgo: 15, il: 'Eskişehir', ikamet: 'KYK Yurdu', kan: 'A Rh+', gelir: 26000, burs: 'EVET', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202134002', ad_soyad: 'Ahmet Koç', bolum: 'Elektrik-Elektronik Mühendisliği', birimkod: '3302',
    sinif: 4, gano: 2.88, danisman: 'Prof. Dr. Ayşe Sezer', danisman_eposta: 'asezer@selcuk.edu.tr',
    daysAgo: 29, il: 'Mersin', ikamet: 'Ev', kan: '0 Rh+', gelir: 33000, burs: 'HAYIR', kredi: 'EVET'
  },
  {
    ogrenci_no: '202134003', ad_soyad: 'Seda Polat', bolum: 'Elektrik-Elektronik Mühendisliği', birimkod: '3302',
    sinif: 3, gano: 3.19, danisman: 'Prof. Dr. Ayşe Sezer', danisman_eposta: 'asezer@selcuk.edu.tr',
    daysAgo: 44, il: 'Adana', ikamet: 'Özel Yurt', kan: 'B Rh+', gelir: 27000, burs: 'HAYIR', kredi: 'EVET'
  },
  {
    ogrenci_no: '202134004', ad_soyad: 'Oğuzhan Yıldız', bolum: 'Elektrik-Elektronik Mühendisliği', birimkod: '3302',
    sinif: 4, gano: 3.61, danisman: 'Prof. Dr. Ayşe Sezer', danisman_eposta: 'asezer@selcuk.edu.tr',
    daysAgo: 58, il: 'Konya', ikamet: 'Ailesiyle', kan: 'AB Rh-', gelir: 45000, burs: 'HAYIR', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202135001', ad_soyad: 'Yusuf Aksoy', bolum: 'Makine Mühendisliği', birimkod: '3303',
    sinif: 4, gano: 3.05, danisman: 'Prof. Dr. Elif Uzun', danisman_eposta: 'euzun@selcuk.edu.tr',
    daysAgo: 10, il: 'Gaziantep', ikamet: 'KYK Yurdu', kan: '0 Rh+', gelir: 23500, burs: 'EVET', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202135002', ad_soyad: 'Büşra Erdoğan', bolum: 'Makine Mühendisliği', birimkod: '3303',
    sinif: 4, gano: 3.48, danisman: 'Prof. Dr. Elif Uzun', danisman_eposta: 'euzun@selcuk.edu.tr',
    daysAgo: 22, il: 'Sivas', ikamet: 'Ev', kan: 'A Rh+', gelir: 30000, burs: 'HAYIR', kredi: 'EVET'
  },
  {
    ogrenci_no: '202135003', ad_soyad: 'Hakan Güneş', bolum: 'Makine Mühendisliği', birimkod: '3303',
    sinif: 3, gano: 2.54, danisman: 'Prof. Dr. Elif Uzun', danisman_eposta: 'euzun@selcuk.edu.tr',
    daysAgo: 37, il: 'Malatya', ikamet: 'KYK Yurdu', kan: 'B Rh+', gelir: 21500, burs: 'EVET', kredi: 'HAYIR'
  },
  {
    ogrenci_no: '202135004', ad_soyad: 'Gizem Kurt', bolum: 'Makine Mühendisliği', birimkod: '3303',
    sinif: 4, gano: 3.72, danisman: 'Prof. Dr. Elif Uzun', danisman_eposta: 'euzun@selcuk.edu.tr',
    daysAgo: 70, il: 'Konya', ikamet: 'Ailesiyle', kan: '0 Rh-', gelir: 38000, burs: 'HAYIR', kredi: 'HAYIR'
  }
];

async function seedDemoArchivedStudent(pool) {
  let insertedCount = 0;

  for (let i = 0; i < DEMO_ARCHIVED_STUDENTS.length; i++) {
    const item = DEMO_ARCHIVED_STUDENTS[i];
    const existingArchive = await pool.query(
      'SELECT ogrenci_no, arsivli FROM ogrenci_kayitlari WHERE ogrenci_no = $1',
      [item.ogrenci_no]
    );

    if (existingArchive.rowCount > 0) {
      if (!existingArchive.rows[0].arsivli) {
        await pool.query(
          `UPDATE ogrenci_kayitlari
           SET arsivli = TRUE,
               arsiv_kaynagi = 'OTOMATIK',
               arsiv_nedeni = 'Danışman öğrenci listesinde artık yer almadığı için otomatik arşivlendi.',
               arsivlenme_tarihi = COALESCE(arsivlenme_tarihi, CURRENT_TIMESTAMP - ($2 * INTERVAL '1 day'))
           WHERE ogrenci_no = $1`,
          [item.ogrenci_no, item.daysAgo]
        );
      }
      continue;
    }

    const snapshot = {
      ogrenci_no: item.ogrenci_no,
      ad_soyad: item.ad_soyad,
      fakulte: 'Teknoloji Fakültesi',
      bolum: item.bolum,
      birimkod: item.birimkod,
      sinif: item.sinif,
      gano: item.gano,
      ogrenim_durumu: 'Önceki Dönem Kaydı',
      uyruk: 'T.C.',
      danisman: item.danisman,
      danisman_eposta: item.danisman_eposta
    };

    await pool.query(
      `INSERT INTO ogrenci_kayitlari (
         ogrenci_no, ad_soyad, fakulte, bolum, birimkod,
         sinif, gano, ogrenim_durumu, danisman_eposta, danisman_ad_soyad,
         obs_snapshot, arsivli, arsiv_kaynagi, arsiv_nedeni,
         arsivleyen_ad_soyad, arsivlenme_tarihi
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, TRUE, 'OTOMATIK', $12, 'Sistem (Otomatik)', CURRENT_TIMESTAMP - ($13 * INTERVAL '1 day'))
       ON CONFLICT (ogrenci_no) DO NOTHING`,
      [
        snapshot.ogrenci_no,
        snapshot.ad_soyad,
        snapshot.fakulte,
        snapshot.bolum,
        snapshot.birimkod,
        snapshot.sinif,
        snapshot.gano,
        snapshot.ogrenim_durumu,
        snapshot.danisman_eposta,
        snapshot.danisman,
        JSON.stringify(snapshot),
        'Danışman öğrenci listesinde artık yer almadığı için otomatik arşivlendi.',
        item.daysAgo
      ]
    );

    const demoFormData = {
      tc_kimlik_no: String(12345678900 + i + 2),
      ogretim_turu: i % 3 === 0 ? 'İ.Ö.' : 'N.Ö.',
      cep_tel: `532 ${String(400 + i).padStart(3, '0')} ${String(10 + i).padStart(2, '0')} ${String(20 + i).padStart(2, '0')}`,
      eposta: `${item.ogrenci_no}@ogr.selcuk.edu.tr`,
      dogum_ulke: 'Türkiye',
      dogum_yeri: item.il,
      dogum_tarihi: `200${i % 3 + 1}-${String((i % 9) + 1).padStart(2, '0')}-${String(10 + (i % 15)).padStart(2, '0')}`,
      onceki_mezun_okul: `${item.il} Anadolu Lisesi`,
      aile_ulke: 'Türkiye',
      aile_ili: item.il,
      aile_adres: `${item.il} Merkez Mah. Örnek Cd. No:${10 + i}`,
      aile_telefon: `533 ${String(200 + i).padStart(3, '0')} 22 ${String(30 + i).padStart(2, '0')}`,
      kan_grubu: item.kan,
      ikamet_turu: item.ikamet,
      adres: `Konya Selçuklu ${item.ikamet} No:${i + 1}`,
      engel_durumu: 'YOK',
      kronik_hastalik_durumu: 'YOK',
      sehit_gazi_cocugu: 'HAYIR',
      yetistirme_yurdu: 'HAYIR',
      anne_ad_soyad: `Fatma ${item.ad_soyad.split(' ').pop()}`,
      anne_hayatta: 'SAĞ',
      anne_meslek: i % 2 === 0 ? 'Ev Hanımı' : 'Öğretmen',
      baba_ad_soyad: `Ahmet ${item.ad_soyad.split(' ').pop()}`,
      baba_hayatta: 'SAĞ',
      baba_meslek: i % 2 === 0 ? 'Emekli' : 'Memur',
      anne_baba_birlikte_mi: 'BİRLİKTE',
      ailede_engelli_birey: 'YOK',
      aile_aylik_gelir: item.gelir,
      aile_oturdugu_ev: i % 2 === 0 ? 'KİRA' : 'KENDİ EVİ',
      kardes_okul_oncesi_ilkogretim: i % 2,
      kardes_lise: (i + 1) % 2,
      kardes_uni_kent_ici: 0,
      kardes_uni_kent_disi: i % 3 === 0 ? 1 : 0,
      toplam_kardes_sayisi: (i % 2) + ((i + 1) % 2) + (i % 3 === 0 ? 1 : 0),
      burs_aliyor_mu: item.burs,
      burs_miktari: item.burs === 'EVET' ? 2500 : 0,
      ogrenim_kredisi_aliyor_mu: item.kredi,
      ogrenim_kredisi_miktari: item.kredi === 'EVET' ? 3000 : 0,
      calisiyor_musunuz: 'HAYIR',
      kvkk_onay: 'EVET'
    };

    await pool.query(
      `INSERT INTO ogrenci_formlari (ogrenci_id, ogrenci_no, form_data)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (ogrenci_id) DO NOTHING`,
      [Number(item.ogrenci_no), item.ogrenci_no, JSON.stringify(demoFormData)]
    );

    const notesCheck = await pool.query(
      'SELECT COUNT(*)::int AS cnt FROM ogrenci_notlari WHERE ogrenci_no = $1',
      [item.ogrenci_no]
    );
    if ((notesCheck.rows[0]?.cnt || 0) === 0) {
      await pool.query(
        `INSERT INTO ogrenci_notlari (ogrenci_no, not_turu, icerik, yazan_danisman_sicil_no, yazan_danisman_ad_soyad, olusturulma_tarihi)
         VALUES
           ($1, 'AKADEMIK', 'Dönem sonu akademik durum değerlendirmesi tamamlandı.', $2, $3, CURRENT_TIMESTAMP - ($4 * INTERVAL '1 day')),
           ($1, 'GORUSME', 'Öğrenci ile kapanış görüşmesi gerçekleştirildi, belgeler teslim alındı.', $2, $3, CURRENT_TIMESTAMP - ($5 * INTERVAL '1 day'))`,
        [item.ogrenci_no, item.danisman_eposta, item.danisman, item.daysAgo + 20, item.daysAgo + 5]
      );
    }

    const docsCheck = await pool.query(
      'SELECT COUNT(*)::int AS cnt FROM ogrenci_belgeleri WHERE ogrenci_no = $1 AND silindi_mi = FALSE',
      [item.ogrenci_no]
    );
    if ((docsCheck.rows[0]?.cnt || 0) === 0) {
      const pdfBuffer = buildSamplePdf(`Arsiv Belgesi - ${item.ogrenci_no} ${item.ad_soyad}`);
      await pool.query(
        `INSERT INTO ogrenci_belgeleri (
           ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
           dosya_adi, mime_type, dosya_boyutu, dosya_icerik
         )
         VALUES ($1, $2, $3, 'DILEKCE', 'Dönem sonu örnek belgesi', $4, 'application/pdf', $5, $6)`,
        [
          item.ogrenci_no,
          item.ad_soyad,
          item.danisman_eposta,
          `${item.ogrenci_no}_arsiv_belgesi.pdf`,
          pdfBuffer.length,
          pdfBuffer
        ]
      );
    }

    insertedCount += 1;
  }

  return { insertedCount, totalDemoCount: DEMO_ARCHIVED_STUDENTS.length };
}

module.exports = {
  DEMO_ARCHIVED_STUDENTS,
  seedDemoArchivedStudent
};
