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
const VALID_LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error', 'silent']);
const VALID_LOG_FORMATS = new Set(['json', 'pretty']);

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

function readBoolean(env, name, fallback) {
  const raw = (env[name] ?? '').toString().trim().toLowerCase();
  if (!raw) return fallback;
  if (['true', '1', 'yes', 'evet'].includes(raw)) return true;
  if (['false', '0', 'no', 'hayir'].includes(raw)) return false;
  throw new Error(`${name} geçerli bir boolean (true/false) olmalıdır.`);
}

function readPositiveIntRange(env, name, fallback, min, max) {
  const raw = (env[name] ?? '').toString().trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} ${min}-${max} arasında bir tam sayı olmalıdır.`);
  }
  return parsed;
}

function readEnum(env, name, validValues, fallback) {
  const raw = (env[name] ?? '').toString().trim().toLowerCase();
  if (!raw) return fallback;
  if (!validValues.has(raw)) {
    throw new Error(`${name} şu değerlerden biri olmalıdır: ${[...validValues].join(', ')}.`);
  }
  return raw;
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
  const isTest = nodeEnv === 'test';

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

  const logLevelDefault = isTest ? 'silent' : (isProduction ? 'info' : 'debug');
  const logFormatDefault = isProduction ? 'json' : 'pretty';
  const rawLogDir = (env.LOG_DIR || '').trim();
  const logMaxSizeMb = collect(() => readPositiveIntRange(env, 'LOG_MAX_SIZE_MB', 10, 1, 500));

  const logging = {
    level: collect(() => readEnum(env, 'LOG_LEVEL', VALID_LOG_LEVELS, logLevelDefault)),
    format: collect(() => readEnum(env, 'LOG_FORMAT', VALID_LOG_FORMATS, logFormatDefault)),
    toFile: collect(() => readBoolean(env, 'LOG_TO_FILE', !isTest)),
    dir: rawLogDir ? path.resolve(__dirname, rawLogDir) : path.resolve(__dirname, 'logs'),
    maxSizeMb: logMaxSizeMb,
    maxSizeBytes: (logMaxSizeMb || 10) * 1024 * 1024,
    retentionDays: collect(() => readPositiveIntRange(env, 'LOG_RETENTION_DAYS', 30, 1, 3650)),
    auditEnabled: collect(() => readBoolean(env, 'AUDIT_LOG_ENABLED', !isTest)),
    auditRetentionDays: collect(() => readPositiveIntRange(env, 'AUDIT_LOG_RETENTION_DAYS', 180, 1, 3650))
  };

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
    universityApiOpenApiUrl,
    logging: Object.freeze(logging)
  });
}

module.exports = { loadConfig, ConfigError, parseHttpUrl, config: loadConfig() };
