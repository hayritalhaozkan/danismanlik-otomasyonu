const express = require('express');
const jwt = require('jsonwebtoken');
const { config } = require('../config');
const { pool } = require('../db/pool');
const { universityApi } = require('../services/universityClient');
const { authenticateToken } = require('../middleware/auth');
const { logger } = require('../services/logger');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  extractActor,
  recordAuditEvent
} = require('../services/auditService');

const authLogger = logger.child({ module: 'auth' });

const router = express.Router();
const JWT_SECRET = config.jwtSecret;

router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'selcuk-danismanlik-backend',
    status: 'UP',
    docs: '/api-docs/',
    health: '/health'
  });
});

router.get('/health', async (req, res) => {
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
    logger.child({ module: 'health' }).error('Veritabanı sağlık kontrolü başarısız', { error });
    res.status(503).json({
      status: 'DOWN',
      service: 'selcuk-danismanlik-backend',
      database: 'DISCONNECTED',
      error: error.message
    });
  }
});

router.post('/api/v1/auth/login', async (req, res, next) => {
  const { username, password } = req.body || {};

  const normalizedUsername = typeof username === 'string' ? username.trim().toLocaleLowerCase('en-US') : '';

  if (
    typeof username !== 'string' ||
    !username.trim() ||
    typeof password !== 'string' ||
    !password
  ) {
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.WARN,
        kategori: AUDIT_CATEGORIES.AUTH,
        eylem: 'AUTH_LOGIN_FAILED',
        durum: AUDIT_STATUSES.BASARISIZ,
        aktor_id: normalizedUsername,
        mesaj: 'Kullanıcı adı veya şifre eksik olduğu için giriş reddedildi.',
        http_durum: 400
      },
      req
    );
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

    const actor = extractActor(tokenPayload);
    authLogger.info('Kullanıcı oturumu açıldı', { actor });
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.AUTH,
        eylem: 'AUTH_LOGIN_SUCCESS',
        durum: AUDIT_STATUSES.BASARILI,
        actor,
        hedef_tipi: 'USER',
        hedef_id: actor.aktor_id,
        mesaj: `${actor.aktor_ad_soyad || actor.aktor_id} sisteme giriş yaptı.`,
        http_durum: 200
      },
      req
    );

    return res.status(200).json({
      success: true,
      token,
      user: {
        ...tokenPayload,
        profil: user.profil
      }
    });
  } catch (error) {
    const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    authLogger.warn('Kullanıcı girişi başarısız', {
      username: normalizedUsername,
      statusCode,
      reason: error.message
    });
    recordAuditEvent(
      {
        seviye: statusCode >= 500 ? AUDIT_LEVELS.ERROR : AUDIT_LEVELS.WARN,
        kategori: AUDIT_CATEGORIES.AUTH,
        eylem: 'AUTH_LOGIN_FAILED',
        durum: AUDIT_STATUSES.BASARISIZ,
        aktor_id: normalizedUsername,
        mesaj: error.message || 'Giriş doğrulaması başarısız.',
        http_durum: statusCode,
        detay: { reason: error.message || 'LoginFailed' }
      },
      req
    );
    next(error);
  }
});

router.get('/api/v1/auth/me', authenticateToken, async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user
  });
});

module.exports = router;
