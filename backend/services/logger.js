const fs = require('fs');
const path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const { config } = require('../config');

const LOG_LEVELS = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100
});

const REDACTED_KEYS = new Set([
  'password',
  'sifre',
  'pass',
  'token',
  'authorization',
  'jwt',
  'secret',
  'cookie',
  'set-cookie',
  'db_password',
  'api_key',
  'apikey',
  'access_token',
  'refresh_token'
]);

const BINARY_KEYS = new Set([
  'foto',
  'dosya_icerik',
  'dosya_base64',
  'content_base64',
  'filebuffer'
]);

const TCKN_KEYS = new Set(['tc_kimlik_no', 'tc_kimlik', 'tckn']);
const PHONE_KEYS = new Set([
  'cep_tel',
  'aile_telefon',
  'anne_cep_tel',
  'baba_cep_tel',
  'telefon'
]);

const ANSI_COLORS = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m'
};

const LEVEL_COLOR = {
  debug: ANSI_COLORS.cyan,
  info: ANSI_COLORS.green,
  warn: ANSI_COLORS.yellow,
  error: ANSI_COLORS.red
};

const MAX_STRING_LENGTH = 2000;
const MAX_DEPTH = 6;
const LOG_FILE_PATTERN = /^(app|error)-(\d{4}-\d{2}-\d{2})(?:\.\d+)?\.log$/;

const logContextStorage = new AsyncLocalStorage();

function runWithLogContext(context, fn) {
  const store = context && typeof context === 'object' ? { ...context } : {};
  return logContextStorage.run(store, fn);
}

function getLogContext() {
  return logContextStorage.getStore() || null;
}

function setLogContextFields(fields) {
  const store = logContextStorage.getStore();
  if (!store || !fields || typeof fields !== 'object') return;
  Object.assign(store, fields);
}

function redactBearerTokens(str) {
  return str.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');
}

function maskTckn(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (/^\d{11}$/.test(digits)) {
    return `${digits.slice(0, 3)}******${digits.slice(-2)}`;
  }
  return '[REDACTED]';
}

function maskPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length >= 4) {
    return `${'*'.repeat(digits.length - 2)}${digits.slice(-2)}`;
  }
  return '[REDACTED]';
}

function sanitizeString(value) {
  if (/^data:(image|application)\//i.test(value)) {
    return '[OMITTED_DATA_URI]';
  }
  let cleaned = redactBearerTokens(value);
  if (cleaned.length > MAX_STRING_LENGTH) {
    cleaned = `${cleaned.slice(0, MAX_STRING_LENGTH)}...[truncated]`;
  }
  return cleaned;
}

function sanitizeByKey(key, value, seen, depth) {
  const lowerKey = String(key || '').toLowerCase();
  if (REDACTED_KEYS.has(lowerKey)) {
    return '[REDACTED]';
  }
  if (BINARY_KEYS.has(lowerKey)) {
    return '[OMITTED_BINARY]';
  }
  if (TCKN_KEYS.has(lowerKey)) {
    return value === '' || value === null || value === undefined ? value : maskTckn(value);
  }
  if (PHONE_KEYS.has(lowerKey)) {
    return value === '' || value === null || value === undefined ? value : maskPhone(value);
  }
  return sanitizeForLog(value, seen, depth);
}

function sanitizeForLog(value, seen = new WeakSet(), depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'string') return sanitizeString(value);
  if (typeof value === 'function' || typeof value === 'symbol') {
    return `[${typeof value}]`;
  }

  if (Buffer.isBuffer(value)) {
    return `[Buffer length=${value.length}]`;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  }

  if (depth > MAX_DEPTH) {
    return '[MAX_DEPTH]';
  }

  if (typeof value === 'object') {
    if (seen.has(value)) {
      return '[CIRCULAR]';
    }
    seen.add(value);

    if (value instanceof Error) {
      const errorObj = {
        name: value.name || 'Error',
        message: sanitizeString(String(value.message || '')),
        ...(value.statusCode !== undefined ? { statusCode: value.statusCode } : {}),
        ...(value.code !== undefined ? { code: value.code } : {}),
        ...(value.stack ? { stack: sanitizeString(String(value.stack)) } : {})
      };
      return errorObj;
    }

    if (Array.isArray(value)) {
      return value.map((item) => sanitizeForLog(item, seen, depth + 1));
    }

    const result = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      result[k] = sanitizeByKey(k, v, seen, depth + 1);
    }
    return result;
  }

  return String(value);
}

function formatDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function rotateIfNeeded(filePath, maxSizeBytes) {
  if (!maxSizeBytes || maxSizeBytes <= 0) return;
  if (!fs.existsSync(filePath)) return;
  const stat = fs.statSync(filePath);
  if (stat.size < maxSizeBytes) return;

  const dir = path.dirname(filePath);
  const ext = path.extname(filePath);
  const base = path.basename(filePath, ext);

  let index = 1;
  let rotatedPath = path.join(dir, `${base}.${index}${ext}`);
  while (fs.existsSync(rotatedPath)) {
    index += 1;
    rotatedPath = path.join(dir, `${base}.${index}${ext}`);
  }
  fs.renameSync(filePath, rotatedPath);
}

function cleanupOldLogFiles(dir, retentionDays, todayKey) {
  if (!dir || !retentionDays || retentionDays <= 0 || !fs.existsSync(dir)) return;
  const cutoffMs = new Date(`${todayKey}T00:00:00.000Z`).getTime() - retentionDays * 86400 * 1000;
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    const match = LOG_FILE_PATTERN.exec(entry);
    if (!match) continue;
    const fileDateMs = new Date(`${match[2]}T00:00:00.000Z`).getTime();
    if (Number.isFinite(fileDateMs) && fileDateMs < cutoffMs) {
      try {
        fs.unlinkSync(path.join(dir, entry));
      } catch (_) {
        // Dosya silme hatası uygulama akışını etkilemez.
      }
    }
  }
}

