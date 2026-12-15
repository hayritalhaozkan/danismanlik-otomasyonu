const { config } = require('./config');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const swaggerUi = require('swagger-ui-express');
const { Pool } = require('pg');
const openapiSpec = require('./openapi.json');
const { UniversityApiClient } = require('./universityApi');
const { buildZipBuffer, sanitizeZipEntryName } = require('./zipBuilder');

const app = express();
const PORT = config.port;
const JWT_SECRET = config.jwtSecret;
const universityApi = new UniversityApiClient(config.universityApiBaseUrl);
const studentFormFields = [
  'tc_kimlik_no', 'ogretim_turu', 'cep_tel', 'eposta', 'foto',
  'dogum_ulke', 'dogum_yeri', 'dogum_tarihi', 'onceki_mezun_okul', 'aile_ulke', 'aile_ili',
  'aile_adres', 'aile_telefon',
  'kan_grubu', 'ikamet_turu', 'ikamet_diger_aciklama', 'adres',
  'engel_durumu', 'engel_belgesi_var_mi', 'engel_orani', 'engel_aciklama', 'kronik_hastalik_durumu',
  'kronik_hastalik_aciklama', 'sehit_gazi_cocugu', 'yetistirme_yurdu',
  'anne_ad_soyad', 'anne_cep_tel', 'anne_meslek', 'anne_sosyal_guvence', 'anne_isyeri',
  'anne_aylik_gelir', 'anne_ogrenim_durumu', 'anne_hayatta', 'anne_vefat_yili',
  'baba_ad_soyad', 'baba_cep_tel', 'baba_meslek', 'baba_sosyal_guvence', 'baba_isyeri',
  'baba_aylik_gelir', 'baba_ogrenim_durumu', 'baba_hayatta', 'baba_vefat_yili',
  'anne_baba_birlikte_mi', 'ailede_engelli_birey', 'ailede_engelli_aciklama',
  'aile_aylik_gelir', 'aile_oturdugu_ev', 'aile_mulkleri',
  'kardes_okul_oncesi_ilkogretim', 'kardes_lise', 'kardes_uni_kent_ici',
  'kardes_uni_kent_disi', 'toplam_kardes_sayisi', 'burs_aliyor_mu', 'burs_miktari',
  'burslar',
  'ogrenim_kredisi_aliyor_mu', 'ogrenim_kredisi_miktari', 'calisiyor_musunuz',
  'calisma_gelir_miktari',
  'kvkk_onay', 'kvkk_onay_tarihi'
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
const dateStudentFormFields = new Set(['dogum_tarihi']);
const validStudentFormChoices = new Map([
  ['engel_belgesi_var_mi', new Set(['', 'EVET', 'HAYIR'])],
  ['ogretim_turu', new Set(['', 'N.Ö.', 'İ.Ö.', 'NO', 'İÖ'])],
  ['kvkk_onay', new Set(['', 'EVET', 'HAYIR'])]
]);

function isValidDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.toISOString().slice(0, 10) === value;
}

// ==============================================================================
// VERİTABANI BAĞLANTISI (PostgreSQL Pool)
// ==============================================================================
const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[DB Hata]: Beklenmeyen veritabanı havuzu hatası:', err.message);
});

