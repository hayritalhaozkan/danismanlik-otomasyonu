const jwt = require('jsonwebtoken');
const { config } = require('../config');
const { logger, setLogContextFields } = require('../services/logger');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  extractActor,
  recordAuditEvent
} = require('../services/auditService');

const JWT_SECRET = config.jwtSecret;
const authLogger = logger.child({ module: 'auth' });

function isDepartmentHead(user) {
  return Boolean(user && (user.is_department_head || user.rol === 'BOLUM_BASKANI'));
}

function isAdvisorUser(user) {
  return Boolean(user && (user.is_advisor || user.rol === 'DANISMAN' || user.rol === 'BOLUM_BASKANI'));
}

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    authLogger.warn('Yetkisiz istek: JWT token eksik', {
      method: req.method,
      path: req.originalUrl
    });
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.WARN,
        kategori: AUDIT_CATEGORIES.AUTH,
        eylem: 'AUTH_UNAUTHORIZED',
        durum: AUDIT_STATUSES.ENGELLENDI,
        mesaj: 'Oturum anahtarı (JWT) bulunamadı.',
        http_durum: 401
      },
      req
    );
    return res.status(401).json({
      success: false,
      error: 'Erişim engellendi: Oturum anahtarı (JWT token) bulunamadı.'
    });
  }

  jwt.verify(token, JWT_SECRET, (err, decodedUser) => {
    if (err) {
      authLogger.warn('Geçersiz veya süresi dolmuş JWT token', {
        method: req.method,
        path: req.originalUrl,
        reason: err.name || 'JsonWebTokenError'
      });
      recordAuditEvent(
        {
          seviye: AUDIT_LEVELS.WARN,
          kategori: AUDIT_CATEGORIES.AUTH,
          eylem: 'AUTH_TOKEN_INVALID',
          durum: AUDIT_STATUSES.ENGELLENDI,
          mesaj: 'Geçersiz veya süresi dolmuş oturum anahtarı.',
          http_durum: 403,
          detay: { reason: err.name || 'JsonWebTokenError' }
        },
        req
      );
      return res.status(403).json({
        success: false,
        error: 'Geçersiz veya süresi dolmuş oturum anahtarı.'
      });
    }
    req.user = decodedUser;
    setLogContextFields({ actor: extractActor(decodedUser) });
    next();
  });
};

module.exports = {
  authenticateToken,
  isDepartmentHead,
  isAdvisorUser
};
