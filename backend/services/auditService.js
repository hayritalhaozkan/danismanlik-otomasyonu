const { config } = require('../config');
const { pool } = require('../db/pool');
const { logger, getLogContext, sanitizeForLog } = require('./logger');
const { getClientIp, sanitizePath } = require('../middleware/requestLogger');

const auditLogger = logger.child({ module: 'audit' });

const AUDIT_CATEGORIES = Object.freeze({
  AUTH: 'AUTH',
  STUDENT_FORM: 'STUDENT_FORM',
  ADVISOR_NOTE: 'ADVISOR_NOTE',
  SCHOLARSHIP: 'SCHOLARSHIP',
  OFFICE_HOURS: 'OFFICE_HOURS',
  DOCUMENT: 'DOCUMENT',
  ARCHIVE: 'ARCHIVE',
  SYSTEM: 'SYSTEM'
});

const AUDIT_LEVELS = Object.freeze({
  INFO: 'INFO',
  WARN: 'WARN',
  ERROR: 'ERROR'
});

const AUDIT_STATUSES = Object.freeze({
  BASARILI: 'BASARILI',
  BASARISIZ: 'BASARISIZ',
  ENGELLENDI: 'ENGELLENDI'
});

let auditEnabled = Boolean(config.logging.auditEnabled);

function isAuditEnabled() {
  return auditEnabled;
}

function setAuditEnabled(flag) {
  auditEnabled = Boolean(flag);
}

function clampString(value, maxLen) {
  const str = String(value ?? '').trim();
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function extractActor(user) {
  if (!user || typeof user !== 'object') {
    return {
      aktor_id: '',
      aktor_ad_soyad: '',
      aktor_rol: ''
    };
  }
  const id = user.eposta || user.ogrenci_no || user.sicil_no || user.referans_id || user.username || user.user_id || '';
  const adSoyad = user.ad_soyad || user.username || '';
  const rol = user.rol || '';
  return {
    aktor_id: clampString(id, 150),
    aktor_ad_soyad: clampString(adSoyad, 180),
    aktor_rol: clampString(rol, 32)
  };
}

function normalizeAuditLevel(level) {
  const upper = String(level || 'INFO').trim().toUpperCase();
  return Object.hasOwn(AUDIT_LEVELS, upper) ? upper : AUDIT_LEVELS.INFO;
}

function normalizeAuditStatus(status) {
  const upper = String(status || 'BASARILI').trim().toUpperCase();
  return Object.hasOwn(AUDIT_STATUSES, upper) ? upper : AUDIT_STATUSES.BASARILI;
}

async function recordAuditEvent(event, req = null) {
  if (!isAuditEnabled()) {
    return null;
  }

  try {
    const ctx = getLogContext() || {};
    const actorFromEvent = event?.actor || null;
    const actorFromReq = req?.user ? extractActor(req.user) : null;
    const actorFromCtx = ctx.actor || null;
    const actor = actorFromEvent || actorFromReq || actorFromCtx || {
      aktor_id: '',
      aktor_ad_soyad: '',
      aktor_rol: ''
    };

    const seviye = normalizeAuditLevel(event?.seviye);
    const kategori = clampString(event?.kategori || AUDIT_CATEGORIES.SYSTEM, 40).toUpperCase();
    const eylem = clampString(event?.eylem || 'UNKNOWN_EVENT', 80).toUpperCase();
    const durum = normalizeAuditStatus(event?.durum);

    const aktorId = clampString(event?.aktor_id ?? actor.aktor_id, 150);
    const aktorAdSoyad = clampString(event?.aktor_ad_soyad ?? actor.aktor_ad_soyad, 180);
    const aktorRol = clampString(event?.aktor_rol ?? actor.aktor_rol, 32);

    const hedefTipi = clampString(event?.hedef_tipi || '', 40);
    const hedefId = clampString(event?.hedef_id || '', 120);
    const mesaj = clampString(event?.mesaj || '', 500);

    const istekId = clampString(event?.istek_id || req?.requestId || ctx.requestId || '', 64);
    const httpMetot = clampString(event?.http_metot || req?.method || ctx.method || '', 10).toUpperCase();
    const rawPath = event?.http_yol || (req ? sanitizePath(req.originalUrl || req.url) : ctx.path || '');
    const httpYol = clampString(rawPath, 255);
    const rawHttpStatus = event?.http_durum;
    const httpDurum = Number.isInteger(rawHttpStatus) ? rawHttpStatus : null;
    const ipAdresi = clampString(event?.ip_adresi || (req ? getClientIp(req) : ctx.ip || ''), 64);
    const kullaniciAjani = clampString(
      event?.kullanici_ajani || req?.headers?.['user-agent'] || '',
      255
    );

    const rawDetay = event?.detay && typeof event.detay === 'object' ? event.detay : {};
    const sanitizedDetay = sanitizeForLog(rawDetay) || {};

    const result = await pool.query(
      `INSERT INTO sistem_loglari (
         seviye, kategori, eylem, durum,
         aktor_id, aktor_ad_soyad, aktor_rol,
         hedef_tipi, hedef_id, mesaj,
         istek_id, http_metot, http_yol, http_durum,
         ip_adresi, kullanici_ajani, detay
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17::jsonb)
       RETURNING id`,
      [
        seviye,
        kategori,
        eylem,
        durum,
        aktorId,
        aktorAdSoyad,
        aktorRol,
        hedefTipi,
        hedefId,
        mesaj,
        istekId,
        httpMetot,
        httpYol,
        httpDurum,
        ipAdresi,
        kullaniciAjani,
        JSON.stringify(sanitizedDetay)
      ]
    );

    return result.rows?.[0]?.id ?? null;
  } catch (error) {
    auditLogger.error('Denetim logu veritabanına yazılamadı', { error });
    return null;
  }
}

function parseDateFilter(rawValue, fieldName, endOfDay = false) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return null;

  let isoCandidate = trimmed;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    isoCandidate = endOfDay ? `${trimmed}T23:59:59.999Z` : `${trimmed}T00:00:00.000Z`;
  }
  const date = new Date(isoCandidate);
  if (Number.isNaN(date.getTime())) {
    const error = new Error(`Geçersiz tarih filtresi: ${fieldName}.`);
    error.statusCode = 400;
    throw error;
  }
  return date.toISOString();
}