// PostgreSQL stores application-owned student forms and advisor notes.
async function ensureDatabaseTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ogrenci_formlari (
      ogrenci_id BIGINT PRIMARY KEY,
      ogrenci_no VARCHAR(32),
      form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE ogrenci_formlari
      ADD COLUMN IF NOT EXISTS ogrenci_no VARCHAR(32);
    ALTER TABLE ogrenci_formlari
      ALTER COLUMN ogrenci_id TYPE BIGINT;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_ogrenci_formlari_ogrenci_no
      ON ogrenci_formlari(ogrenci_no)
      WHERE ogrenci_no IS NOT NULL;

    DROP TABLE IF EXISTS duyuru_alicilari;
    DROP TABLE IF EXISTS duyurular;

    CREATE TABLE IF NOT EXISTS ogrenci_notlari (
      id SERIAL PRIMARY KEY,
      ogrenci_no VARCHAR(32) NOT NULL,
      not_turu VARCHAR(40) NOT NULL,
      icerik TEXT NOT NULL,
      yazan_danisman_sicil_no VARCHAR(150) NOT NULL,
      yazan_danisman_ad_soyad VARCHAR(150) NOT NULL,
      guncelleyen_danisman_sicil_no VARCHAR(150),
      guncelleyen_danisman_ad_soyad VARCHAR(150),
      olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_ogrenci_notlari_ogrenci
      ON ogrenci_notlari(ogrenci_no, olusturulma_tarihi DESC);
    ALTER TABLE ogrenci_notlari
      ALTER COLUMN yazan_danisman_sicil_no TYPE VARCHAR(150);
    ALTER TABLE ogrenci_notlari
      ALTER COLUMN guncelleyen_danisman_sicil_no TYPE VARCHAR(150);

    CREATE TABLE IF NOT EXISTS burs_kriterleri (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      kriterler JSONB NOT NULL DEFAULT '{}'::jsonb,
      guncelleyen_ad_soyad VARCHAR(150),
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS danisman_gorusme_saatleri (
      id SERIAL PRIMARY KEY,
      danisman_eposta VARCHAR(150) NOT NULL,
      danisman_ad_soyad VARCHAR(150) NOT NULL,
      gun VARCHAR(20) NOT NULL,
      baslangic_saati VARCHAR(5) NOT NULL,
      bitis_saati VARCHAR(5) NOT NULL,
      yer VARCHAR(150) NOT NULL DEFAULT '',
      aciklama VARCHAR(255) NOT NULL DEFAULT '',
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_danisman_gorusme_saatleri_eposta
      ON danisman_gorusme_saatleri(danisman_eposta, gun, baslangic_saati);

    CREATE TABLE IF NOT EXISTS belge_duyurulari (
      id SERIAL PRIMARY KEY,
      danisman_eposta VARCHAR(150) NOT NULL,
      danisman_ad_soyad VARCHAR(150) NOT NULL,
      baslik VARCHAR(180) NOT NULL,
      aciklama TEXT NOT NULL DEFAULT '',
      izinli_dosya_turleri JSONB NOT NULL DEFAULT '["PDF","IMAGE","WORD"]'::jsonb,
      baslangic_tarihi TIMESTAMP WITH TIME ZONE NOT NULL,
      bitis_tarihi TIMESTAMP WITH TIME ZONE NOT NULL,
      silindi_mi BOOLEAN NOT NULL DEFAULT FALSE,
      silinme_tarihi TIMESTAMP WITH TIME ZONE,
      silen_eposta VARCHAR(150),
      olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE belge_duyurulari
      ADD COLUMN IF NOT EXISTS izinli_dosya_turleri JSONB NOT NULL DEFAULT '["PDF","IMAGE","WORD"]'::jsonb;
    ALTER TABLE belge_duyurulari
      ADD COLUMN IF NOT EXISTS silindi_mi BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE belge_duyurulari
      ADD COLUMN IF NOT EXISTS silinme_tarihi TIMESTAMP WITH TIME ZONE;
    ALTER TABLE belge_duyurulari
      ADD COLUMN IF NOT EXISTS silen_eposta VARCHAR(150);
    CREATE INDEX IF NOT EXISTS idx_belge_duyurulari_danisman
      ON belge_duyurulari(danisman_eposta, baslangic_tarihi DESC, id DESC);

    CREATE TABLE IF NOT EXISTS ogrenci_belgeleri (
      id SERIAL PRIMARY KEY,
      duyuru_id INTEGER REFERENCES belge_duyurulari(id) ON DELETE CASCADE,
      ogrenci_no VARCHAR(32) NOT NULL,
      ogrenci_ad_soyad VARCHAR(150) NOT NULL,
      danisman_eposta VARCHAR(150) NOT NULL,
      belge_turu VARCHAR(60) NOT NULL DEFAULT 'DIGER',
      aciklama VARCHAR(255) NOT NULL DEFAULT '',
      dosya_adi VARCHAR(255) NOT NULL,
      mime_type VARCHAR(120) NOT NULL,
      dosya_boyutu INTEGER NOT NULL,
      dosya_icerik BYTEA NOT NULL,
      silindi_mi BOOLEAN NOT NULL DEFAULT FALSE,
      silinme_tarihi TIMESTAMP WITH TIME ZONE,
      silen_eposta VARCHAR(150),
      olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE ogrenci_belgeleri
      ADD COLUMN IF NOT EXISTS duyuru_id INTEGER REFERENCES belge_duyurulari(id) ON DELETE CASCADE;
    ALTER TABLE ogrenci_belgeleri
      ADD COLUMN IF NOT EXISTS silindi_mi BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE ogrenci_belgeleri
      ADD COLUMN IF NOT EXISTS silinme_tarihi TIMESTAMP WITH TIME ZONE;
    ALTER TABLE ogrenci_belgeleri
      ADD COLUMN IF NOT EXISTS silen_eposta VARCHAR(150);
    CREATE INDEX IF NOT EXISTS idx_ogrenci_belgeleri_danisman
      ON ogrenci_belgeleri(danisman_eposta, olusturulma_tarihi DESC);
    CREATE INDEX IF NOT EXISTS idx_ogrenci_belgeleri_ogrenci
      ON ogrenci_belgeleri(ogrenci_no, olusturulma_tarihi DESC);
    CREATE INDEX IF NOT EXISTS idx_ogrenci_belgeleri_duyuru
      ON ogrenci_belgeleri(duyuru_id, ogrenci_no);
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
          INSERT INTO ogrenci_formlari (ogrenci_id, ogrenci_no, form_data)
          SELECT id, ogrenci_no,
                 to_jsonb(o) - ARRAY[
                   'id', 'danisman_id', 'ogrenci_no', 'ad_soyad', 'tc_kimlik',
                   'sinif', 'ogretim_turu', 'dogum_yeri_tarihi', 'uyruk',
                   'onceki_mezun_okul', 'durum', 'kayit_tarihi', 'olusturulma_tarihi'
                 ]::text[]
          FROM ogrenciler AS o
          ON CONFLICT DO NOTHING
        `);

        const missingForms = await client.query(`
          SELECT count(*) FROM ogrenciler o
          LEFT JOIN ogrenci_formlari f ON f.ogrenci_no = o.ogrenci_no
          WHERE f.ogrenci_no IS NULL
        `);
        if (Number(missingForms.rows[0].count) > 0) {
          throw new Error('Legacy student form data migration was incomplete.');
        }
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

  console.log('[DB]: Uygulama formları ve danışman notları hazır.');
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

app.use(express.json({ limit: '10mb' }));

app.get('/api-docs/openapi.json', (req, res) => {
  res.json(openapiSpec);
});
const universityApiOpenApiUrl = config.universityApiOpenApiUrl;
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(null, {
  swaggerOptions: {
    urls: [
      { url: '/api-docs/openapi.json', name: 'Uygulama API’si (Frontend ↔ Backend)' },
      { url: universityApiOpenApiUrl, name: 'Selçuk Test API' }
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

function editableFormData(formData) {
  return Object.fromEntries(
    studentFormFields
      .filter((field) => Object.hasOwn(formData, field))
      .map((field) => [field, formData[field]])
  );
}

async function mergeStudentWithForm(student) {
  const formResult = await pool.query(
    'SELECT form_data FROM ogrenci_formlari WHERE ogrenci_no = $1',
    [student.ogrenci_no]
  );
  return { ...student, ...editableFormData(formResult.rows[0]?.form_data || {}) };
}

async function getStudentWithForm(studentNo) {
  const student = await universityApi.getStudentByNumber(studentNo);
  return mergeStudentWithForm(student);
}

async function getAdvisorWithStudentForms(advisorId) {
  const advisor = await universityApi.getAdvisorWithStudents(advisorId);
  const studentNos = advisor.ogrenciler.map((student) => student.ogrenci_no);
  if (studentNos.length === 0) return advisor;

  const formsResult = await pool.query(
    'SELECT ogrenci_no, form_data FROM ogrenci_formlari WHERE ogrenci_no = ANY($1::varchar[])',
    [studentNos]
  );
  const formsByStudentId = new Map(
    formsResult.rows.map((row) => [row.ogrenci_no, row.form_data || {}])
  );
  advisor.ogrenciler = advisor.ogrenciler.map((student) => {
    const formData = formsByStudentId.get(student.ogrenci_no) || {};
    return { ...student, ...editableFormData(formData) };
  });
  return advisor;
}

async function getAdvisorForStudentNote(req, studentNo) {
  const advisorKey = req.user.eposta || req.user.sicil_no || req.user.referans_id;
  const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
  const ownsStudent = advisor.ogrenciler.some(
    (student) => student.ogrenci_no === studentNo
  );
  if (!ownsStudent) {
    const error = new Error('Bu öğrenci danışmanınıza bağlı değil.');
    error.statusCode = 403;
    throw error;
  }
  return advisor;
}

function parseStudentNoteInput(input) {
  const noteType = typeof input?.not_turu === 'string' ? input.not_turu.trim() : '';
  const content = typeof input?.icerik === 'string' ? input.icerik.trim() : '';
  const allowedTypes = new Set(['GENEL', 'AKADEMIK', 'BURSLAR', 'GORUSME']);

  if (!allowedTypes.has(noteType) || !content || content.length > 5000) {
    const error = new Error('Not türü geçersiz veya not metni 1-5000 karakter arasında olmalıdır.');
    error.statusCode = 400;
    throw error;
  }

  return { noteType, content };
}

function parseNoteId(value) {
  const noteId = Number(value);
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    const error = new Error('Not numarası geçersiz.');
    error.statusCode = 400;
    throw error;
  }
  return noteId;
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
      is_department_head: Boolean(user.is_department_head || user.rol === 'BOLUM_BASKANI'),
      is_advisor: Boolean(user.is_advisor || user.rol === 'DANISMAN' || user.rol === 'BOLUM_BASKANI'),
      baskan_birimkod: user.baskan_birimkod || null,
      baskan_bolum: user.baskan_bolum || null,
      ogrenci_no: user.ogrenci_no,
      referans_id: user.referans_id,
      eposta: user.eposta || user.username,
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

function isDepartmentHead(user) {
  return Boolean(user && (user.is_department_head || user.rol === 'BOLUM_BASKANI'));
}

function isAdvisorUser(user) {
  return Boolean(user && (user.is_advisor || user.rol === 'DANISMAN' || user.rol === 'BOLUM_BASKANI'));
}

/**
 * GET /api/v1/advisors/me/students
 * Danışmana bağlı öğrencilerin özet tablosunu döner (GNO yerine Sınıf ve Öğretim Türü)
 */
app.get('/api/v1/advisors/me/students', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  const advisorId = req.user.eposta || req.user.sicil_no || req.user.referans_id;

  try {
    const advisor = await getAdvisorWithStudentForms(advisorId);

    return res.status(200).json({ success: true, data: advisor });
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/advisors/me/notes', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const advisorKey = req.user.eposta || req.user.sicil_no || req.user.referans_id;
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);
    if (studentNos.length === 0) {
      return res.status(200).json({ success: true, data: [] });
    }
    const notesResult = await pool.query(
      `SELECT id, ogrenci_no, not_turu, icerik,
              yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
              guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
              olusturulma_tarihi, guncellenme_tarihi
       FROM ogrenci_notlari
       WHERE ogrenci_no = ANY($1::varchar[])
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [studentNos]
    );
    return res.status(200).json({ success: true, data: notesResult.rows });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/v1/advisors/me/notes/bulk', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const rawStudentNos = Array.isArray(req.body?.ogrenci_nolar) ? req.body.ogrenci_nolar : [];
    const requestedNos = [...new Set(rawStudentNos.map((no) => String(no || '').trim()).filter(Boolean))];
    if (requestedNos.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'En az bir öğrenci seçilmelidir.'
      });
    }

    const advisorKey = req.user.eposta || req.user.sicil_no || req.user.referans_id;
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const ownedNos = new Set((advisor.ogrenciler || []).map((s) => s.ogrenci_no));
    const unauthorized = requestedNos.filter((no) => !ownedNos.has(no));
    if (unauthorized.length > 0) {
      return res.status(403).json({
        success: false,
        error: 'Seçilen öğrencilerden bazıları danışmanınıza bağlı değil.'
      });
    }

    const advisorIdentifier = advisor.sicil_no || advisor.eposta || advisorKey;
    const insertResult = await pool.query(
      `INSERT INTO ogrenci_notlari (
         ogrenci_no, not_turu, icerik,
         yazan_danisman_sicil_no, yazan_danisman_ad_soyad
       )
       SELECT unnest($1::varchar[]), $2, $3, $4, $5
       RETURNING id, ogrenci_no, not_turu, icerik,
                 yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
                 guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
                 olusturulma_tarihi, guncellenme_tarihi`,
      [requestedNos, noteType, content, advisorIdentifier, advisor.ad_soyad]
    );
    return res.status(201).json({ success: true, data: insertResult.rows });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/advisors/me/students/:studentNo/notes', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    await getAdvisorForStudentNote(req, req.params.studentNo);
    const notesResult = await pool.query(
      `SELECT id, ogrenci_no, not_turu, icerik,
              yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
              guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
              olusturulma_tarihi, guncellenme_tarihi
       FROM ogrenci_notlari
       WHERE ogrenci_no = $1
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [req.params.studentNo]
    );
    return res.status(200).json({ success: true, data: notesResult.rows });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/v1/advisors/me/students/:studentNo/notes', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const advisor = await getAdvisorForStudentNote(req, req.params.studentNo);
    const advisorIdentifier = advisor.sicil_no || advisor.eposta || req.user.eposta || req.user.referans_id;
    const noteResult = await pool.query(
      `INSERT INTO ogrenci_notlari (
         ogrenci_no, not_turu, icerik,
         yazan_danisman_sicil_no, yazan_danisman_ad_soyad
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, ogrenci_no, not_turu, icerik,
                 yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
                 guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
                 olusturulma_tarihi, guncellenme_tarihi`,
      [
        req.params.studentNo,
        noteType,
        content,
        advisorIdentifier,
        advisor.ad_soyad
      ]
    );
    return res.status(201).json({ success: true, data: noteResult.rows[0] });
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/v1/advisors/me/students/:studentNo/notes/:noteId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const noteId = parseNoteId(req.params.noteId);
    const advisor = await getAdvisorForStudentNote(req, req.params.studentNo);
    const advisorIdentifier = advisor.sicil_no || advisor.eposta || req.user.eposta || req.user.referans_id;
    const noteResult = await pool.query(
      `UPDATE ogrenci_notlari
       SET not_turu = $1,
           icerik = $2,
           guncelleyen_danisman_sicil_no = $3,
           guncelleyen_danisman_ad_soyad = $4,
           guncellenme_tarihi = CURRENT_TIMESTAMP
       WHERE id = $5 AND ogrenci_no = $6
       RETURNING id, ogrenci_no, not_turu, icerik,
                 yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
                 guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
                 olusturulma_tarihi, guncellenme_tarihi`,
      [
        noteType,
        content,
        advisorIdentifier,
        advisor.ad_soyad,
        noteId,
        req.params.studentNo
      ]
    );
    if (noteResult.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Danışman notu bulunamadı.' });
    }
    return res.status(200).json({ success: true, data: noteResult.rows[0] });
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/v1/advisors/me/students/:studentNo/notes/:noteId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const noteId = parseNoteId(req.params.noteId);
    await getAdvisorForStudentNote(req, req.params.studentNo);
    const deleteResult = await pool.query(
      'DELETE FROM ogrenci_notlari WHERE id = $1 AND ogrenci_no = $2 RETURNING id',
      [noteId, req.params.studentNo]
    );
    if (deleteResult.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Danışman notu bulunamadı.' });
    }
    return res.status(200).json({ success: true, message: 'Danışman notu silindi.' });
  } catch (error) {
    return next(error);
  }
});

// ==============================================================================
// 3B. BURS KRİTERLERİ & BÖLÜM BAŞKANI ROTLARI
// ==============================================================================
app.get('/api/v1/scholarship-criteria', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user) && !isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Akademik Danışmanlar ve Bölüm Başkanları erişebilir.'
    });
  }
  try {
    const result = await pool.query(
      'SELECT kriterler, guncelleyen_ad_soyad, guncellenme_tarihi FROM burs_kriterleri WHERE id = 1'
    );
    const row = result.rows[0];
    return res.status(200).json({
      success: true,
      data: row ? row.kriterler : null,
      meta: row
        ? { guncelleyen_ad_soyad: row.guncelleyen_ad_soyad, guncellenme_tarihi: row.guncellenme_tarihi }
        : null
    });
  } catch (error) {
    return next(error);
  }
});

async function handleUpdateScholarshipCriteria(req, res, next) {
  if (!isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Burs değerlendirme kriterlerini yalnızca Bölüm Başkanı güncelleyebilir.'
    });
  }
  const kriterler = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : null;
  if (!kriterler) {
    return res.status(400).json({
      success: false,
      error: 'Geçerli bir burs kriterleri nesnesi gönderilmelidir.'
    });
  }
  try {
    const result = await pool.query(
      `INSERT INTO burs_kriterleri (id, kriterler, guncelleyen_ad_soyad, guncellenme_tarihi)
       VALUES (1, $1::jsonb, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         kriterler = EXCLUDED.kriterler,
         guncelleyen_ad_soyad = EXCLUDED.guncelleyen_ad_soyad,
         guncellenme_tarihi = CURRENT_TIMESTAMP
       RETURNING kriterler, guncelleyen_ad_soyad, guncellenme_tarihi`,
      [JSON.stringify(kriterler), req.user.ad_soyad || req.user.username]
    );
    return res.status(200).json({
      success: true,
      message: 'Burs değerlendirme kriterleri güncellendi.',
      data: result.rows[0].kriterler,
      meta: {
        guncelleyen_ad_soyad: result.rows[0].guncelleyen_ad_soyad,
        guncellenme_tarihi: result.rows[0].guncellenme_tarihi
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function handleGetDepartmentAdvisors(req, res, next) {
  if (!isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Bölüm Başkanı erişebilir.'
    });
  }
  try {
    const advisors = req.user.baskan_birimkod
      ? await universityApi.getDepartmentAdvisorsWithStudents(req.user.baskan_birimkod)
      : await universityApi.getAllAdvisorsWithStudents();
    const allStudentNos = advisors.flatMap((adv) => (adv.ogrenciler || []).map((s) => s.ogrenci_no));
    let formsByNo = new Map();
    if (allStudentNos.length > 0) {
      const formsResult = await pool.query(
        'SELECT ogrenci_no, form_data FROM ogrenci_formlari WHERE ogrenci_no = ANY($1::varchar[])',
        [allStudentNos]
      );
      formsByNo = new Map(formsResult.rows.map((row) => [row.ogrenci_no, row.form_data || {}]));
    }
    const mergedAdvisors = advisors.map((adv) => ({
      ...adv,
      ogrenciler: (adv.ogrenciler || []).map((student) => ({
        ...student,
        ...editableFormData(formsByNo.get(student.ogrenci_no) || {})
      }))
    }));
    return res.status(200).json({ success: true, data: mergedAdvisors });
  } catch (error) {
    return next(error);
  }
}

app.put('/api/v1/department-head/scholarship-criteria', authenticateToken, handleUpdateScholarshipCriteria);
app.get('/api/v1/department-head/advisors', authenticateToken, handleGetDepartmentAdvisors);

// ==============================================================================
// 3C. DANIŞMAN GÖRÜŞME SAATLERİ ROTLARI
// ==============================================================================
const OFFICE_HOUR_DAYS = ['PAZARTESI', 'SALI', 'CARSAMBA', 'PERSEMBE', 'CUMA'];
const OFFICE_HOUR_DAY_ORDER = new Map(OFFICE_HOUR_DAYS.map((day, idx) => [day, idx]));
const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseOfficeHoursInput(rawItems) {
  if (!Array.isArray(rawItems)) {
    const error = new Error('Görüşme saatleri bir liste olarak gönderilmelidir.');
    error.statusCode = 400;
    throw error;
  }
  if (rawItems.length > 30) {
    const error = new Error('En fazla 30 görüşme saati kaydı eklenebilir.');
    error.statusCode = 400;
    throw error;
  }

  const parsed = rawItems.map((item, idx) => {
    const gun = typeof item?.gun === 'string' ? item.gun.trim().toUpperCase() : '';
    const baslangic = typeof item?.baslangic_saati === 'string' ? item.baslangic_saati.trim() : '';
    const bitis = typeof item?.bitis_saati === 'string' ? item.bitis_saati.trim() : '';
    const yer = typeof item?.yer === 'string' ? item.yer.trim().slice(0, 150) : '';
    const aciklama = typeof item?.aciklama === 'string' ? item.aciklama.trim().slice(0, 255) : '';

    if (!OFFICE_HOUR_DAY_ORDER.has(gun)) {
      const error = new Error(`${idx + 1}. satırda geçersiz gün seçimi.`);
      error.statusCode = 400;
      throw error;
    }
    if (!TIME_HH_MM_REGEX.test(baslangic) || !TIME_HH_MM_REGEX.test(bitis)) {
      const error = new Error(`${idx + 1}. satırda başlangıç ve bitiş saatleri SS:DD formatında olmalıdır.`);
      error.statusCode = 400;
      throw error;
    }
    if (baslangic >= bitis) {
      const error = new Error(`${idx + 1}. satırda bitiş saati başlangıç saatinden sonra olmalıdır.`);
      error.statusCode = 400;
      throw error;
    }

    return {
      gun,
      baslangic_saati: baslangic,
      bitis_saati: bitis,
      yer,
      aciklama
    };
  });

  // Aynı gün içinde çakışan saat kontrolü
  const byDay = new Map();
  for (const slot of parsed) {
    const list = byDay.get(slot.gun) || [];
    for (const other of list) {
      if (slot.baslangic_saati < other.bitis_saati && other.baslangic_saati < slot.bitis_saati) {
        const error = new Error(
          `Aynı günde çakışan görüşme saatleri var (${slot.baslangic_saati}-${slot.bitis_saati} ile ${other.baslangic_saati}-${other.bitis_saati}).`
        );
        error.statusCode = 400;
        throw error;
      }
    }
    list.push(slot);
    byDay.set(slot.gun, list);
  }

  return parsed.sort((a, b) => {
    const dayDiff = OFFICE_HOUR_DAY_ORDER.get(a.gun) - OFFICE_HOUR_DAY_ORDER.get(b.gun);
    return dayDiff !== 0 ? dayDiff : a.baslangic_saati.localeCompare(b.baslangic_saati);
  });
}

function sortOfficeHoursRows(rows) {
  return [...rows].sort((a, b) => {
    const dayDiff = (OFFICE_HOUR_DAY_ORDER.get(a.gun) ?? 99) - (OFFICE_HOUR_DAY_ORDER.get(b.gun) ?? 99);
    return dayDiff !== 0 ? dayDiff : String(a.baslangic_saati).localeCompare(String(b.baslangic_saati));
  });
}

app.get('/api/v1/advisors/me/office-hours', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Görüşme saatlerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
  try {
    const result = await pool.query(
      `SELECT id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi
       FROM danisman_gorusme_saatleri
       WHERE danisman_eposta = $1`,
      [advisorEmail]
    );
    return res.status(200).json({ success: true, data: sortOfficeHoursRows(result.rows) });
  } catch (error) {
    return next(error);
  }
});

app.put('/api/v1/advisors/me/office-hours', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Görüşme saatlerini yalnızca Akademik Danışmanlar güncelleyebilir.'
    });
  }

  try {
    const slots = parseOfficeHoursInput(req.body?.saatler);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisorName = req.user.ad_soyad || advisorEmail;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'DELETE FROM danisman_gorusme_saatleri WHERE danisman_eposta = $1',
        [advisorEmail]
      );

      const inserted = [];
      for (const slot of slots) {
        const resRow = await client.query(
          `INSERT INTO danisman_gorusme_saatleri (
             danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi`,
          [
            advisorEmail,
            advisorName,
            slot.gun,
            slot.baslangic_saati,
            slot.bitis_saati,
            slot.yer,
            slot.aciklama
          ]
        );
        inserted.push(resRow.rows[0]);
      }

      await client.query('COMMIT');
      return res.status(200).json({
        success: true,
        message: 'Danışman görüşme saatleri kaydedildi.',
        data: sortOfficeHoursRows(inserted)
      });
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/department-head/office-hours', authenticateToken, async (req, res, next) => {
  if (!isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bölüm görüşme saatlerine yalnızca Bölüm Başkanı erişebilir.'
    });
  }

  try {
    const advisors = req.user.baskan_birimkod
      ? await universityApi.getDepartmentAdvisorsWithStudents(req.user.baskan_birimkod)
      : await universityApi.getAllAdvisorsWithStudents();

    const advisorEmails = advisors
      .map((adv) => String(adv.eposta || '').trim().toLocaleLowerCase('en-US'))
      .filter(Boolean);

    let rowsByEmail = new Map();
    if (advisorEmails.length > 0) {
      const hoursResult = await pool.query(
        `SELECT id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi
         FROM danisman_gorusme_saatleri
         WHERE danisman_eposta = ANY($1::varchar[])`,
        [advisorEmails]
      );
      for (const row of hoursResult.rows) {
        const key = String(row.danisman_eposta || '').toLocaleLowerCase('en-US');
        const list = rowsByEmail.get(key) || [];
        list.push(row);
        rowsByEmail.set(key, list);
      }
    }

    const data = advisors.map((adv) => {
      const key = String(adv.eposta || '').trim().toLocaleLowerCase('en-US');
      return {
        eposta: adv.eposta,
        ad_soyad: adv.ad_soyad || adv.unvan_ad_soyad,
        ogrenci_sayisi: (adv.ogrenciler || []).length,
        saatler: sortOfficeHoursRows(rowsByEmail.get(key) || [])
      };
    });

    return res.status(200).json({
      success: true,
      bolum: req.user.baskan_bolum || '',
      data
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/students/me/advisor-office-hours', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  try {
    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');
    if (!advisorEmail) {
      return res.status(200).json({
        success: true,
        danisman: student.danisman || '',
        danisman_eposta: '',
        data: []
      });
    }
    const result = await pool.query(
      `SELECT id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi
       FROM danisman_gorusme_saatleri
       WHERE danisman_eposta = $1`,
      [advisorEmail]
    );
    return res.status(200).json({
      success: true,
      danisman: student.danisman || '',
      danisman_eposta: advisorEmail,
      data: sortOfficeHoursRows(result.rows)
    });
  } catch (error) {
    return next(error);
  }
});

// ==============================================================================
// 3D. ÖĞRENCİ BELGE GÖNDERME SİSTEMİ ROTLARI
// ==============================================================================
const ALLOWED_DOCUMENT_TYPES = new Set([
  'TRANSKRIPT',
  'SAGLIK_ENGEL',
  'BURS_GELIR',
  'DILEKCE',
  'DIGER'
]);
const DOCUMENT_FILE_TYPE_GROUPS = {
  PDF: {
    label: 'PDF',
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf']
  },
  WORD: {
    label: 'Word (DOC/DOCX)',
    extensions: ['.doc', '.docx'],
    mimeTypes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  },
  EXCEL: {
    label: 'Excel (XLS/XLSX)',
    extensions: ['.xls', '.xlsx'],
    mimeTypes: [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  },
  IMAGE: {
    label: 'Görsel (JPG/PNG/WEBP)',
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp']
  },
  ZIP: {
    label: 'ZIP Arşivi',
    extensions: ['.zip'],
    mimeTypes: ['application/zip', 'application/x-zip-compressed']
  }
};
const DEFAULT_ALLOWED_FILE_TYPE_KEYS = ['PDF', 'IMAGE', 'WORD'];
const ALLOWED_DOCUMENT_MIME_TYPES = new Set(
  Object.values(DOCUMENT_FILE_TYPE_GROUPS).flatMap((group) => group.mimeTypes)
);
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB

function normalizeAllowedFileTypes(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return [...DEFAULT_ALLOWED_FILE_TYPE_KEYS];
  }
  const list = Array.isArray(rawValue) ? rawValue : [];
  const cleaned = [...new Set(
    list
      .map((item) => (typeof item === 'string' ? item.trim().toUpperCase() : ''))
      .filter((key) => Object.hasOwn(DOCUMENT_FILE_TYPE_GROUPS, key))
  )];
  return cleaned;
}

function getFileExtension(filename) {
  const cleaned = String(filename || '').trim().toLowerCase();
  const dotIdx = cleaned.lastIndexOf('.');
  return dotIdx > 0 ? cleaned.slice(dotIdx) : '';
}

function resolveAllowedMimeForUpload(dosyaAdi, mimeType, allowedFileTypeKeys) {
  const keys = normalizeAllowedFileTypes(allowedFileTypeKeys);
  const effectiveKeys = keys.length > 0 ? keys : DEFAULT_ALLOWED_FILE_TYPE_KEYS;
  const ext = getFileExtension(dosyaAdi);

  for (const key of effectiveKeys) {
    const group = DOCUMENT_FILE_TYPE_GROUPS[key];
    if (mimeType && group.mimeTypes.includes(mimeType)) {
      return { allowed: true, resolvedMime: mimeType };
    }
    if ((!mimeType || mimeType === 'application/octet-stream') && ext && group.extensions.includes(ext)) {
      return { allowed: true, resolvedMime: group.mimeTypes[0] };
    }
  }

  const labels = effectiveKeys.map((key) => DOCUMENT_FILE_TYPE_GROUPS[key].label).join(', ');
  return {
    allowed: false,
    error: `Bu duyuru için yalnızca şu dosya türleri yüklenebilir: ${labels}.`
  };
}

function parseDocumentId(value) {
  const docId = Number(value);
  if (!Number.isSafeInteger(docId) || docId < 1) {
    const error = new Error('Belge numarası geçersiz.');
    error.statusCode = 400;
    throw error;
  }
  return docId;
}

function parseAnnouncementId(value) {
  const annId = Number(value);
  if (!Number.isSafeInteger(annId) || annId < 1) {
    const error = new Error('Belge duyurusu numarası geçersiz.');
    error.statusCode = 400;
    throw error;
  }
  return annId;
}

function parseDocumentAnnouncementInput(body) {
  const baslik = typeof body?.baslik === 'string' ? body.baslik.trim() : '';
  const aciklama = typeof body?.aciklama === 'string' ? body.aciklama.trim().slice(0, 2000) : '';
  const baslangicRaw = typeof body?.baslangic_tarihi === 'string' ? body.baslangic_tarihi.trim() : '';
  const bitisRaw = typeof body?.bitis_tarihi === 'string' ? body.bitis_tarihi.trim() : '';
  const izinliDosyaTurleri = normalizeAllowedFileTypes(body?.izinli_dosya_turleri);

  if (!baslik || baslik.length > 180) {
    const error = new Error('Duyuru başlığı 1-180 karakter arasında olmalıdır.');
    error.statusCode = 400;
    throw error;
  }
  if (izinliDosyaTurleri.length === 0) {
    const error = new Error('En az bir izinli dosya türü seçilmelidir.');
    error.statusCode = 400;
    throw error;
  }
  const baslangic = new Date(baslangicRaw);
  const bitis = new Date(bitisRaw);
  if (!baslangicRaw || Number.isNaN(baslangic.getTime())) {
    const error = new Error('Geçerli bir başlangıç tarihi ve saati giriniz.');
    error.statusCode = 400;
    throw error;
  }
  if (!bitisRaw || Number.isNaN(bitis.getTime())) {
    const error = new Error('Geçerli bir bitiş tarihi ve saati giriniz.');
    error.statusCode = 400;
    throw error;
  }
  if (bitis.getTime() <= baslangic.getTime()) {
    const error = new Error('Bitiş tarihi, başlangıç tarihinden sonra olmalıdır.');
    error.statusCode = 400;
    throw error;
  }

  return {
    baslik,
    aciklama,
    izinli_dosya_turleri: izinliDosyaTurleri,
    baslangic_tarihi: baslangic.toISOString(),
    bitis_tarihi: bitis.toISOString()
  };
}

function getAnnouncementWindowState(announcement, now = new Date()) {
  const startMs = new Date(announcement.baslangic_tarihi).getTime();
  const endMs = new Date(announcement.bitis_tarihi).getTime();
  const nowMs = now.getTime();
  if (nowMs < startMs) return 'UPCOMING';
  if (nowMs > endMs) return 'EXPIRED';
  return 'ACTIVE';
}

function parseDocumentUploadPayload(body, allowedFileTypeKeys = null) {
  const belgeTuru = typeof body?.belge_turu === 'string'
    ? body.belge_turu.trim().toUpperCase()
    : 'DIGER';
  const aciklama = typeof body?.aciklama === 'string'
    ? body.aciklama.trim().slice(0, 255)
    : '';
  const dosyaAdi = typeof body?.dosya_adi === 'string'
    ? body.dosya_adi.trim().slice(0, 255)
    : '';
  const rawMimeType = typeof body?.mime_type === 'string'
    ? body.mime_type.trim().toLowerCase()
    : '';
  const rawBase64 = typeof body?.dosya_base64 === 'string'
    ? body.dosya_base64.trim()
    : '';

  if (!ALLOWED_DOCUMENT_TYPES.has(belgeTuru)) {
    const error = new Error('Geçersiz belge türü seçildi.');
    error.statusCode = 400;
    throw error;
  }
  if (!dosyaAdi) {
    const error = new Error('Dosya adı zorunludur.');
    error.statusCode = 400;
    throw error;
  }

  let mimeType = rawMimeType;
  if (allowedFileTypeKeys !== null) {
    const check = resolveAllowedMimeForUpload(dosyaAdi, rawMimeType, allowedFileTypeKeys);
    if (!check.allowed) {
      const error = new Error(check.error);
      error.statusCode = 400;
      throw error;
    }
    mimeType = check.resolvedMime;
  } else if (!ALLOWED_DOCUMENT_MIME_TYPES.has(rawMimeType)) {
    const error = new Error('Desteklenmeyen dosya türü. Yalnızca PDF, JPG, PNG, WEBP, Word, Excel veya ZIP yüklenebilir.');
    error.statusCode = 400;
    throw error;
  }

  if (!rawBase64) {
    const error = new Error('Dosya içeriği boş olamaz.');
    error.statusCode = 400;
    throw error;
  }

  const base64Payload = rawBase64.includes(',') ? rawBase64.split(',').pop() : rawBase64;
  const fileBuffer = Buffer.from(base64Payload, 'base64');
  if (!fileBuffer.length) {
    const error = new Error('Dosya içeriği okunamadı.');
    error.statusCode = 400;
    throw error;
  }
  if (fileBuffer.length > MAX_DOCUMENT_BYTES) {
    const error = new Error('Dosya boyutu en fazla 5 MB olabilir.');
    error.statusCode = 400;
    throw error;
  }

  return { belgeTuru, aciklama, dosyaAdi, mimeType, fileBuffer };
}

function sanitizeDownloadFilename(name) {
  const cleaned = String(name || 'belge')
    .replace(/[\r\n"\\]/g, '')
    .trim();
  return cleaned || 'belge';
}

// --- Danışman: Belge Duyurusu Yönetimi ---
app.get('/api/v1/advisors/me/document-announcements', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurularına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const result = await pool.query(
      `SELECT d.id, d.danisman_eposta, d.danisman_ad_soyad, d.baslik, d.aciklama,
              d.izinli_dosya_turleri,
              d.baslangic_tarihi, d.bitis_tarihi, d.olusturulma_tarihi, d.guncellenme_tarihi,
              COALESCE(COUNT(b.id) FILTER (WHERE b.silindi_mi = FALSE), 0)::int AS yukleyen_sayisi
       FROM belge_duyurulari d
       LEFT JOIN ogrenci_belgeleri b ON b.duyuru_id = d.id AND b.silindi_mi = FALSE
       WHERE d.danisman_eposta = $1 AND d.silindi_mi = FALSE
       GROUP BY d.id
       ORDER BY d.olusturulma_tarihi DESC, d.id DESC`,
      [advisorEmail]
    );
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/v1/advisors/me/document-announcements', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurusunu yalnızca Akademik Danışmanlar oluşturabilir.'
    });
  }

  try {
    const { baslik, aciklama, izinli_dosya_turleri, baslangic_tarihi, bitis_tarihi } = parseDocumentAnnouncementInput(req.body);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisorName = req.user.ad_soyad || advisorEmail;

    const result = await pool.query(
      `INSERT INTO belge_duyurulari (
         danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri, baslangic_tarihi, bitis_tarihi
       )
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
       RETURNING id, danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri,
                 baslangic_tarihi, bitis_tarihi, olusturulma_tarihi, guncellenme_tarihi`,
      [advisorEmail, advisorName, baslik, aciklama, JSON.stringify(izinli_dosya_turleri), baslangic_tarihi, bitis_tarihi]
    );

    return res.status(201).json({
      success: true,
      message: 'Belge yükleme duyurusu oluşturuldu.',
      data: { ...result.rows[0], yukleyen_sayisi: 0 }
    });
  } catch (error) {
    return next(error);
  }
});

app.put('/api/v1/advisors/me/document-announcements/:announcementId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurusunu yalnızca Akademik Danışmanlar güncelleyebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const { baslik, aciklama, izinli_dosya_turleri, baslangic_tarihi, bitis_tarihi } = parseDocumentAnnouncementInput(req.body);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const result = await pool.query(
      `UPDATE belge_duyurulari
       SET baslik = $1,
           aciklama = $2,
           izinli_dosya_turleri = $3::jsonb,
           baslangic_tarihi = $4,
           bitis_tarihi = $5,
           guncellenme_tarihi = CURRENT_TIMESTAMP
       WHERE id = $6 AND danisman_eposta = $7 AND silindi_mi = FALSE
       RETURNING id, danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri,
                 baslangic_tarihi, bitis_tarihi, olusturulma_tarihi, guncellenme_tarihi`,
      [baslik, aciklama, JSON.stringify(izinli_dosya_turleri), baslangic_tarihi, bitis_tarihi, annId, advisorEmail]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge duyurusu bulunamadı.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Belge yükleme duyurusu güncellendi.',
      data: result.rows[0]
    });
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/v1/advisors/me/document-announcements/:announcementId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurusunu yalnızca Akademik Danışmanlar silebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `UPDATE belge_duyurulari
         SET silindi_mi = TRUE,
             silinme_tarihi = CURRENT_TIMESTAMP,
             silen_eposta = $2
         WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE
         RETURNING id`,
        [annId, advisorEmail]
      );

      if (result.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, error: 'Belge duyurusu bulunamadı.' });
      }

      await client.query(
        `UPDATE ogrenci_belgeleri
         SET silindi_mi = TRUE,
             silinme_tarihi = CURRENT_TIMESTAMP,
             silen_eposta = $2
         WHERE duyuru_id = $1 AND silindi_mi = FALSE`,
        [annId, advisorEmail]
      );

      await client.query('COMMIT');
      return res.status(200).json({ success: true, message: 'Belge duyurusu silindi.' });
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/advisors/me/document-announcements/:announcementId/documents', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const annRes = await pool.query(
      `SELECT id, danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri,
              baslangic_tarihi, bitis_tarihi, olusturulma_tarihi, guncellenme_tarihi
       FROM belge_duyurulari
       WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE`,
      [annId, advisorEmail]
    );
    if (annRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge duyurusu bulunamadı.' });
    }

    const docsRes = await pool.query(
      `SELECT id, duyuru_id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
              dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi
       FROM ogrenci_belgeleri
       WHERE duyuru_id = $1 AND silindi_mi = FALSE
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [annId]
    );

    return res.status(200).json({
      success: true,
      announcement: annRes.rows[0],
      data: docsRes.rows
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/v1/advisors/me/document-announcements/:announcementId/download-zip', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Toplu belge indirme işlemine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const annRes = await pool.query(
      `SELECT id, baslik
       FROM belge_duyurulari
       WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE`,
      [annId, advisorEmail]
    );
    if (annRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge duyurusu bulunamadı.' });
    }

    const rawIds = req.body?.document_ids;
    let selectedIds = null;
    if (Array.isArray(rawIds) && rawIds.length > 0) {
      selectedIds = [...new Set(rawIds.map((val) => Number(val)).filter((n) => Number.isSafeInteger(n) && n > 0))];
      if (selectedIds.length === 0) {
        return res.status(400).json({ success: false, error: 'Geçerli bir belge seçimi yapınız.' });
      }
    }

    const docsRes = selectedIds
      ? await pool.query(
          `SELECT id, ogrenci_no, ogrenci_ad_soyad, dosya_adi, dosya_icerik, olusturulma_tarihi
           FROM ogrenci_belgeleri
           WHERE duyuru_id = $1 AND id = ANY($2::int[]) AND silindi_mi = FALSE
           ORDER BY ogrenci_no ASC, id ASC`,
          [annId, selectedIds]
        )
      : await pool.query(
          `SELECT id, ogrenci_no, ogrenci_ad_soyad, dosya_adi, dosya_icerik, olusturulma_tarihi
           FROM ogrenci_belgeleri
           WHERE duyuru_id = $1 AND silindi_mi = FALSE
           ORDER BY ogrenci_no ASC, id ASC`,
          [annId]
        );

    if (docsRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'İndirilecek belge bulunamadı.' });
    }

    const entries = docsRes.rows.map((doc) => ({
      name: `${doc.ogrenci_no}_${doc.ogrenci_ad_soyad}_${doc.dosya_adi}`,
      content: doc.dosya_icerik,
      date: doc.olusturulma_tarihi ? new Date(doc.olusturulma_tarihi) : new Date()
    }));

    const zipBuffer = buildZipBuffer(entries);
    const baseZipName = sanitizeZipEntryName(annRes.rows[0].baslik, `belge-duyurusu-${annId}`);
    const zipFilename = `${baseZipName}.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(zipFilename)}`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    return res.send(zipBuffer);
  } catch (error) {
    return next(error);
  }
});

// --- Öğrenci: Belge Duyurularını Görüntüleme ve Duyuruya Belge Yükleme ---
app.get('/api/v1/students/me/document-announcements', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  try {
    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');
    if (!advisorEmail) {
      return res.status(200).json({ success: true, data: [] });
    }

    const result = await pool.query(
      `SELECT d.id, d.danisman_eposta, d.danisman_ad_soyad, d.baslik, d.aciklama,
              d.izinli_dosya_turleri,
              d.baslangic_tarihi, d.bitis_tarihi, d.olusturulma_tarihi, d.guncellenme_tarihi,
              b.id AS belge_id, b.dosya_adi AS belge_dosya_adi, b.mime_type AS belge_mime_type,
              b.dosya_boyutu AS belge_dosya_boyutu, b.aciklama AS belge_aciklama,
              b.olusturulma_tarihi AS belge_olusturulma_tarihi
       FROM belge_duyurulari d
       LEFT JOIN LATERAL (
         SELECT id, dosya_adi, mime_type, dosya_boyutu, aciklama, olusturulma_tarihi
         FROM ogrenci_belgeleri
         WHERE duyuru_id = d.id AND ogrenci_no = $2 AND silindi_mi = FALSE
         ORDER BY olusturulma_tarihi DESC, id DESC
         LIMIT 1
       ) b ON TRUE
       WHERE d.danisman_eposta = $1 AND d.silindi_mi = FALSE
       ORDER BY d.bitis_tarihi DESC, d.id DESC`,
      [advisorEmail, studentNo]
    );

    const data = result.rows.map((row) => ({
      id: row.id,
      danisman_eposta: row.danisman_eposta,
      danisman_ad_soyad: row.danisman_ad_soyad,
      baslik: row.baslik,
      aciklama: row.aciklama,
      izinli_dosya_turleri: normalizeAllowedFileTypes(row.izinli_dosya_turleri),
      baslangic_tarihi: row.baslangic_tarihi,
      bitis_tarihi: row.bitis_tarihi,
      olusturulma_tarihi: row.olusturulma_tarihi,
      guncellenme_tarihi: row.guncellenme_tarihi,
      belge: row.belge_id
        ? {
            id: row.belge_id,
            duyuru_id: row.id,
            dosya_adi: row.belge_dosya_adi,
            mime_type: row.belge_mime_type,
            dosya_boyutu: row.belge_dosya_boyutu,
            aciklama: row.belge_aciklama,
            olusturulma_tarihi: row.belge_olusturulma_tarihi
          }
        : null
    }));

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/v1/students/me/document-announcements/:announcementId/documents', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler belge yükleyebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');

    if (!advisorEmail) {
      return res.status(400).json({
        success: false,
        error: 'Kayıtlı akademik danışman bilginiz bulunamadığı için belge gönderilemedi.'
      });
    }

    const annRes = await pool.query(
      `SELECT id, danisman_eposta, izinli_dosya_turleri, baslangic_tarihi, bitis_tarihi
       FROM belge_duyurulari
       WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE`,
      [annId, advisorEmail]
    );
    if (annRes.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: 'Belge yükleme duyurusu bulunamadı.'
      });
    }

    const announcement = annRes.rows[0];
    const windowState = getAnnouncementWindowState(announcement);
    if (windowState === 'UPCOMING') {
      return res.status(400).json({
        success: false,
        error: 'Bu belge duyurusunun yükleme süresi henüz başlamadı.'
      });
    }
    if (windowState === 'EXPIRED') {
      return res.status(400).json({
        success: false,
        error: 'Bu belge duyurusunun yükleme süresi doldu.'
      });
    }

    const { belgeTuru, aciklama, dosyaAdi, mimeType, fileBuffer } = parseDocumentUploadPayload(
      req.body,
      announcement.izinli_dosya_turleri
    );

    const deleter = req.user.eposta || req.user.username || studentNo;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE ogrenci_belgeleri
         SET silindi_mi = TRUE,
             silinme_tarihi = CURRENT_TIMESTAMP,
             silen_eposta = $3
         WHERE duyuru_id = $1 AND ogrenci_no = $2 AND silindi_mi = FALSE`,
        [annId, studentNo, deleter]
      );

      const insertRes = await client.query(
        `INSERT INTO ogrenci_belgeleri (
           duyuru_id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
           dosya_adi, mime_type, dosya_boyutu, dosya_icerik
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, duyuru_id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
                   dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi`,
        [
          annId,
          studentNo,
          student.ad_soyad || req.user.ad_soyad || studentNo,
          advisorEmail,
          belgeTuru,
          aciklama,
          dosyaAdi,
          mimeType,
          fileBuffer.length,
          fileBuffer
        ]
      );

      await client.query('COMMIT');
      return res.status(201).json({
        success: true,
        message: 'Belgeniz duyuruya başarıyla yüklendi.',
        data: insertRes.rows[0]
      });
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/students/me/documents', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  try {
    const result = await pool.query(
      `SELECT id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
              dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi
       FROM ogrenci_belgeleri
       WHERE ogrenci_no = $1 AND silindi_mi = FALSE
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [studentNo]
    );
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    return next(error);
  }
});

