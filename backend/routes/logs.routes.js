const express = require('express');
const { authenticateToken, isDepartmentHead } = require('../middleware/auth');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  listAuditLogs,
  getAuditLogSummary,
  exportAuditLogsCsv,
  purgeOldAuditLogs,
  recordAuditEvent
} = require('../services/auditService');

const router = express.Router();

function requireDepartmentHead(req, res) {
  if (!isDepartmentHead(req.user)) {
    res.status(403).json({
      success: false,
      error: 'Sistem loglarına yalnızca Bölüm Başkanları erişebilir.'
    });
    return false;
  }
  return true;
}

function pickLogFilters(query = {}) {
  return {
    seviye: typeof query.seviye === 'string' ? query.seviye : '',
    kategori: typeof query.kategori === 'string' ? query.kategori : '',
    eylem: typeof query.eylem === 'string' ? query.eylem : '',
    durum: typeof query.durum === 'string' ? query.durum : '',
    aktor_rol: typeof query.aktor_rol === 'string' ? query.aktor_rol : '',
    hedef_id: typeof query.hedef_id === 'string' ? query.hedef_id : '',
    q: typeof query.q === 'string' ? query.q : '',
    baslangic: typeof query.baslangic === 'string' ? query.baslangic : '',
    bitis: typeof query.bitis === 'string' ? query.bitis : '',
    page: query.page,
    limit: query.limit
  };
}

router.get('/api/v1/department-head/logs', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const result = await listAuditLogs(pickLogFilters(req.query));
    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/logs/summary', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const summary = await getAuditLogSummary(req.query.gun);
    return res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/logs/export', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const filters = pickLogFilters(req.query);
    const csv = await exportAuditLogsCsv(filters);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `sistem-loglari-${dateStamp}.csv`;

    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.SYSTEM,
        eylem: 'AUDIT_LOGS_EXPORTED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'AUDIT_LOG',
        hedef_id: filename,
        mesaj: 'Sistem logları CSV olarak dışa aktarıldı.',
        http_durum: 200,
        detay: {
          seviye: filters.seviye || 'ALL',
          kategori: filters.kategori || 'ALL',
          durum: filters.durum || 'ALL'
        }
      },
      req
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
});

router.delete('/api/v1/department-head/logs/purge', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const candidateDays = req.body?.gun ?? req.query?.gun;
    const rawDays = (candidateDays === '' || candidateDays === null) ? undefined : candidateDays;
    const result = await purgeOldAuditLogs(rawDays);

    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.WARN,
        kategori: AUDIT_CATEGORIES.SYSTEM,
        eylem: 'AUDIT_LOGS_PURGED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'AUDIT_LOG',
        hedef_id: `${result.retentionDays}d`,
        mesaj: `${result.retentionDays} günden eski ${result.deletedCount} adet sistem logu temizlendi.`,
        http_durum: 200,
        detay: {
          silinen_kayit_sayisi: result.deletedCount,
          saklama_gunu: result.retentionDays
        }
      },
      req
    );

    return res.status(200).json({
      success: true,
      message: `${result.retentionDays} günden eski ${result.deletedCount} adet log kaydı temizlendi.`,
      data: result
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
