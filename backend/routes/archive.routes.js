const express = require('express');
const { pool } = require('../db/pool');
const { authenticateToken, isDepartmentHead } = require('../middleware/auth');
const {
  listArchivedStudents,
  getArchivedStudentDetail,
  getArchivedStudentsForPdfExport,
  exportArchivedStudentsZipBuffer
} = require('../services/archiveService');
const { parseDocumentId, sanitizeDownloadFilename } = require('../services/documentsService');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('../services/auditService');

const router = express.Router();

function requireDepartmentHead(req, res) {
  if (!isDepartmentHead(req.user)) {
    res.status(403).json({
      success: false,
      error: 'Öğrenci arşivine yalnızca Bölüm Başkanları erişebilir.'
    });
    return false;
  }
  return true;
}

function getDepartmentHeadBolum(user) {
  return String(user?.baskan_bolum || '').trim();
}

router.get('/api/v1/department-head/archive', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const ownBolum = getDepartmentHeadBolum(req.user);
    const bolum = ownBolum || (typeof req.query.bolum === 'string' ? req.query.bolum : '');
    const arsivKaynagi = typeof req.query.kaynak === 'string' ? req.query.kaynak.toUpperCase() : '';
    const search = typeof req.query.q === 'string' ? req.query.q : '';

    const result = await listArchivedStudents({ bolum, arsivKaynagi, search });
    return res.status(200).json({
      success: true,
      data: result.students,
      department: ownBolum || '',
      departments: ownBolum ? [ownBolum] : result.departments
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/archive/export-pdf-data', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const ownBolum = getDepartmentHeadBolum(req.user);
    const bolum = ownBolum || (typeof req.query.bolum === 'string' ? req.query.bolum : '');
    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const items = await getArchivedStudentsForPdfExport({ bolum, search });
    if (items.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Dışa aktarılacak arşiv kaydı bulunamadı.'
      });
    }

    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ARCHIVE,
        eylem: 'ARCHIVE_PDF_EXPORTED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'ARCHIVE',
        hedef_id: bolum || 'ALL',
        mesaj: `Arşiv kayıtları PDF dışa aktarma için hazırlandı (${items.length} öğrenci).`,
        http_durum: 200,
        detay: { bolum: bolum || 'ALL', ogrenci_sayisi: items.length }
      },
      req
    );
    return res.status(200).json({ success: true, data: items });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/archive/export-zip', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const ownBolum = getDepartmentHeadBolum(req.user);
    const bolum = ownBolum || (typeof req.query.bolum === 'string' ? req.query.bolum : '');
    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const { zipBuffer, studentCount } = await exportArchivedStudentsZipBuffer({ bolum, search });
    if (studentCount === 0) {
      return res.status(404).json({
        success: false,
        error: 'Dışa aktarılacak arşiv kaydı bulunamadı.'
      });
    }

    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `ogrenci_arsivi_csv_${dateTag}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ARCHIVE,
        eylem: 'ARCHIVE_ZIP_EXPORTED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'ARCHIVE',
        hedef_id: filename,
        mesaj: `Arşiv kayıtları ZIP olarak dışa aktarıldı (${studentCount} öğrenci).`,
        http_durum: 200,
        detay: { bolum: bolum || 'ALL', ogrenci_sayisi: studentCount, zip_boyutu: zipBuffer.length }
      },
      req
    );
    return res.send(zipBuffer);
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/archive/:studentNo', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const ownBolum = getDepartmentHeadBolum(req.user);
    const detail = await getArchivedStudentDetail(req.params.studentNo, { bolum: ownBolum });
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ARCHIVE,
        eylem: 'ARCHIVE_DETAIL_VIEWED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'STUDENT',
        hedef_id: req.params.studentNo,
        mesaj: `Arşivdeki ${req.params.studentNo} numaralı öğrenci kaydı incelendi.`,
        http_durum: 200
      },
      req
    );
    return res.status(200).json({
      success: true,
      data: detail
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/archive/:studentNo/documents/:docId/download', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const docId = parseDocumentId(req.params.docId);
    const studentNo = String(req.params.studentNo || '').trim();

    const result = await pool.query(
      `SELECT b.dosya_adi, b.mime_type, b.dosya_icerik
       FROM ogrenci_belgeleri b
       INNER JOIN ogrenci_kayitlari k ON k.ogrenci_no = b.ogrenci_no AND k.arsivli = TRUE
       WHERE b.id = $1 AND b.ogrenci_no = $2 AND b.silindi_mi = FALSE`,
      [docId, studentNo]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Arşivlenmiş öğrenci belgesi bulunamadı.' });
    }
    const doc = result.rows[0];
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    const safeName = sanitizeDownloadFilename(doc.dosya_adi);
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(safeName)}`);
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ARCHIVE,
        eylem: 'ARCHIVE_DOCUMENT_DOWNLOADED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'DOCUMENT',
        hedef_id: String(docId),
        mesaj: `Arşivdeki ${studentNo} numaralı öğrencinin belgesi (#${docId}) indirildi.`,
        http_durum: 200,
        detay: { ogrenci_no: studentNo, dosya_adi: doc.dosya_adi }
      },
      req
    );
    return res.send(doc.dosya_icerik);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
