require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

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

// Otomatik Tablo ve Şema Doğrulayıcısı (Auto Migration)
async function ensureDatabaseTables() {
  try {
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
    console.log('[DB]: Kullanıcılar tablosu ve demo hesaplar başarıyla doğrulandı.');
  } catch (err) {
    console.error('[DB Tablo Doğrulama Hatası]:', err.message);
  }
}

// Başlangıçta tabloları kontrol et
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

// Loglayıcı
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// JWT Yetkilendirme Middleware'i
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // "Bearer TOKEN"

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
// 1. HEALTHCHECK & GENEL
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
// 2. AUTHENTICATION & LOGIN SEAMS
// ==============================================================================

/**
 * POST /api/v1/auth/login
 * Üniversite Mock SSO / JWT Giriş Uç Noktası
 */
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

    // Şifre kontrolü (prototipte düz metin / bcrypt uyumlu)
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

    // Rolüne göre isim ve ek bilgileri al
    let profileData = {};
    if (user.rol === 'DANISMAN') {
      const danismanRes = await pool.query(
        'SELECT id, unvan, ad_soyad, eposta, telefon, oda_no FROM danismanlar WHERE id = $1',
        [user.referans_id]
      );
      if (danismanRes.rows.length > 0) profileData = danismanRes.rows[0];
    } else if (user.rol === 'OGRENCI') {
      const ogrenciRes = await pool.query(
        'SELECT id, ogrenci_no, ad_soyad, sinif, gno, eposta, telefon FROM ogrenciler WHERE id = $1',
        [user.referans_id]
      );
      if (ogrenciRes.rows.length > 0) profileData = ogrenciRes.rows[0];
    }

    // JWT oluştur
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

/**
 * GET /api/v1/auth/me
 * Mevcut oturum bilgilerini doğrular
 */
app.get('/api/v1/auth/me', authenticateToken, async (req, res, next) => {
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
 * Giriş yapan aktif danışmanın kendi profilini ve öğrencilerini döner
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
      SELECT id, ogrenci_no, ad_soyad, sinif, gno, durum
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

/**
 * GET /api/v1/advisors/:id/students
 * Danışman ID ile genel erişim (Decoupled uyumluluk)
 */
app.get('/api/v1/advisors/:id/students', async (req, res, next) => {
  const advisorId = req.params.id;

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
    const advisorResult = await pool.query(advisorQuery, [advisorId]);

    if (advisorResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: `ID: ${advisorId} olan danışman bulunamadı.`
      });
    }

    const advisor = advisorResult.rows[0];

    const studentsQuery = `
      SELECT id, ogrenci_no, ad_soyad, sinif, gno, durum
      FROM ogrenciler
      WHERE danisman_id = $1
      ORDER BY ad_soyad ASC
    `;
    const studentsResult = await pool.query(studentsQuery, [advisorId]);
    advisor.ogrenciler = studentsResult.rows;

    return res.status(200).json({ success: true, data: advisor });
  } catch (error) {
    next(error);
  }
});

// ==============================================================================
// 4. ÖĞRENCİ ROTLARI
// ==============================================================================

/**
 * GET /api/v1/students/me
 * Giriş yapan öğrencinin kendi profilini ve atanmış danışmanını döner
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
        o.id,
        o.ogrenci_no,
        o.ad_soyad,
        o.sinif,
        o.gno,
        o.tc_kimlik,
        o.eposta,
        o.telefon,
        o.durum,
        o.kayit_tarihi,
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

/**
 * PUT /api/v1/students/me/contact
 * Öğrencinin YALNIZCA kendi iletişim bilgilerini (telefon, eposta) güncellemesi
 * GNO, Sınıf, TC Kimlik sunucu tarafından kilitlidir.
 */
app.put('/api/v1/students/me/contact', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler kendi iletişim bilgilerini güncelleyebilir.'
    });
  }

  const studentId = req.user.referans_id;
  const { telefon, eposta } = req.body;

  if (!telefon && !eposta) {
    return res.status(400).json({
      success: false,
      error: 'Güncellenecek telefon veya e-posta bilgisi iletilmedi.'
    });
  }

  try {
    const updateQuery = `
      UPDATE ogrenciler 
      SET 
        telefon = COALESCE($1, telefon),
        eposta = COALESCE($2, eposta)
      WHERE id = $3
      RETURNING id, ogrenci_no, ad_soyad, sinif, gno, tc_kimlik, eposta, telefon, durum
    `;
    const updateRes = await pool.query(updateQuery, [telefon, eposta, studentId]);

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Öğrenci bulunamadı.' });
    }

    return res.status(200).json({
      success: true,
      message: 'İletişim bilgileriniz başarıyla güncellendi.',
      data: updateRes.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/students/:ogrenci_no
 * Genel detay görüntüleme (Danışman Drawer için)
 */
app.get('/api/v1/students/:ogrenci_no', async (req, res, next) => {
  const ogrenciNo = req.params.ogrenci_no;

  try {
    const studentQuery = `
      SELECT 
        o.id,
        o.ogrenci_no,
        o.ad_soyad,
        o.sinif,
        o.gno,
        o.tc_kimlik,
        o.eposta,
        o.telefon,
        o.durum,
        o.kayit_tarihi,
        json_build_object(
          'id', d.id,
          'unvan', d.unvan,
          'ad_soyad', d.ad_soyad,
          'eposta', d.eposta,
          'telefon', d.telefon,
          'oda_no', d.oda_no
        ) AS danisman
      FROM ogrenciler o
      INNER JOIN danismanlar d ON o.danisman_id = d.id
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
// HATA YÖNETİMİ (Error Handling)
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

// ==============================================================================
// SUNUCUYU BAŞLAT
// ==============================================================================
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(` Selçuk Danışmanlık API Servisi Aktif!              `);
    console.log(` Port        : ${PORT}                             `);
    console.log(` URL         : http://localhost:${PORT}             `);
    console.log(` Healthcheck : http://localhost:${PORT}/health      `);
    console.log(` Auth Login  : http://localhost:${PORT}/api/v1/auth/login`);
    console.log(`====================================================`);
  });
}

module.exports = { app, pool };