function formatPrettyLine(entry, useColor) {
  const levelUpper = entry.level.toUpperCase().padEnd(5);
  const color = useColor ? (LEVEL_COLOR[entry.level] || '') : '';
  const reset = useColor ? ANSI_COLORS.reset : '';
  const dim = useColor ? ANSI_COLORS.dim : '';

  const parts = [`${dim}[${entry.timestamp}]${reset}`, `${color}${levelUpper}${reset}`];
  if (entry.requestId) {
    parts.push(`[req:${String(entry.requestId).slice(0, 8)}]`);
  }
  if (entry.module) {
    parts.push(`[${entry.module}]`);
  }
  parts.push(entry.message);

  const metaEntries = {};
  for (const [key, value] of Object.entries(entry)) {
    if (['timestamp', 'level', 'service', 'module', 'requestId', 'message'].includes(key)) {
      continue;
    }
    metaEntries[key] = value;
  }
  if (Object.keys(metaEntries).length > 0) {
    parts.push(JSON.stringify(metaEntries));
  }
  return parts.join(' ');
}

function createLogger(options = {}) {
  const state = {
    level: options.level && Object.hasOwn(LOG_LEVELS, options.level) ? options.level : 'info',
    format: options.format === 'json' ? 'json' : 'pretty',
    toFile: Boolean(options.toFile),
    dir: options.dir || path.resolve(__dirname, '..', 'logs'),
    maxSizeBytes: Number(options.maxSizeBytes) > 0 ? Number(options.maxSizeBytes) : 10 * 1024 * 1024,
    retentionDays: Number(options.retentionDays) > 0 ? Number(options.retentionDays) : 30,
    service: options.service || 'selcuk-danismanlik-backend',
    stdout: options.stdout || process.stdout,
    stderr: options.stderr || process.stderr,
    lastCleanupDay: null
  };

  function writeToFile(level, jsonLine, timestamp) {
    if (!state.toFile || !state.dir) return;
    try {
      if (!fs.existsSync(state.dir)) {
        fs.mkdirSync(state.dir, { recursive: true });
      }
      const dateKey = timestamp.slice(0, 10);
      if (state.lastCleanupDay !== dateKey) {
        cleanupOldLogFiles(state.dir, state.retentionDays, dateKey);
        state.lastCleanupDay = dateKey;
      }

      const appFile = path.join(state.dir, `app-${dateKey}.log`);
      rotateIfNeeded(appFile, state.maxSizeBytes);
      fs.appendFileSync(appFile, `${jsonLine}\n`, 'utf8');

      if (level === 'warn' || level === 'error') {
        const errorFile = path.join(state.dir, `error-${dateKey}.log`);
        rotateIfNeeded(errorFile, state.maxSizeBytes);
        fs.appendFileSync(errorFile, `${jsonLine}\n`, 'utf8');
      }
    } catch (_) {
      // Dosya yazma hatası uygulama akışını kesintiye uğratmaz.
    }
  }

  function buildLoggerInstance(defaultMeta = {}) {
    function log(level, message, meta) {
      const targetWeight = LOG_LEVELS[level] ?? LOG_LEVELS.info;
      const currentWeight = LOG_LEVELS[state.level] ?? LOG_LEVELS.info;
      if (targetWeight < currentWeight || state.level === 'silent') {
        return;
      }

      const timestamp = new Date().toISOString();
      const context = getLogContext();
      const contextFields = {};
      if (context) {
        if (context.requestId) contextFields.requestId = context.requestId;
        if (context.actor) contextFields.actor = context.actor;
      }

      const cleanDefaultMeta = sanitizeForLog(defaultMeta) || {};
      const cleanMeta = meta && typeof meta === 'object' ? sanitizeForLog(meta) : (
        meta !== undefined ? { value: sanitizeForLog(meta) } : {}
      );

      const entry = {
        timestamp,
        level,
        service: state.service,
        ...contextFields,
        ...cleanDefaultMeta,
        message: sanitizeString(String(message ?? '')),
        ...cleanMeta
      };

      const jsonLine = JSON.stringify(entry);
      const stream = (level === 'warn' || level === 'error') ? state.stderr : state.stdout;
      const outputLine = state.format === 'json'
        ? jsonLine
        : formatPrettyLine(entry, Boolean(stream && stream.isTTY));

      try {
        if (stream && typeof stream.write === 'function') {
          stream.write(`${outputLine}\n`);
        }
      } catch (_) {
        // Stream yazma hatasını yut.
      }

      writeToFile(level, jsonLine, timestamp);
    }

    return {
      debug: (message, meta) => log('debug', message, meta),
      info: (message, meta) => log('info', message, meta),
      warn: (message, meta) => log('warn', message, meta),
      error: (message, meta) => log('error', message, meta),
      child: (childMeta = {}) => buildLoggerInstance({ ...defaultMeta, ...childMeta }),
      setLevel: (nextLevel) => {
        if (Object.hasOwn(LOG_LEVELS, nextLevel)) {
          state.level = nextLevel;
        }
      },
      getLevel: () => state.level
    };
  }

  return buildLoggerInstance(options.defaultMeta || {});
}

const logger = createLogger({
  level: config.logging.level,
  format: config.logging.format,
  toFile: config.logging.toFile,
  dir: config.logging.dir,
  maxSizeBytes: config.logging.maxSizeBytes,
  retentionDays: config.logging.retentionDays
});

module.exports = {
  LOG_LEVELS,
  createLogger,
  logger,
  sanitizeForLog,
  runWithLogContext,
  getLogContext,
  setLogContextFields
};
