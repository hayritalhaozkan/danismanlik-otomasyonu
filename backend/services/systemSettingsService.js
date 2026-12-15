const { config, parseHttpUrl } = require('../config');
const { pool } = require('../db/pool');
const { universityApi } = require('./universityClient');

const CONNECTION_TEST_TIMEOUT_MS = 5000;

function normalizeDataApiUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    const error = new Error('Veri API adresi boş olamaz.');
    error.statusCode = 400;
    throw error;
  }
  try {
    return parseHttpUrl('Veri API URL', trimmed);
  } catch (err) {
    const error = new Error(err.message);
    error.statusCode = 400;
    throw error;
  }
}

async function testDataApiConnection(rawUrl) {
  const normalizedUrl = normalizeDataApiUrl(rawUrl);
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONNECTION_TEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${normalizedUrl}/ayarlar`, {
      method: 'GET',
      signal: controller.signal
    });
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    const error = new Error(
      isTimeout
        ? 'API bağlantısı zaman aşımına uğradı (5 saniye içinde yanıt alınamadı).'
        : 'API adresine ulaşılamadı. Lütfen adresi ve erişilebilirliğini kontrol ediniz.'
    );
    error.statusCode = 400;
    throw error;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const error = new Error(`API bağlantı testi başarısız oldu (HTTP ${response.status}).`);
    error.statusCode = 400;
    throw error;
  }

  let payload;
  try {
    payload = await response.json();
  } catch (err) {
    const error = new Error('API geçerli bir JSON yanıtı döndürmedi.');
    error.statusCode = 400;
    throw error;
  }

  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.bolumler)) {
    const error = new Error('API yanıtı beklenen şemaya uymuyor (/ayarlar uç noktası "bolumler" listesi içermelidir).');
    error.statusCode = 400;
    throw error;
  }

  return {
    ok: true,
    url: normalizedUrl,
    statusCode: response.status,
    latencyMs: Date.now() - startedAt,
    departmentCount: payload.bolumler.length
  };
}

async function loadSavedDataApiUrl() {
  const result = await pool.query(
    'SELECT university_data_api_url FROM sistem_ayarlari WHERE id = 1'
  );
  const savedUrl = result.rows[0]?.university_data_api_url;
  if (typeof savedUrl === 'string' && savedUrl.trim()) {
    universityApi.setDataBaseUrl(savedUrl);
    console.log(`[Sistem Ayarları]: Kayıtlı Veri API URL yüklendi: ${universityApi.getDataBaseUrl()}`);
    return universityApi.getDataBaseUrl();
  }
  return universityApi.getDataBaseUrl();
}

async function getSystemApiSettings() {
  const result = await pool.query(
    'SELECT university_data_api_url, guncelleyen_ad_soyad, guncellenme_tarihi FROM sistem_ayarlari WHERE id = 1'
  );
  const row = result.rows[0] || null;
  const savedUrl = row?.university_data_api_url ? row.university_data_api_url.trim() : '';

  return {
    data_api_url: savedUrl || universityApi.getDataBaseUrl(),
    default_data_api_url: config.universityApiBaseUrl,
    auth_api_url: universityApi.getAuthBaseUrl(),
    is_custom: Boolean(savedUrl && savedUrl !== config.universityApiBaseUrl),
    guncelleyen_ad_soyad: row?.guncelleyen_ad_soyad || null,
    guncellenme_tarihi: row?.guncellenme_tarihi || null
  };
}

async function updateDataApiUrl(rawUrl, actorUser) {
  const testResult = await testDataApiConnection(rawUrl);
  const actorName = String(actorUser?.ad_soyad || actorUser?.username || 'Bölüm Başkanı').trim();

  await pool.query(
    `INSERT INTO sistem_ayarlari (id, university_data_api_url, guncelleyen_ad_soyad, guncellenme_tarihi)
     VALUES (1, $1, $2, CURRENT_TIMESTAMP)
     ON CONFLICT (id) DO UPDATE SET
       university_data_api_url = EXCLUDED.university_data_api_url,
       guncelleyen_ad_soyad = EXCLUDED.guncelleyen_ad_soyad,
       guncellenme_tarihi = CURRENT_TIMESTAMP`,
    [testResult.url, actorName]
  );

  universityApi.setDataBaseUrl(testResult.url);
  const settings = await getSystemApiSettings();
  return { settings, testResult };
}

async function resetDataApiUrl(actorUser) {
  const actorName = String(actorUser?.ad_soyad || actorUser?.username || 'Bölüm Başkanı').trim();

  await pool.query(
    `INSERT INTO sistem_ayarlari (id, university_data_api_url, guncelleyen_ad_soyad, guncellenme_tarihi)
     VALUES (1, NULL, $1, CURRENT_TIMESTAMP)
     ON CONFLICT (id) DO UPDATE SET
       university_data_api_url = NULL,
       guncelleyen_ad_soyad = EXCLUDED.guncelleyen_ad_soyad,
       guncellenme_tarihi = CURRENT_TIMESTAMP`,
    [actorName]
  );

  universityApi.setDataBaseUrl(config.universityApiBaseUrl);
  return getSystemApiSettings();
}

module.exports = {
  normalizeDataApiUrl,
  testDataApiConnection,
  loadSavedDataApiUrl,
  getSystemApiSettings,
  updateDataApiUrl,
  resetDataApiUrl
};