app.post('/api/v1/students/me/documents', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler danışmanına belge yükleyebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  const belgeTuru = typeof req.body?.belge_turu === 'string'
    ? req.body.belge_turu.trim().toUpperCase()
    : 'DIGER';
  const aciklama = typeof req.body?.aciklama === 'string'
    ? req.body.aciklama.trim().slice(0, 255)
    : '';
  const dosyaAdi = typeof req.body?.dosya_adi === 'string'
    ? req.body.dosya_adi.trim().slice(0, 255)
    : '';
  const mimeType = typeof req.body?.mime_type === 'string'
    ? req.body.mime_type.trim().toLowerCase()
    : '';
  const rawBase64 = typeof req.body?.dosya_base64 === 'string'
    ? req.body.dosya_base64.trim()
    : '';

  if (!ALLOWED_DOCUMENT_TYPES.has(belgeTuru)) {
    return res.status(400).json({ success: false, error: 'Geçersiz belge türü seçildi.' });
  }
  if (!dosyaAdi) {
    return res.status(400).json({ success: false, error: 'Dosya adı zorunludur.' });
  }
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(mimeType)) {
    return res.status(400).json({
      success: false,
      error: 'Desteklenmeyen dosya türü. Yalnızca PDF, JPG, PNG, WEBP veya Word (DOC/DOCX) yüklenebilir.'
    });
  }
  if (!rawBase64) {
    return res.status(400).json({ success: false, error: 'Dosya içeriği boş olamaz.' });
  }

  const base64Payload = rawBase64.includes(',') ? rawBase64.split(',').pop() : rawBase64;
  const fileBuffer = Buffer.from(base64Payload, 'base64');
  if (!fileBuffer.length) {
    return res.status(400).json({ success: false, error: 'Dosya içeriği okunamadı.' });
  }
  if (fileBuffer.length > MAX_DOCUMENT_BYTES) {
    return res.status(400).json({
      success: false,
      error: 'Dosya boyutu en fazla 5 MB olabilir.'
    });
  }

  try {
    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');
    if (!advisorEmail) {
      return res.status(400).json({
        success: false,
        error: 'Kayıtlı akademik danışman bilginiz bulunamadığı için belge gönderilemedi.'
      });
    }

    const insertRes = await pool.query(
      `INSERT INTO ogrenci_belgeleri (
         ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
         dosya_adi, mime_type, dosya_boyutu, dosya_icerik
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
                 dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi`,
      [
        studentNo,
        student.ad_soyad || req.user.ad_soyad || studentNo,
        advisorEmail,
        belgeTuru,
        aciklama,
        dosyaAdi,
        mimeType,
        fileBuffer.length,
        fileBuffer
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Belge danışmanınıza başarıyla gönderildi.',
      data: insertRes.rows[0]
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/students/me/documents/:docId/download', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const result = await pool.query(
      `SELECT dosya_adi, mime_type, dosya_icerik
       FROM ogrenci_belgeleri
       WHERE id = $1 AND ogrenci_no = $2 AND silindi_mi = FALSE`,
      [docId, studentNo]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı.' });
    }
    const doc = result.rows[0];
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    const safeName = sanitizeDownloadFilename(doc.dosya_adi);
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(safeName)}`);
    return res.send(doc.dosya_icerik);
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/v1/students/me/documents/:docId', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const deleter = req.user.eposta || req.user.username || studentNo;

    const existingRes = await pool.query(
      `SELECT b.id, b.duyuru_id, d.baslangic_tarihi, d.bitis_tarihi, d.silindi_mi AS duyuru_silindi_mi
       FROM ogrenci_belgeleri b
       LEFT JOIN belge_duyurulari d ON d.id = b.duyuru_id
       WHERE b.id = $1 AND b.ogrenci_no = $2 AND b.silindi_mi = FALSE`,
      [docId, studentNo]
    );
    if (existingRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı.' });
    }
    const existing = existingRes.rows[0];
    if (existing.duyuru_id) {
      if (existing.duyuru_silindi_mi) {
        return res.status(400).json({
          success: false,
          error: 'Bu belge duyurusu kaldırıldığı için işlem yapılamaz.'
        });
      }
      const windowState = getAnnouncementWindowState(existing);
      if (windowState !== 'ACTIVE') {
        return res.status(400).json({
          success: false,
          error: 'Bu belge duyurusunun yükleme tarihleri dışında belge silinemez.'
        });
      }
    }

    await pool.query(
      `UPDATE ogrenci_belgeleri
       SET silindi_mi = TRUE,
           silinme_tarihi = CURRENT_TIMESTAMP,
           silen_eposta = $3
       WHERE id = $1 AND ogrenci_no = $2 AND silindi_mi = FALSE
       RETURNING id`,
      [docId, studentNo, deleter]
    );
    return res.status(200).json({ success: true, message: 'Belge silindi.' });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/advisors/me/documents', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const advisorKey = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);

    const result = await pool.query(
      `SELECT id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
              dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi
       FROM ogrenci_belgeleri
       WHERE (danisman_eposta = $1 OR ogrenci_no = ANY($2::varchar[]))
         AND silindi_mi = FALSE
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [advisorKey, studentNos]
    );
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/advisors/me/documents/:docId/download', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const advisorKey = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);

    const result = await pool.query(
      `SELECT dosya_adi, mime_type, dosya_icerik
       FROM ogrenci_belgeleri
       WHERE id = $1
         AND (danisman_eposta = $2 OR ogrenci_no = ANY($3::varchar[]))
         AND silindi_mi = FALSE`,
      [docId, advisorKey, studentNos]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı veya erişim yetkiniz yok.' });
    }
    const doc = result.rows[0];
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    const safeName = sanitizeDownloadFilename(doc.dosya_adi);
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(safeName)}`);
    return res.send(doc.dosya_icerik);
  } catch (error) {
    return next(error);
  }
});

app.delete('/api/v1/advisors/me/documents/:docId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerini yalnızca Akademik Danışmanlar silebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const advisorKey = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);

    const result = await pool.query(
      `UPDATE ogrenci_belgeleri
       SET silindi_mi = TRUE,
           silinme_tarihi = CURRENT_TIMESTAMP,
           silen_eposta = $2
       WHERE id = $1
         AND (danisman_eposta = $2 OR ogrenci_no = ANY($3::varchar[]))
         AND silindi_mi = FALSE
       RETURNING id`,
      [docId, advisorKey, studentNos]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı veya erişim yetkiniz yok.' });
    }
    return res.status(200).json({ success: true, message: 'Belge silindi.' });
  } catch (error) {
    return next(error);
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

  const studentNo = req.user.ogrenci_no || req.user.referans_id;

  try {
    const student = await getStudentWithForm(studentNo);
    return res.status(200).json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/v1/students/me/form
 * Öğrencinin bilgi formunu güncellemesi.
 * Üniversite API'sinden gelen akademik kayıtlar güncellenemez; yalnızca izinli
 * öğrenci formu alanları uygulama veritabanına kaydedilir.
 */
app.put('/api/v1/students/me/form', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler kendi bilgi formunu güncelleyebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  const studentId = Number(studentNo);
  const formInput = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {};
  const formData = {};
  for (const field of studentFormFields) {
    if (!Object.hasOwn(formInput, field) || formInput[field] === null) continue;

    const value = formInput[field];
    if (field === 'burslar') {
      if (!Array.isArray(value)) {
        return res.status(400).json({
          success: false,
          error: 'Form alanı geçersiz: burslar.'
        });
      }
      const cleanedScholarships = value
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          kurum: typeof item.kurum === 'string' ? item.kurum.trim().slice(0, 120) : '',
          miktar: Number.isFinite(Number(item.miktar)) && Number(item.miktar) >= 0
            ? Number(item.miktar)
            : 0
        }))
        .filter((item) => item.kurum !== '' || item.miktar > 0);
      formData.burslar = cleanedScholarships;
    } else if (numericStudentFormFields.has(field) || integerStudentFormFields.has(field)) {
      if (value === '') continue;
      if (typeof value !== 'number' && typeof value !== 'string') {
        return res.status(400).json({
          success: false,
          error: `Form alanı geçersiz: ${field}.`
        });
      }
      const numberValue = Number(value);
      if (!Number.isFinite(numberValue) ||
          numberValue < 0 ||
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
    } else if (validStudentFormChoices.has(field) &&
        !validStudentFormChoices.get(field).has(value)) {
      return res.status(400).json({
        success: false,
        error: `Form alanı geçersiz: ${field}.`
      });
    } else if (dateStudentFormFields.has(field) && value !== '' && !isValidDateOnly(value)) {
      return res.status(400).json({
        success: false,
        error: `Form alanı geçersiz: ${field}.`
      });
    } else {
      formData[field] = value;
    }
  }

  try {
    const student = await universityApi.getStudentByNumber(studentNo);
    const updateRes = await pool.query(
      `INSERT INTO ogrenci_formlari (ogrenci_id, ogrenci_no, form_data)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (ogrenci_id) DO UPDATE SET
         form_data = ogrenci_formlari.form_data || EXCLUDED.form_data,
         guncellenme_tarihi = CURRENT_TIMESTAMP
       RETURNING form_data`,
      [studentId, studentNo, JSON.stringify(formData)]
    );

    return res.status(200).json({
      success: true,
      message: 'Öğrenci Bilgi Formu başarıyla kaydedildi.',
      data: { ...student, ...editableFormData(updateRes.rows[0].form_data) }
    });
  } catch (error) {
    next(error);
  }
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

module.exports = { app, pool, universityApi, ensureDatabaseTables };
