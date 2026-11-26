require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const swaggerUi = require('swagger-ui-express');
const { Pool } = require('pg');
const openapiSpec = require('./openapi.json');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'selcuk_jwt_secret_key_2026';

// ==============================================================================
// VERİTABANI BAĞLANTISI (PostgreSQL Pool)
// ==============================================================================
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'selcuk_danismanlik',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[DB Hata]: Beklenmeyen veritabanı havuzu hatası:', err.message);
});

// Otomatik Tablo ve Şema Doğrulayıcısı (TF-ÖİŞL-13 Form Desteği)
async function ensureDatabaseTables() {
  try {
    // 1. Kullanıcılar tablosunu güvenceye al
    await pool.query(`
      CREATE TABLE IF NOT EXISTS kullanicilar (
        id SERIAL PRIMARY KEY,
        kullanici_adi VARCHAR(100) NOT NULL UNIQUE,
        sifre VARCHAR(255) NOT NULL,
        rol VARCHAR(20) NOT NULL CHECK (rol IN ('DANISMAN', 'OGRENCI')),
        referans_id INT NOT NULL,
        aktif BOOLEAN DEFAULT TRUE,
        olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_kullanicilar_kullanici_adi ON kullanicilar(kullanici_adi);

      INSERT INTO kullanicilar (kullanici_adi, sifre, rol, referans_id)
      VALUES 
        ('ayilmaz@selcuk.edu.tr', 'selcuk123', 'DANISMAN', 1),
        ('213301001', 'selcuk123', 'OGRENCI', 1),
        ('213301002', 'selcuk123', 'OGRENCI', 2),
        ('213301003', 'selcuk123', 'OGRENCI', 3)
      ON CONFLICT (kullanici_adi) DO NOTHING;
    `);

    // 2. Öğrenciler tablosuna TF-ÖİŞL-13 Form sütunlarını ekle (Eğer yoksa)
    await pool.query(`
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS ogretim_turu VARCHAR(10) DEFAULT 'N.Ö.';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS dogum_yeri_tarihi VARCHAR(100) DEFAULT 'Konya / 2002';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS uyruk VARCHAR(50) DEFAULT 'T.C.';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS onceki_mezun_okul VARCHAR(150) DEFAULT 'Konya Anadolu Lisesi';

      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kan_grubu VARCHAR(10) DEFAULT 'A Rh+';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS cep_tel_no VARCHAR(20) DEFAULT '+90 555 111 2233';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS ikamet_turu VARCHAR(50) DEFAULT 'KYK Yurdu';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS adres TEXT DEFAULT 'Bosna Hersek Mah. Mesaj Cad. Selçuklu / KONYA';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS aile_adres_telefon TEXT DEFAULT 'İstasyon Mah. Gazi Cad. Ereğli / KONYA - 0332 713 0000';

      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS engel_durumu VARCHAR(10) DEFAULT 'YOK';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS engel_orani VARCHAR(20) DEFAULT '';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS engel_aciklama VARCHAR(255) DEFAULT '';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kronik_hastalik_durumu VARCHAR(10) DEFAULT 'YOK';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kronik_hastalik_aciklama VARCHAR(255) DEFAULT '';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS sehit_gazi_cocugu VARCHAR(10) DEFAULT 'HAYIR';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS yetistirme_yurdu VARCHAR(10) DEFAULT 'HAYIR';

      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_ad_soyad VARCHAR(100) DEFAULT 'Fatma Kaya';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_tel VARCHAR(20) DEFAULT '+90 555 444 3322';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_meslek VARCHAR(100) DEFAULT 'Ev Hanımı';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_sosyal_guvence VARCHAR(10) DEFAULT 'VAR';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_isyeri VARCHAR(150) DEFAULT '-';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_aylik_gelir NUMERIC(10, 2) DEFAULT 0;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_ogrenim_durumu VARCHAR(50) DEFAULT 'Lise';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_hayatta VARCHAR(10) DEFAULT 'SAĞ';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_vefat_yili VARCHAR(10) DEFAULT '';

      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_ad_soyad VARCHAR(100) DEFAULT 'Mehmet Kaya';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_tel VARCHAR(20) DEFAULT '+90 555 333 2211';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_meslek VARCHAR(100) DEFAULT 'Memur';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_sosyal_guvence VARCHAR(10) DEFAULT 'VAR';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_isyeri VARCHAR(150) DEFAULT 'Kamu Kurumu';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_aylik_gelir NUMERIC(10, 2) DEFAULT 48000;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_ogrenim_durumu VARCHAR(50) DEFAULT 'Lisans';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_hayatta VARCHAR(10) DEFAULT 'SAĞ';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS baba_vefat_yili VARCHAR(10) DEFAULT '';

      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS anne_baba_birlikte_mi VARCHAR(20) DEFAULT 'BİRLİKTE';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS ailede_engelli_birey VARCHAR(20) DEFAULT 'YOK';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS ailede_engelli_aciklama VARCHAR(255) DEFAULT '';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS aile_aylik_gelir NUMERIC(10, 2) DEFAULT 48000;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS aile_oturdugu_ev VARCHAR(100) DEFAULT 'KENDİ EVİ';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS aile_mulkleri TEXT DEFAULT 'Araba';

      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kardes_okul_oncesi_ilkogretim INT DEFAULT 1;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kardes_lise INT DEFAULT 0;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kardes_uni_kent_ici INT DEFAULT 0;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS kardes_uni_kent_disi INT DEFAULT 1;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS toplam_kardes_sayisi INT DEFAULT 2;

      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS burs_aliyor_mu VARCHAR(10) DEFAULT 'HAYIR';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS burs_miktari NUMERIC(10, 2) DEFAULT 0;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS ogrenim_kredisi_aliyor_mu VARCHAR(10) DEFAULT 'EVET';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS ogrenim_kredisi_miktari NUMERIC(10, 2) DEFAULT 2000;
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS calisiyor_musunuz VARCHAR(10) DEFAULT 'HAYIR';
      ALTER TABLE ogrenciler ADD COLUMN IF NOT EXISTS calisma_gelir_miktari NUMERIC(10, 2) DEFAULT 0;
    `);

    await pool.query(
      `UPDATE danismanlar AS legacy
       SET eposta = $1
       WHERE legacy.eposta = $2
         AND NOT EXISTS (SELECT 1 FROM danismanlar existing WHERE existing.eposta = $1)`,
      ['zeynep.arslan@selcuk.edu.tr', 'zeynep.arslan.demo@selcuk.edu.tr']
    );
    await pool.query(
      `UPDATE kullanicilar AS legacy
       SET kullanici_adi = $1
       WHERE legacy.kullanici_adi = $2
         AND NOT EXISTS (SELECT 1 FROM kullanicilar existing WHERE existing.kullanici_adi = $1)`,
      ['zeynep.arslan@selcuk.edu.tr', 'zeynep.arslan.demo@selcuk.edu.tr']
    );

    const facultyResult = await pool.query(
      `INSERT INTO fakulteler (ad, kod, dekan_ad)
       VALUES ('Edebiyat Fakültesi', 'EDEB', 'Prof. Dr. Örnek Dekan')
       ON CONFLICT (kod) DO UPDATE SET
         ad = EXCLUDED.ad,
         dekan_ad = EXCLUDED.dekan_ad
       RETURNING id`
    );
    const facultyId = facultyResult.rows[0].id;

    const departmentResult = await pool.query(
      `INSERT INTO bolumler (fakulte_id, ad, kod, bolum_baskani)
       VALUES ($1, 'Türk Dili ve Edebiyatı', 'TDE', 'Prof. Dr. Örnek Bölüm Başkanı')
       ON CONFLICT (kod) DO UPDATE SET
         fakulte_id = EXCLUDED.fakulte_id,
         ad = EXCLUDED.ad,
         bolum_baskani = EXCLUDED.bolum_baskani
       RETURNING id`,
      [facultyId]
    );
    const departmentId = departmentResult.rows[0].id;

    const advisorResult = await pool.query(
      `INSERT INTO danismanlar (bolum_id, unvan, ad_soyad, eposta, telefon, oda_no)
       VALUES ($1, 'Dr. Öğr. Üyesi', 'Zeynep Arslan', 'zeynep.arslan@selcuk.edu.tr', '+90 332 223 4400', 'E-108')
       ON CONFLICT (eposta) DO UPDATE SET
         bolum_id = EXCLUDED.bolum_id,
         unvan = EXCLUDED.unvan,
         ad_soyad = EXCLUDED.ad_soyad,
         telefon = EXCLUDED.telefon,
         oda_no = EXCLUDED.oda_no
       RETURNING id`,
      [departmentId]
    );
    const advisorId = advisorResult.rows[0].id;

    const demoStudents = [
      { number: '223401001', name: 'Deniz Yıldız', nationalId: '90000000001', grade: 1, email: 'ogrenci4.demo@ogr.selcuk.edu.tr' },
      { number: '223401002', name: 'Ece Aydın', nationalId: '90000000002', grade: 2, email: 'ogrenci5.demo@ogr.selcuk.edu.tr' },
      { number: '223401003', name: 'Mert Şahin', nationalId: '90000000003', grade: 3, email: 'ogrenci6.demo@ogr.selcuk.edu.tr' }
    ];
    const studentResult = await pool.query(
      `INSERT INTO ogrenciler (danisman_id, ogrenci_no, ad_soyad, tc_kimlik, sinif, eposta)
       VALUES
         ($1, $2, $3, $4, $5, $6),
         ($7, $8, $9, $10, $11, $12),
         ($13, $14, $15, $16, $17, $18)
       ON CONFLICT (ogrenci_no) DO UPDATE SET
         danisman_id = EXCLUDED.danisman_id,
         ad_soyad = EXCLUDED.ad_soyad,
         tc_kimlik = EXCLUDED.tc_kimlik,
         sinif = EXCLUDED.sinif,
         eposta = EXCLUDED.eposta
       RETURNING id, ogrenci_no`,
      demoStudents.flatMap((student) => [
        advisorId,
        student.number,
        student.name,
        student.nationalId,
        student.grade,
        student.email
      ])
    );
    const studentIds = new Map(
      studentResult.rows.map((student) => [student.ogrenci_no, student.id])
    );
    const demoAccounts = [
      ['zeynep.arslan@selcuk.edu.tr', 'DANISMAN', advisorId],
      ...demoStudents.map((student) => [
        student.number,
        'OGRENCI',
        studentIds.get(student.number)
      ])
    ];
    await pool.query(
      `INSERT INTO kullanicilar (kullanici_adi, sifre, rol, referans_id)
       VALUES
         ($1, 'selcuk123', $2, $3),
         ($4, 'selcuk123', $5, $6),
         ($7, 'selcuk123', $8, $9),
         ($10, 'selcuk123', $11, $12)
       ON CONFLICT (kullanici_adi) DO UPDATE SET
         sifre = EXCLUDED.sifre,
         rol = EXCLUDED.rol,
         referans_id = EXCLUDED.referans_id,
         aktif = TRUE`,
      demoAccounts.flat()
    );

    await pool.query(`
      CREATE TABLE IF NOT EXISTS duyurular (
        id SERIAL PRIMARY KEY,
        danisman_id INT NOT NULL REFERENCES danismanlar(id) ON DELETE CASCADE,
        baslik VARCHAR(160) NOT NULL,
        icerik TEXT NOT NULL,
        olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS duyuru_alicilari (
        duyuru_id INT NOT NULL REFERENCES duyurular(id) ON DELETE CASCADE,
        ogrenci_id INT NOT NULL REFERENCES ogrenciler(id) ON DELETE CASCADE,
        PRIMARY KEY (duyuru_id, ogrenci_id)
      );

      CREATE INDEX IF NOT EXISTS idx_duyuru_alicilari_ogrenci
        ON duyuru_alicilari(ogrenci_id, duyuru_id);
      CREATE INDEX IF NOT EXISTS idx_duyurular_danisman
        ON duyurular(danisman_id, olusturulma_tarihi DESC);
    `);

    console.log('[DB]: Kullanıcılar ve TF-ÖİŞL-13 Form şeması başarıyla doğrulandı.');
  } catch (err) {
    console.error('[DB Tablo Doğrulama Hatası]:', err.message);
  }
}