function buildAuditFilterQuery(filters = {}) {
  const conditions = [];
  const params = [];

  const seviye = String(filters.seviye || '').trim().toUpperCase();
  if (seviye && seviye !== 'ALL') {
    params.push(seviye);
    conditions.push(`seviye = $${params.length}`);
  }

  const kategori = String(filters.kategori || '').trim().toUpperCase();
  if (kategori && kategori !== 'ALL') {
    params.push(kategori);
    conditions.push(`kategori = $${params.length}`);
  }

  const eylem = String(filters.eylem || '').trim().toUpperCase();
  if (eylem && eylem !== 'ALL') {
    params.push(eylem);
    conditions.push(`eylem = $${params.length}`);
  }

  const durum = String(filters.durum || '').trim().toUpperCase();
  if (durum && durum !== 'ALL') {
    params.push(durum);
    conditions.push(`durum = $${params.length}`);
  }

  const aktorRol = String(filters.aktor_rol || '').trim().toUpperCase();
  if (aktorRol && aktorRol !== 'ALL') {
    params.push(aktorRol);
    conditions.push(`aktor_rol = $${params.length}`);
  }

  const hedefId = String(filters.hedef_id || '').trim();
  if (hedefId) {
    params.push(hedefId);
    conditions.push(`hedef_id = $${params.length}`);
  }

  const baslangic = parseDateFilter(filters.baslangic, 'baslangic', false);
  if (baslangic) {
    params.push(baslangic);
    conditions.push(`olusturulma_tarihi >= $${params.length}`);
  }

  const bitis = parseDateFilter(filters.bitis, 'bitis', true);
  if (bitis) {
    params.push(bitis);
    conditions.push(`olusturulma_tarihi <= $${params.length}`);
  }

  const q = String(filters.q || '').trim();
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(aktor_id ILIKE $${params.length} OR aktor_ad_soyad ILIKE $${params.length} OR hedef_id ILIKE $${params.length} OR mesaj ILIKE $${params.length} OR eylem ILIKE $${params.length} OR istek_id ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereClause, params };
}

async function listAuditLogs(filters = {}) {
  const { whereClause, params } = buildAuditFilterQuery(filters);

  const rawPage = Number(filters.page);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const rawLimit = Number(filters.limit);
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 200) : 50;
  const offset = (page - 1) * limit;

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM sistem_loglari ${whereClause}`,
    params
  );
  const total = countResult.rows?.[0]?.total ?? 0;

  const listParams = [...params, limit, offset];
  const rowsResult = await pool.query(
    `SELECT id, olusturulma_tarihi, seviye, kategori, eylem, durum,
            aktor_id, aktor_ad_soyad, aktor_rol,
            hedef_tipi, hedef_id, mesaj,
            istek_id, http_metot, http_yol, http_durum,
            ip_adresi, kullanici_ajani, detay
     FROM sistem_loglari
     ${whereClause}
     ORDER BY olusturulma_tarihi DESC, id DESC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams
  );

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items: rowsResult.rows || [],
    total,
    page,
    limit,
    totalPages
  };
}

