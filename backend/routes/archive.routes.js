const express = require('express');
const { pool } = require('../db/pool');
const { authenticateToken, isDepartmentHead } = require('../middleware/auth');
const {
  listArchivedStudents,
  getArchivedStudentDetail,
  exportArchivedStudentsZipBuffer
} = require('../services/archiveService');
const { parseDocumentId, sanitizeDownloadFilename } = require('../services/documentsService');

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

router.get('/api/v1/department-head/archive', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const bolum = typeof req.query.bolum === 'string' ? req.query.bolum : '';
    const arsivKaynagi = typeof req.query.kaynak === 'string' ? req.query.kaynak.toUpperCase() : '';
    const search = typeof req.query.q === 'string' ? req.query.q : '';

    const result = await listArchivedStudents({ bolum, arsivKaynagi, search });
    return res.status(200).json({
      success: true,
      data: result.students,
      departments: result.departments
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/archive/export-zip', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const bolum = typeof req.query.bolum === 'string' ? req.query.bolum : '';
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
    return res.send(zipBuffer);
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/archive/:studentNo', authenticateToken, async (req, res, next) => {
  if (!requireDepartmentHead(req, res)) return;

  try {
    const detail = await getArchivedStudentDetail(req.params.studentNo);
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
    return res.send(doc.dosya_icerik);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