ensureDatabaseTables();

// ==============================================================================
// MIDDLEWARE'LER
// ==============================================================================
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

app.get('/api-docs/openapi.json', (req, res) => {
  res.json(openapiSpec);
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// JWT Doğrulayıcı
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Erişim engellendi: Oturum anahtarı (JWT token) bulunamadı.'
    });
  }

  jwt.verify(token, JWT_SECRET, (err, decodedUser) => {
    if (err) {
      return res.status(403).json({
        success: false,
        error: 'Geçersiz veya süresi dolmuş oturum anahtarı.'
      });
    }
    req.user = decodedUser;
    next();
  });
};

// ==============================================================================
// 1. HEALTHCHECK
// ==============================================================================
app.get('/health', async (req, res) => {
  try {
    const dbResult = await pool.query('SELECT NOW() AS db_time');
    res.status(200).json({
      status: 'UP',
      service: 'selcuk-danismanlik-backend',
      timestamp: new Date().toISOString(),
      database: 'CONNECTED',
      db_time: dbResult.rows[0].db_time
    });
  } catch (error) {
    res.status(503).json({
      status: 'DOWN',
      service: 'selcuk-danismanlik-backend',
      database: 'DISCONNECTED',
      error: error.message
    });
  }
});

// ==============================================================================
// 2. AUTHENTICATION SEAMS
// ==============================================================================
app.post('/api/v1/auth/login', async (req, res, next) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      error: 'Kullanıcı adı ve şifre zorunludur.'
    });
  }

  try {
    const userQuery = `
      SELECT id, kullanici_adi, sifre, rol, referans_id, aktif 
      FROM kullanicilar 
      WHERE kullanici_adi = $1
    `;
    const userRes = await pool.query(userQuery, [username.trim()]);

    if (userRes.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'Kullanıcı adı veya şifre hatalı.'
      });
    }

    const user = userRes.rows[0];

    if (user.sifre !== password) {
      return res.status(401).json({
        success: false,
        error: 'Kullanıcı adı veya şifre hatalı.'
      });
    }

    if (!user.aktif) {
      return res.status(403).json({
        success: false,
        error: 'Bu kullanıcı hesabı askıya alınmıştır.'
      });
    }

    let profileData = {};
    if (user.rol === 'DANISMAN') {
      const danismanRes = await pool.query(
        'SELECT id, unvan, ad_soyad, eposta, telefon, oda_no FROM danismanlar WHERE id = $1',
        [user.referans_id]
      );
      if (danismanRes.rows.length > 0) profileData = danismanRes.rows[0];
    } else if (user.rol === 'OGRENCI') {
      const ogrenciRes = await pool.query(
        'SELECT id, ogrenci_no, ad_soyad, sinif, ogretim_turu, eposta, cep_tel_no FROM ogrenciler WHERE id = $1',
        [user.referans_id]
      );
      if (ogrenciRes.rows.length > 0) profileData = ogrenciRes.rows[0];
    }

    const tokenPayload = {
      user_id: user.id,
      username: user.kullanici_adi,
      rol: user.rol,
      referans_id: user.referans_id,
      ad_soyad: profileData.ad_soyad || user.kullanici_adi
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '8h' });

    return res.status(200).json({
      success: true,
      token,
      user: {
        ...tokenPayload,
        profil: profileData
      }
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/auth/me', authenticateToken, async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user
  });
});

