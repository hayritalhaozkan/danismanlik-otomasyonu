require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const swaggerUi = require('swagger-ui-express');
const { Pool } = require('pg');
const openapiSpec = require('./openapi.json');
const { UniversityApiClient } = require('./universityApi');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'selcuk_jwt_secret_key_2026';
const universityApi = new UniversityApiClient();
const studentFormFields = [
  'kan_grubu', 'cep_tel_no', 'eposta', 'ikamet_turu', 'adres', 'aile_adres_telefon',
  'engel_durumu', 'engel_orani', 'engel_aciklama', 'kronik_hastalik_durumu',
  'kronik_hastalik_aciklama', 'sehit_gazi_cocugu', 'yetistirme_yurdu',
  'anne_ad_soyad', 'anne_tel', 'anne_meslek', 'anne_sosyal_guvence', 'anne_isyeri',
  'anne_aylik_gelir', 'anne_ogrenim_durumu', 'anne_hayatta', 'anne_vefat_yili',
  'baba_ad_soyad', 'baba_tel', 'baba_meslek', 'baba_sosyal_guvence', 'baba_isyeri',
  'baba_aylik_gelir', 'baba_ogrenim_durumu', 'baba_hayatta', 'baba_vefat_yili',
  'anne_baba_birlikte_mi', 'ailede_engelli_birey', 'ailede_engelli_aciklama',
  'aile_aylik_gelir', 'aile_oturdugu_ev', 'aile_mulkleri',
  'kardes_okul_oncesi_ilkogretim', 'kardes_lise', 'kardes_uni_kent_ici',
  'kardes_uni_kent_disi', 'toplam_kardes_sayisi', 'burs_aliyor_mu', 'burs_miktari',
  'ogrenim_kredisi_aliyor_mu', 'ogrenim_kredisi_miktari', 'calisiyor_musunuz',
  'calisma_gelir_miktari'
];
const numericStudentFormFields = new Set([
  'anne_aylik_gelir',
  'baba_aylik_gelir',
  'aile_aylik_gelir',
  'burs_miktari',
  'ogrenim_kredisi_miktari',
  'calisma_gelir_miktari'
]);
const integerStudentFormFields = new Set([
  'kardes_okul_oncesi_ilkogretim',
  'kardes_lise',
  'kardes_uni_kent_ici',
  'kardes_uni_kent_disi',
  'toplam_kardes_sayisi'
]);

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

