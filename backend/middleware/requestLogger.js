const crypto = require('crypto');
const { logger, runWithLogContext } = require('../services/logger');

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;
const SENSITIVE_QUERY_KEYS = new Set(['token', 'password', 'sifre', 'jwt', 'secret']);

function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  let rawIp = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    rawIp = forwarded.split(',')[0].trim();
  } else {
    rawIp = req.ip || req.socket?.remoteAddress || '';
  }
  return String(rawIp).replace(/^::ffff:/, '').slice(0, 64);
}

function sanitizePath(originalUrl) {
  const raw = String(originalUrl || '/');
  const queryIdx = raw.indexOf('?');
  if (queryIdx === -1) return raw;

  const basePath = raw.slice(0, queryIdx);
  const rawQuery = raw.slice(queryIdx + 1);
  try {
    const params = new URLSearchParams(rawQuery);
    let mutated = false;
    for (const key of params.keys()) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        params.set(key, '[REDACTED]');
        mutated = true;
      }
    }
    if (!mutated) return raw;
    const sanitizedQuery = params.toString();
    return sanitizedQuery ? `${basePath}?${sanitizedQuery}` : basePath;
  } catch (_) {
    return basePath;
  }
}

function resolveRequestId(req) {
  const incoming = req.headers?.['x-request-id'];
  if (typeof incoming === 'string') {
    const trimmed = incoming.trim();
    if (REQUEST_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return crypto.randomUUID();
}

function createRequestLogger(customLogger = logger) {
  const httpLogger = customLogger.child({ module: 'http' });

  return function requestLoggerMiddleware(req, res, next) {
    const requestId = resolveRequestId(req);
    const ip = getClientIp(req);
    const sanitizedPath = sanitizePath(req.originalUrl || req.url);
    const userAgent = String(req.headers?.['user-agent'] || '').slice(0, 200);
    const startNs = process.hrtime.bigint();

    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      const statusCode = res.statusCode;
      const contentLengthHeader = res.getHeader('content-length');
      const contentLength = contentLengthHeader !== undefined ? Number(contentLengthHeader) : undefined;

      const actor = req.user
        ? {
            id: req.user.eposta || req.user.ogrenci_no || req.user.sicil_no || req.user.username || '',
            rol: req.user.rol || ''
          }
        : undefined;

      const meta = {
        method: req.method,
        path: sanitizedPath,
        statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        ip,
        ...(userAgent ? { userAgent } : {}),
        ...(Number.isFinite(contentLength) ? { contentLength } : {}),
        ...(actor ? { actor } : {})
      };

      const message = `${req.method} ${sanitizedPath} -> ${statusCode} (${meta.durationMs}ms)`;
      if (statusCode >= 500) {
        httpLogger.error(message, meta);
      } else if (statusCode >= 400) {
        httpLogger.warn(message, meta);
      } else if (req.path === '/health' || req.path === '/') {
        httpLogger.debug(message, meta);
      } else {
        httpLogger.info(message, meta);
      }
    });

    runWithLogContext(
      {
        requestId,
        ip,
        method: req.method,
        path: sanitizedPath
      },
      () => next()
    );
  };
}

const requestLogger = createRequestLogger();

module.exports = {
  createRequestLogger,
  requestLogger,
  getClientIp,
  sanitizePath,
  resolveRequestId
};