// ==============================================================================
// 3. DANIŞMAN ROTLARI
// ==============================================================================

/**
 * GET /api/v1/advisors/me/students
 * Danışmana bağlı öğrencilerin özet tablosunu döner (GNO yerine Sınıf ve Öğretim Türü)
 */
app.get('/api/v1/advisors/me/students', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'DANISMAN') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  const advisorId = req.user.referans_id;

  try {
    const advisorQuery = `
      SELECT 
        d.id,
        d.unvan,
        d.ad_soyad,
        d.eposta,
        d.telefon,
        d.oda_no,
        json_build_object(
          'id', b.id,
          'ad', b.ad,
          'kod', b.kod,
          'bolum_baskani', b.bolum_baskani,
          'fakulte', json_build_object(
            'id', f.id,
            'ad', f.ad,
            'kod', f.kod,
            'dekan_ad', f.dekan_ad
          )
        ) AS bolum
      FROM danismanlar d
      INNER JOIN bolumler b ON d.bolum_id = b.id
      INNER JOIN fakulteler f ON b.fakulte_id = f.id
      WHERE d.id = $1
    `;
    const advisorRes = await pool.query(advisorQuery, [advisorId]);

    if (advisorRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Danışman kaydı bulunamadı.' });
    }

    const advisor = advisorRes.rows[0];

    const studentsQuery = `
      SELECT 
        id, 
        ogrenci_no, 
        ad_soyad, 
        sinif, 
        ogretim_turu,
        kan_grubu,
        cep_tel_no,
        eposta,
        durum
      FROM ogrenciler
      WHERE danisman_id = $1
      ORDER BY ad_soyad ASC
    `;
    const studentsRes = await pool.query(studentsQuery, [advisorId]);
    advisor.ogrenciler = studentsRes.rows;

    return res.status(200).json({ success: true, data: advisor });
  } catch (error) {
    next(error);
  }
});

