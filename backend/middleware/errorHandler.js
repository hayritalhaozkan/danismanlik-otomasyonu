const { logger } = require('../services/logger');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('../services/auditService');

const httpLogger = logger.child({ module: 'http' });

function notFoundHandler(req, res) {
  httpLogger.warn('İstenen endpoint bulunamadı', {
    method: req.method,
    path: req.originalUrl
  });
  res.status(404).json({
    success: false,
    error: `İstenen endpoint bulunamadı: ${req.method} ${req.originalUrl}`
  });
}

function errorHandler(err, req, res, next) {
  const statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;
  if (statusCode >= 500) {
    httpLogger.error('Sunucu hatası oluştu', {
      statusCode,
      method: req.method,
      path: req.originalUrl,
      error: err
    });
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.ERROR,
        kategori: AUDIT_CATEGORIES.SYSTEM,
        eylem: 'SERVER_ERROR',
        durum: AUDIT_STATUSES.BASARISIZ,
        mesaj: err.message || 'Sunucu tarafında beklenmeyen bir hata oluştu.',
        http_durum: statusCode,
        detay: {
          errorName: err.name || 'Error'
        }
      },
      req
    );
  } else {
    httpLogger.warn('İstek işlenirken istemci/iş kuralı hatası', {
      statusCode,
      method: req.method,
      path: req.originalUrl,
      errorMessage: err.message
    });
  }

  res.status(statusCode).json({
    success: false,
    error: statusCode === 500
      ? 'Sunucu tarafında beklenmeyen bir hata oluştu.'
      : err.message,
    details: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