async function getAuditLogSummary(days = 7) {
  const parsedDays = Number(days);
  const safeDays = Number.isFinite(parsedDays)
    ? Math.max(1, Math.min(365, Math.floor(parsedDays)))
    : 7;

  const totalsRes = await pool.query(
    `SELECT
       COUNT(*)::int AS toplam,
       COUNT(*) FILTER (WHERE olusturulma_tarihi >= CURRENT_TIMESTAMP - INTERVAL '24 hours')::int AS son_24_saat,
       COUNT(*) FILTER (WHERE seviye = 'ERROR')::int AS hata_sayisi,
       COUNT(*) FILTER (WHERE seviye = 'WARN')::int AS uyari_sayisi,
       COUNT(*) FILTER (WHERE eylem = 'AUTH_LOGIN_FAILED')::int AS basarisiz_giris_sayisi
     FROM sistem_loglari
     WHERE olusturulma_tarihi >= CURRENT_TIMESTAMP - ($1::int * INTERVAL '1 day')`,
    [safeDays]
  );

  const [byCategoryRes, byLevelRes] = await Promise.all([
    pool.query(
      `SELECT kategori, COUNT(*)::int AS sayi
       FROM sistem_loglari
       WHERE olusturulma_tarihi >= CURRENT_TIMESTAMP - ($1::int * INTERVAL '1 day')
       GROUP BY kategori
       ORDER BY sayi DESC, kategori ASC`,
      [safeDays]
    ),
    pool.query(
      `SELECT seviye, COUNT(*)::int AS sayi
       FROM sistem_loglari
       WHERE olusturulma_tarihi >= CURRENT_TIMESTAMP - ($1::int * INTERVAL '1 day')
       GROUP BY seviye
       ORDER BY sayi DESC, seviye ASC`,
      [safeDays]
    )
  ]);

  const totals = totalsRes.rows?.[0] || {
    toplam: 0,
    son_24_saat: 0,
    hata_sayisi: 0,
    uyari_sayisi: 0,
    basarisiz_giris_sayisi: 0
  };

  return {
    gun: safeDays,
    ...totals,
    kategoriler: byCategoryRes.rows || [],
    seviyeler: byLevelRes.rows || []
  };
}

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r;]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

async function exportAuditLogsCsv(filters = {}) {
  const { whereClause, params } = buildAuditFilterQuery(filters);
  const result = await pool.query(
    `SELECT id, olusturulma_tarihi, seviye, kategori, eylem, durum,
            aktor_id, aktor_ad_soyad, aktor_rol,
            hedef_tipi, hedef_id, mesaj,
            istek_id, http_metot, http_yol, http_durum, ip_adresi
     FROM sistem_loglari
     ${whereClause}
     ORDER BY olusturulma_tarihi DESC, id DESC
     LIMIT 5000`,
    params
  );

  const headers = [
    'ID',
    'Tarih',
    'Seviye',
    'Kategori',
    'Eylem',
    'Durum',
    'Kullanici ID',
    'Ad Soyad',
    'Rol',
    'Hedef Tipi',
    'Hedef ID',
    'Mesaj',
    'Istek ID',
    'HTTP Metot',
    'HTTP Yol',
    'HTTP Durum',
    'IP Adresi'
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of result.rows || []) {
    lines.push(
      [
        row.id,
        row.olusturulma_tarihi instanceof Date
          ? row.olusturulma_tarihi.toISOString()
          : row.olusturulma_tarihi,
        row.seviye,
        row.kategori,
        row.eylem,
        row.durum,
        row.aktor_id,
        row.aktor_ad_soyad,
        row.aktor_rol,
        row.hedef_tipi,
        row.hedef_id,
        row.mesaj,
        row.istek_id,
        row.http_metot,
        row.http_yol,
        row.http_durum ?? '',
        row.ip_adresi
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

async function purgeOldAuditLogs(retentionDays = config.logging.auditRetentionDays) {
  const parsed = Number(retentionDays);
  if (!Number.isInteger(parsed) || parsed < 7 || parsed > 3650) {
    const error = new Error('Temizleme süresi en az 7, en fazla 3650 gün olmalıdır.');
    error.statusCode = 400;
    throw error;
  }

  const result = await pool.query(
    `DELETE FROM sistem_loglari
     WHERE olusturulma_tarihi < CURRENT_TIMESTAMP - ($1::int * INTERVAL '1 day')`,
    [parsed]
  );

  return {
    deletedCount: result.rowCount || 0,
    retentionDays: parsed
  };
}

module.exports = {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  isAuditEnabled,
  setAuditEnabled,
  extractActor,
  recordAuditEvent,
  listAuditLogs,
  getAuditLogSummary,
  exportAuditLogsCsv,
  purgeOldAuditLogs,
  escapeCsvCell
};