app.post('/api/v1/advisors/me/announcements', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'DANISMAN') {
    return res.status(403).json({
      success: false,
      error: 'Duyuru oluşturma yetkisi yalnızca Akademik Danışmanlardadır.'
    });
  }

  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  const { sendToAll, studentIds } = req.body || {};

  if (!title || title.length > 160 || !body || body.length > 5000) {
    return res.status(400).json({
      success: false,
      error: 'Başlık 1-160, duyuru metni 1-5000 karakter arasında olmalıdır.'
    });
  }

  if (typeof sendToAll !== 'boolean') {
    return res.status(400).json({
      success: false,
      error: 'Duyurunun tüm öğrencilere mi gönderileceği belirtilmelidir.'
    });
  }

  let selectedIds = [];
  if (!sendToAll) {
    if (
      !Array.isArray(studentIds) ||
      studentIds.length === 0 ||
      !studentIds.every((id) => Number.isInteger(id) && id > 0)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Seçilen öğrenci listesi boş veya geçersiz.'
      });
    }
    selectedIds = [...new Set(studentIds)];
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    let recipientIds;
    if (sendToAll) {
      const studentsRes = await client.query(
        'SELECT id FROM ogrenciler WHERE danisman_id = $1',
        [req.user.referans_id]
      );
      recipientIds = studentsRes.rows.map((student) => student.id);
    } else {
      const studentsRes = await client.query(
        'SELECT id FROM ogrenciler WHERE danisman_id = $1 AND id = ANY($2::int[])',
        [req.user.referans_id, selectedIds]
      );
      recipientIds = studentsRes.rows.map((student) => student.id);
      if (recipientIds.length !== selectedIds.length) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          success: false,
          error: 'Bir veya daha fazla öğrenci bu danışmana bağlı değil.'
        });
      }
    }

    if (recipientIds.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        error: 'Duyuru gönderilecek öğrenci bulunamadı.'
      });
    }

    const announcementRes = await client.query(
      `INSERT INTO duyurular (danisman_id, baslik, icerik)
       VALUES ($1, $2, $3)
       RETURNING id, baslik, icerik, olusturulma_tarihi`,
      [req.user.referans_id, title, body]
    );
    const announcement = announcementRes.rows[0];

    await client.query(
      `INSERT INTO duyuru_alicilari (duyuru_id, ogrenci_id)
       SELECT $1, unnest($2::int[])`,
      [announcement.id, recipientIds]
    );
    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      data: { ...announcement, alici_sayisi: recipientIds.length }
    });
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        return next(rollbackError);
      }
    }
    return next(error);
  } finally {
    client?.release();
  }
});