// PostgreSQL stores only application-owned student forms and announcements.
async function ensureDatabaseTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ogrenci_formlari (
      ogrenci_id INT PRIMARY KEY,
      form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS duyurular (
      id SERIAL PRIMARY KEY,
      danisman_id INT NOT NULL,
      danisman_ad_soyad VARCHAR(150),
      baslik VARCHAR(160) NOT NULL,
      icerik TEXT NOT NULL,
      olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE duyurular ADD COLUMN IF NOT EXISTS danisman_ad_soyad VARCHAR(150);
    ALTER TABLE duyurular DROP CONSTRAINT IF EXISTS duyurular_danisman_id_fkey;

    CREATE TABLE IF NOT EXISTS duyuru_alicilari (
      duyuru_id INT NOT NULL REFERENCES duyurular(id) ON DELETE CASCADE,
      ogrenci_id INT NOT NULL,
      PRIMARY KEY (duyuru_id, ogrenci_id)
    );
    ALTER TABLE duyuru_alicilari DROP CONSTRAINT IF EXISTS duyuru_alicilari_ogrenci_id_fkey;

    CREATE INDEX IF NOT EXISTS idx_duyuru_alicilari_ogrenci
      ON duyuru_alicilari(ogrenci_id, duyuru_id);
    CREATE INDEX IF NOT EXISTS idx_duyurular_danisman
      ON duyurular(danisman_id, olusturulma_tarihi DESC);
  `);

  const legacyTablesResult = await pool.query(`
    SELECT to_regclass('public.kullanicilar') AS users,
           to_regclass('public.ogrenciler') AS students,
           to_regclass('public.danismanlar') AS advisors,
           to_regclass('public.bolumler') AS departments,
           to_regclass('public.fakulteler') AS faculties
  `);
  const legacyTables = legacyTablesResult.rows[0];
  if (Object.values(legacyTables).some(Boolean)) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      if (legacyTables.students) {
        await client.query(`
          INSERT INTO ogrenci_formlari (ogrenci_id, form_data)
          SELECT id,
                 to_jsonb(o) - ARRAY[
                   'id', 'danisman_id', 'ogrenci_no', 'ad_soyad', 'tc_kimlik',
                   'sinif', 'ogretim_turu', 'dogum_yeri_tarihi', 'uyruk',
                   'onceki_mezun_okul', 'durum', 'kayit_tarihi', 'olusturulma_tarihi'
                 ]::text[]
          FROM ogrenciler AS o
          ON CONFLICT (ogrenci_id) DO NOTHING
        `);

        const missingForms = await client.query(`
          SELECT count(*) FROM ogrenciler o
          LEFT JOIN ogrenci_formlari f ON f.ogrenci_id = o.id
          WHERE f.ogrenci_id IS NULL
        `);
        if (Number(missingForms.rows[0].count) > 0) {
          throw new Error('Legacy student form data migration was incomplete.');
        }
      }

      if (legacyTables.advisors) {
        await client.query(`
          UPDATE duyurular d
          SET danisman_ad_soyad = a.ad_soyad
          FROM danismanlar a
          WHERE d.danisman_id = a.id
            AND (d.danisman_ad_soyad IS NULL OR btrim(d.danisman_ad_soyad) = '')
        `);
      }

      await client.query('DROP TABLE IF EXISTS kullanicilar');
      await client.query('DROP TABLE IF EXISTS ogrenciler');
      await client.query('DROP TABLE IF EXISTS danismanlar');
      await client.query('DROP TABLE IF EXISTS bolumler');
      await client.query('DROP TABLE IF EXISTS fakulteler');
      await client.query('COMMIT');
      console.log('[DB]: Eski kurumsal tablolar taşındı ve kaldırıldı.');
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          'Legacy university data migration and rollback both failed.'
        );
      }
      throw error;
    } finally {
      client.release();
    }
  }

  console.log('[DB]: Uygulama formları ve duyuru tabloları hazır.');
}

ensureDatabaseTables().catch((error) => {
  console.error('[DB Şema Hazırlama Hatası]:', error.message);
});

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
const mockApiPublicUrl = process.env.MOCK_API_PUBLIC_URL || 'http://localhost:4000';
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(null, {
  swaggerOptions: {
    urls: [
      { url: '/api-docs/openapi.json', name: 'Uygulama API’si (Frontend ↔ Backend)' },
      { url: `${mockApiPublicUrl}/openapi.json`, name: 'Bilgi İşlem Mock API’si' }
    ],
    'urls.primaryName': 'Uygulama API’si (Frontend ↔ Backend)'
  }
}));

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

async function mergeStudentWithForm(student) {
  const formResult = await pool.query(
    'SELECT form_data FROM ogrenci_formlari WHERE ogrenci_id = $1',
    [student.id]
  );
  return { ...student, ...(formResult.rows[0]?.form_data || {}) };
}

async function getStudentWithForm(studentId) {
  const student = await universityApi.getStudentById(studentId);
  return mergeStudentWithForm(student);
}

async function getAdvisorWithStudentForms(advisorId) {
  const advisor = await universityApi.getAdvisorWithStudents(advisorId);
  const studentIds = advisor.ogrenciler.map((student) => student.id);
  if (studentIds.length === 0) return advisor;

  const formsResult = await pool.query(
    'SELECT ogrenci_id, form_data FROM ogrenci_formlari WHERE ogrenci_id = ANY($1::int[])',
    [studentIds]
  );
  const formsByStudentId = new Map(
    formsResult.rows.map((row) => [row.ogrenci_id, row.form_data || {}])
  );
  advisor.ogrenciler = advisor.ogrenciler.map((student) => {
    const formData = formsByStudentId.get(student.id) || {};
    const editableFields = Object.fromEntries(
      studentFormFields
        .filter((field) => Object.hasOwn(formData, field))
        .map((field) => [field, formData[field]])
    );
    return { ...student, ...editableFields };
  });
  return advisor;
}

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
  const { username, password } = req.body || {};

  if (
    typeof username !== 'string' ||
    !username.trim() ||
    typeof password !== 'string' ||
    !password
  ) {
    return res.status(400).json({
      success: false,
      error: 'Kullanıcı adı ve şifre zorunludur.'
    });
  }

  try {
    const user = await universityApi.login(username.trim(), password);

    const tokenPayload = {
      user_id: user.user_id,
      username: user.username,
      rol: user.rol,
      referans_id: user.referans_id,
      sicil_no: user.sicil_no,
      ad_soyad: user.ad_soyad || user.username
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '8h' });

    return res.status(200).json({
      success: true,
      token,
      user: {
        ...tokenPayload,
        profil: user.profil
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

  const advisorId = req.user.sicil_no || req.user.referans_id;

  try {
    const advisor = await getAdvisorWithStudentForms(advisorId);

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
    const advisor = await universityApi.getAdvisorWithStudents(req.user.referans_id);
    const advisorStudentIds = advisor.ogrenciler.map((student) => student.id);
    let recipientIds;

    if (sendToAll) {
      recipientIds = advisorStudentIds;
    } else {
      const advisorStudentIdSet = new Set(advisorStudentIds);
      if (selectedIds.some((id) => !advisorStudentIdSet.has(id))) {
        return res.status(403).json({
          success: false,
          error: 'Bir veya daha fazla öğrenci bu danışmana bağlı değil.'
        });
      }
      recipientIds = selectedIds;
    }

    if (recipientIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Duyuru gönderilecek öğrenci bulunamadı.'
      });
    }

    client = await pool.connect();
    await client.query('BEGIN');

    const announcementRes = await client.query(
      `INSERT INTO duyurular (danisman_id, danisman_ad_soyad, baslik, icerik)
       VALUES ($1, $2, $3, $4)
       RETURNING id, baslik, icerik, olusturulma_tarihi`,
      [req.user.referans_id, advisor.ad_soyad, title, body]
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
    const student = await getStudentWithForm(studentId);
    return res.status(200).json({ success: true, data: student });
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
              COALESCE(d.danisman_ad_soyad, 'Danışman') AS danisman_ad_soyad
       FROM duyuru_alicilari da
       INNER JOIN duyurular d ON d.id = da.duyuru_id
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
  const formInput = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {};
  const formData = {};
  for (const field of studentFormFields) {
    if (!Object.hasOwn(formInput, field) || formInput[field] === null) continue;

    const value = formInput[field];
    if (numericStudentFormFields.has(field) || integerStudentFormFields.has(field)) {
      if (value === '') continue;
      if (typeof value !== 'number' && typeof value !== 'string') {
        return res.status(400).json({
          success: false,
          error: `Form alanı geçersiz: ${field}.`
        });
      }
      const numberValue = Number(value);
      if (!Number.isFinite(numberValue) ||
          (integerStudentFormFields.has(field) && !Number.isInteger(numberValue))) {
        return res.status(400).json({
          success: false,
          error: `Form alanı geçersiz: ${field}.`
        });
      }
      formData[field] = numberValue;
    } else if (typeof value !== 'string') {
      return res.status(400).json({
        success: false,
        error: `Form alanı geçersiz: ${field}.`
      });
    } else {
      formData[field] = value;
    }
  }

  try {
    const student = await universityApi.getStudentById(studentId);
    const updateRes = await pool.query(
      `INSERT INTO ogrenci_formlari (ogrenci_id, form_data)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (ogrenci_id) DO UPDATE SET
         form_data = ogrenci_formlari.form_data || EXCLUDED.form_data,
         guncellenme_tarihi = CURRENT_TIMESTAMP
       RETURNING form_data`,
      [studentId, JSON.stringify(formData)]
    );

    return res.status(200).json({
      success: true,
      message: 'Öğrenci Bilgi Formu başarıyla kaydedildi.',
      data: { ...student, ...updateRes.rows[0].form_data }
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
    const student = await universityApi.getStudentByNumber(ogrenciNo);
    const studentWithForm = await mergeStudentWithForm(student);
    return res.status(200).json({
      success: true,
      data: studentWithForm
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
  const statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;
  res.status(statusCode).json({
    success: false,
    error: statusCode === 500
      ? 'Sunucu tarafında beklenmeyen bir hata oluştu.'
      : err.message,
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

module.exports = { app, pool, universityApi };
