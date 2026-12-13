require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const swaggerUi = require('swagger-ui-express');
const { Pool } = require('pg');
const openapiSpec = require('./openapi.json');
const { UniversityApiClient } = require('./universityApi');
const { seedMissingStudentForms } = require('./seedDemoForms');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'selcuk_jwt_secret_key_2026';
const universityApi = new UniversityApiClient();
const studentFormFields = [
  'tc_kimlik_no', 'ogretim_turu', 'cep_tel', 'eposta', 'foto',
  'dogum_yeri', 'dogum_tarihi', 'onceki_mezun_okul', 'aile_ili',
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
  ['ogretim_turu', new Set(['', 'N.Ö.', 'İ.Ö.'])],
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
      yazan_danisman_sicil_no VARCHAR(10) NOT NULL,
      yazan_danisman_ad_soyad VARCHAR(150) NOT NULL,
      guncelleyen_danisman_sicil_no VARCHAR(10),
      guncelleyen_danisman_ad_soyad VARCHAR(150),
      olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_ogrenci_notlari_ogrenci
      ON ogrenci_notlari(ogrenci_no, olusturulma_tarihi DESC);
    ALTER TABLE ogrenci_notlari
      ALTER COLUMN yazan_danisman_sicil_no TYPE VARCHAR(10);
    ALTER TABLE ogrenci_notlari
      ALTER COLUMN guncelleyen_danisman_sicil_no TYPE VARCHAR(10);

    CREATE TABLE IF NOT EXISTS burs_kriterleri (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      kriterler JSONB NOT NULL DEFAULT '{}'::jsonb,
      guncelleyen_ad_soyad VARCHAR(150),
      guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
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

ensureDatabaseTables()
  .then(() => {
    if (require.main === module && process.env.DISABLE_DEMO_SEED !== 'true') {
      return seedMissingStudentForms(pool, universityApi).catch((seedErr) => {
        console.error('[DB Seed Hatası]:', seedErr.message);
      });
    }
    return undefined;
  })
  .catch((error) => {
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

app.use(express.json({ limit: '2mb' }));

app.get('/api-docs/openapi.json', (req, res) => {
  res.json(openapiSpec);
});
const universityApiOpenApiUrl = process.env.UNIVERSITY_API_OPENAPI_URL
  || 'https://tf.selcuk.edu.tr/testapi/openapi.json';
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
  const advisorKey = req.user.sicil_no || req.user.referans_id;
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
      is_admin: Boolean(user.is_admin || user.rol === 'ADMIN'),
      is_advisor: Boolean(user.is_advisor || user.rol === 'DANISMAN'),
      ogrenci_no: user.ogrenci_no,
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

app.get('/api/v1/advisors/me/notes', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'DANISMAN') {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const advisorKey = req.user.sicil_no || req.user.referans_id;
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
  if (req.user.rol !== 'DANISMAN') {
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

    const advisorKey = req.user.sicil_no || req.user.referans_id;
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const ownedNos = new Set((advisor.ogrenciler || []).map((s) => s.ogrenci_no));
    const unauthorized = requestedNos.filter((no) => !ownedNos.has(no));
    if (unauthorized.length > 0) {
      return res.status(403).json({
        success: false,
        error: 'Seçilen öğrencilerden bazıları danışmanınıza bağlı değil.'
      });
    }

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
      [requestedNos, noteType, content, advisor.sicil_no, advisor.ad_soyad]
    );
    return res.status(201).json({ success: true, data: insertResult.rows });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/v1/advisors/me/students/:studentNo/notes', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'DANISMAN') {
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
  if (req.user.rol !== 'DANISMAN') {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const advisor = await getAdvisorForStudentNote(req, req.params.studentNo);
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
        advisor.sicil_no,
        advisor.ad_soyad
      ]
    );
    return res.status(201).json({ success: true, data: noteResult.rows[0] });
  } catch (error) {
    return next(error);
  }
});

app.patch('/api/v1/advisors/me/students/:studentNo/notes/:noteId', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'DANISMAN') {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const noteId = parseNoteId(req.params.noteId);
    const advisor = await getAdvisorForStudentNote(req, req.params.studentNo);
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
        advisor.sicil_no,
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
  if (req.user.rol !== 'DANISMAN') {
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
// 3B. BURS KRİTERLERİ & ADMİN ROTLARI
// ==============================================================================
function isAdminUser(user) {
  return Boolean(user && (user.is_admin || user.rol === 'ADMIN'));
}

app.get('/api/v1/scholarship-criteria', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'DANISMAN' && !isAdminUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca danışmanlar ve yöneticiler erişebilir.'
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

app.put('/api/v1/admin/scholarship-criteria', authenticateToken, async (req, res, next) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Burs değerlendirme kriterlerini yalnızca yöneticiler (Admin) güncelleyebilir.'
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
});

app.get('/api/v1/admin/advisors', authenticateToken, async (req, res, next) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca yöneticiler (Admin) erişebilir.'
    });
  }
  try {
    const advisors = await universityApi.getAllAdvisorsWithStudents();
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

module.exports = { app, pool, universityApi };