// ==============================================================================
// 4. ÖĞRENCİ BİLGİ FORMU (TF-ÖİŞL-13) ROTLARI
// ==============================================================================

/**
 * GET /api/v1/students/me
 * Giriş yapan öğrencinin tüm formunu (ÖBS + Güncellenebilir alanlar) döner
 */
app.get('/api/v1/students/me', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  const studentId = req.user.referans_id;

  try {
    const studentQuery = `
      SELECT 
        o.*,
        json_build_object(
          'id', d.id,
          'unvan', d.unvan,
          'ad_soyad', d.ad_soyad,
          'eposta', d.eposta,
          'telefon', d.telefon,
          'oda_no', d.oda_no
        ) AS danisman,
        json_build_object(
          'ad', b.ad,
          'kod', b.kod,
          'fakulte', f.ad
        ) AS akademik_bolum
      FROM ogrenciler o
      INNER JOIN danismanlar d ON o.danisman_id = d.id
      INNER JOIN bolumler b ON d.bolum_id = b.id
      INNER JOIN fakulteler f ON b.fakulte_id = f.id
      WHERE o.id = $1
    `;
    const studentRes = await pool.query(studentQuery, [studentId]);

    if (studentRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Öğrenci kaydı bulunamadı.' });
    }

    return res.status(200).json({ success: true, data: studentRes.rows[0] });
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/students/me/announcements', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca öğrenciler erişebilir.'
    });
  }

  try {
    const announcementsRes = await pool.query(
      `SELECT d.id, d.baslik, d.icerik, d.olusturulma_tarihi,
              a.ad_soyad AS danisman_ad_soyad
       FROM duyuru_alicilari da
       INNER JOIN duyurular d ON d.id = da.duyuru_id
       INNER JOIN danismanlar a ON a.id = d.danisman_id
       WHERE da.ogrenci_id = $1
       ORDER BY d.olusturulma_tarihi DESC, d.id DESC`,
      [req.user.referans_id]
    );

    return res.status(200).json({ success: true, data: announcementsRes.rows });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/v1/students/me/form
 * Öğrencinin bilgi formunu güncellemesi.
 * KURAL: ÖBS alanları (ad_soyad, tc_kimlik, ogrenci_no, bolum, sinif, ogretim_turu, dogum_yeri_tarihi, uyruk, onceki_mezun_okul)
 * KESİNLİKLE GÜNCELLENEMEZ. Sadece izin verilen form alanları güncellenir.
 */
app.put('/api/v1/students/me/form', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler kendi bilgi formunu güncelleyebilir.'
    });
  }

  const studentId = req.user.referans_id;
  const f = req.body;

  try {
    const updateQuery = `
      UPDATE ogrenciler 
      SET 
        -- İletişim & Kişisel
        kan_grubu = COALESCE($1, kan_grubu),
        cep_tel_no = COALESCE($2, cep_tel_no),
        eposta = COALESCE($3, eposta),
        ikamet_turu = COALESCE($4, ikamet_turu),
        adres = COALESCE($5, adres),
        aile_adres_telefon = COALESCE($6, aile_adres_telefon),

        -- Özel Durumlar
        engel_durumu = COALESCE($7, engel_durumu),
        engel_orani = COALESCE($8, engel_orani),
        engel_aciklama = COALESCE($9, engel_aciklama),
        kronik_hastalik_durumu = COALESCE($10, kronik_hastalik_durumu),
        kronik_hastalik_aciklama = COALESCE($11, kronik_hastalik_aciklama),
        sehit_gazi_cocugu = COALESCE($12, sehit_gazi_cocugu),
        yetistirme_yurdu = COALESCE($13, yetistirme_yurdu),

        -- Anne
        anne_ad_soyad = COALESCE($14, anne_ad_soyad),
        anne_tel = COALESCE($15, anne_tel),
        anne_meslek = COALESCE($16, anne_meslek),
        anne_sosyal_guvence = COALESCE($17, anne_sosyal_guvence),
        anne_isyeri = COALESCE($18, anne_isyeri),
        anne_aylik_gelir = COALESCE($19, anne_aylik_gelir),
        anne_ogrenim_durumu = COALESCE($20, anne_ogrenim_durumu),
        anne_hayatta = COALESCE($21, anne_hayatta),
        anne_vefat_yili = COALESCE($22, anne_vefat_yili),

        -- Baba
        baba_ad_soyad = COALESCE($23, baba_ad_soyad),
        baba_tel = COALESCE($24, baba_tel),
        baba_meslek = COALESCE($25, baba_meslek),
        baba_sosyal_guvence = COALESCE($26, baba_sosyal_guvence),
        baba_isyeri = COALESCE($27, baba_isyeri),
        baba_aylik_gelir = COALESCE($28, baba_aylik_gelir),
        baba_ogrenim_durumu = COALESCE($29, baba_ogrenim_durumu),
        baba_hayatta = COALESCE($30, baba_hayatta),
        baba_vefat_yili = COALESCE($31, baba_vefat_yili),

        -- Aile Durumu
        anne_baba_birlikte_mi = COALESCE($32, anne_baba_birlikte_mi),
        ailede_engelli_birey = COALESCE($33, ailede_engelli_birey),
        ailede_engelli_aciklama = COALESCE($34, ailede_engelli_aciklama),
        aile_aylik_gelir = COALESCE($35, aile_aylik_gelir),
        aile_oturdugu_ev = COALESCE($36, aile_oturdugu_ev),
        aile_mulkleri = COALESCE($37, aile_mulkleri),

        -- Kardeş Sayıları
        kardes_okul_oncesi_ilkogretim = COALESCE($38, kardes_okul_oncesi_ilkogretim),
        kardes_lise = COALESCE($39, kardes_lise),
        kardes_uni_kent_ici = COALESCE($40, kardes_uni_kent_ici),
        kardes_uni_kent_disi = COALESCE($41, kardes_uni_kent_disi),
        toplam_kardes_sayisi = COALESCE($42, toplam_kardes_sayisi),

        -- Burs / Kredi / Çalışma
        burs_aliyor_mu = COALESCE($43, burs_aliyor_mu),
        burs_miktari = COALESCE($44, burs_miktari),
        ogrenim_kredisi_aliyor_mu = COALESCE($45, ogrenim_kredisi_aliyor_mu),
        ogrenim_kredisi_miktari = COALESCE($46, ogrenim_kredisi_miktari),
        calisiyor_musunuz = COALESCE($47, calisiyor_musunuz),
        calisma_gelir_miktari = COALESCE($48, calisma_gelir_miktari)
      WHERE id = $49
      RETURNING *
    `;

    const values = [
      f.kan_grubu, f.cep_tel_no, f.eposta, f.ikamet_turu, f.adres, f.aile_adres_telefon,
      f.engel_durumu, f.engel_orani, f.engel_aciklama, f.kronik_hastalik_durumu, f.kronik_hastalik_aciklama, f.sehit_gazi_cocugu, f.yetistirme_yurdu,
      f.anne_ad_soyad, f.anne_tel, f.anne_meslek, f.anne_sosyal_guvence, f.anne_isyeri, f.anne_aylik_gelir, f.anne_ogrenim_durumu, f.anne_hayatta, f.anne_vefat_yili,
      f.baba_ad_soyad, f.baba_tel, f.baba_meslek, f.baba_sosyal_guvence, f.baba_isyeri, f.baba_aylik_gelir, f.baba_ogrenim_durumu, f.baba_hayatta, f.baba_vefat_yili,
      f.anne_baba_birlikte_mi, f.ailede_engelli_birey, f.ailede_engelli_aciklama, f.aile_aylik_gelir, f.aile_oturdugu_ev, f.aile_mulkleri,
      f.kardes_okul_oncesi_ilkogretim, f.kardes_lise, f.kardes_uni_kent_ici, f.kardes_uni_kent_disi, f.toplam_kardes_sayisi,
      f.burs_aliyor_mu, f.burs_miktari, f.ogrenim_kredisi_aliyor_mu, f.ogrenim_kredisi_miktari, f.calisiyor_musunuz, f.calisma_gelir_miktari,
      studentId
    ];

    const updateRes = await pool.query(updateQuery, values);

    return res.status(200).json({
      success: true,
      message: 'Öğrenci Bilgi Formu başarıyla kaydedildi.',
      data: updateRes.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// Eski PUT /contact endpoint'i ile geriye dönük tam uyumluluk
app.put('/api/v1/students/me/contact', authenticateToken, async (req, res, next) => {
  const { telefon, eposta } = req.body;
  req.body = { cep_tel_no: telefon, eposta };
  return app._router.handle(
    Object.assign(req, { url: '/api/v1/students/me/form', method: 'PUT' }),
    res,
    next
  );
});

/**
 * GET /api/v1/students/:ogrenci_no
 * Belirli öğrencinin tüm TF-ÖİŞL-13 formunu döner (Danışman İnceleme Çekmecesi)
 */
app.get('/api/v1/students/:ogrenci_no', async (req, res, next) => {
  const ogrenciNo = req.params.ogrenci_no;

  try {
    const studentQuery = `
      SELECT 
        o.*,
        json_build_object(
          'id', d.id,
          'unvan', d.unvan,
          'ad_soyad', d.ad_soyad,
          'eposta', d.eposta,
          'telefon', d.telefon,
          'oda_no', d.oda_no
        ) AS danisman,
        json_build_object(
          'ad', b.ad,
          'kod', b.kod,
          'fakulte', f.ad
        ) AS akademik_bolum
      FROM ogrenciler o
      INNER JOIN danismanlar d ON o.danisman_id = d.id
      INNER JOIN bolumler b ON d.bolum_id = b.id
      INNER JOIN fakulteler f ON b.fakulte_id = f.id
      WHERE o.ogrenci_no = $1
    `;
    const studentResult = await pool.query(studentQuery, [ogrenciNo]);

    if (studentResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: `Öğrenci No: ${ogrenciNo} olan öğrenci bulunamadı.`
      });
    }

    return res.status(200).json({
      success: true,
      data: studentResult.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// ==============================================================================
// HATA YÖNETİMİ
// ==============================================================================
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `İstenen endpoint bulunamadı: ${req.method} ${req.originalUrl}`
  });
});

app.use((err, req, res, next) => {
  console.error('[Sunucu Hatası]:', err);
  res.status(500).json({
    success: false,
    error: 'Sunucu tarafında beklenmeyen bir hata oluştu.',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(` Selçuk Danışmanlık API Servisi Aktif!              `);
    console.log(` Port        : ${PORT}                             `);
    console.log(` URL         : http://localhost:${PORT}             `);
    console.log(` Swagger     : http://localhost:${PORT}/api-docs/    `);
    console.log(` Form API    : http://localhost:${PORT}/api/v1/students/me/form`);
    console.log(`====================================================`);
  });
}

module.exports = { app, pool };
