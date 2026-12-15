const path = require('path');
const dotenv = require('dotenv');

// Yapılandırma tek noktadan, ortam değişkenlerinden okunur. Kod içinde
// adres / parola / anahtar için gömülü varsayılan DEĞER bulunmaz.
// Sıra: süreç ortamı > backend/.env > (test dışında) proje kökündeki .env
dotenv.config();
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
}

class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

const MIN_PRODUCTION_SECRET_LENGTH = 32;

function readString(env, name) {
  const value = (env[name] || '').trim();
  if (!value) {
    throw new Error(`${name} tanımlı değil.`);
  }
  return value;
}

function parseHttpUrl(name, rawValue) {
  let parsed;
  try {
    parsed = new URL(rawValue);
  } catch (error) {
    throw new Error(`${name} geçerli bir URL değil: "${rawValue}".`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${name} http:// veya https:// ile başlamalıdır.`);
  }
  return rawValue.replace(/\/+$/, '');
}

function readUrl(env, name) {
  return parseHttpUrl(name, readString(env, name));
}

function readPort(env, name, fallback) {
  const raw = (env[name] || '').trim();
  if (!raw) return fallback;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} 1-65535 arasında bir port numarası olmalıdır.`);
  }
  return port;
}

function loadConfig(env = process.env) {
  const errors = [];
  const collect = (reader) => {
    try {
      return reader();
    } catch (error) {
      errors.push(error.message);
      return undefined;
    }
  };

  const nodeEnv = (env.NODE_ENV || 'development').trim();
  const isProduction = nodeEnv === 'production';

  const universityApiBaseUrl = collect(() => readUrl(env, 'UNIVERSITY_API_BASE_URL'));
  const authApiOverride = (env.UNIVERSITY_AUTH_API_URL || '').trim();
  const universityAuthApiBaseUrl = collect(() => (
    authApiOverride
      ? parseHttpUrl('UNIVERSITY_AUTH_API_URL', authApiOverride)
      : universityApiBaseUrl
  ));
  const openApiOverride = (env.UNIVERSITY_API_OPENAPI_URL || '').trim();
  const universityApiOpenApiUrl = collect(() => (
    openApiOverride
      ? parseHttpUrl('UNIVERSITY_API_OPENAPI_URL', openApiOverride)
      : universityApiBaseUrl && `${universityApiBaseUrl}/openapi.json`
  ));

  const jwtSecret = collect(() => {
    const secret = readString(env, 'JWT_SECRET');
    if (isProduction && secret.length < MIN_PRODUCTION_SECRET_LENGTH) {
      throw new Error(
        `JWT_SECRET üretim ortamında en az ${MIN_PRODUCTION_SECRET_LENGTH} karakter olmalıdır.`
      );
    }
    return secret;
  });

  const db = {
    host: collect(() => readString(env, 'DB_HOST')),
    port: collect(() => readPort(env, 'DB_PORT', 5432)),
    user: collect(() => readString(env, 'DB_USER')),
    password: collect(() => readString(env, 'DB_PASSWORD')),
    database: collect(() => readString(env, 'DB_NAME'))
  };

  const port = collect(() => readPort(env, 'PORT', 3000));

  if (errors.length > 0) {
    throw new ConfigError(
      `Ortam yapılandırması eksik veya hatalı:\n - ${errors.join('\n - ')}\n` +
      'Örnek değerler için proje kökündeki .env.example dosyasına bakın.'
    );
  }

  return Object.freeze({
    nodeEnv,
    isProduction,
    port,
    jwtSecret,
    db: Object.freeze(db),
    universityApiBaseUrl,
    universityAuthApiBaseUrl,
    universityApiOpenApiUrl
  });
}

module.exports = { loadConfig, ConfigError, parseHttpUrl, config: loadConfig() };
