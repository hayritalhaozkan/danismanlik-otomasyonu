const express = require('express');
const { pool } = require('../db/pool');
const { universityApi } = require('../services/universityClient');
const { authenticateToken, isAdvisorUser } = require('../middleware/auth');
const { getAdvisorWithStudentForms } = require('../services/studentFormService');
const {
  getAdvisorForStudentNote,
  parseStudentNoteInput,
  parseNoteId
} = require('../services/notesService');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('../services/auditService');

const router = express.Router();

/**
 * GET /api/v1/advisors/me/students
 * Danışmana bağlı öğrencilerin özet tablosunu döner
 */
router.get('/api/v1/advisors/me/students', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  const advisorId = req.user.eposta || req.user.sicil_no || req.user.referans_id;

  try {
    const advisor = await getAdvisorWithStudentForms(advisorId);
    return res.status(200).json({ success: true, data: advisor });
  } catch (error) {
    next(error);
  }
});

router.get('/api/v1/advisors/me/notes', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const advisorKey = req.user.eposta || req.user.sicil_no || req.user.referans_id;
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);
    if (studentNos.length === 0) {
      return res.status(200).json({ success: true, data: [] });
    }
    const notesResult = await pool.query(
      `SELECT id, ogrenci_no, not_turu, icerik,
              yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
              guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
              olusturulma_tarihi, guncellenme_tarihi
       FROM ogrenci_notlari
       WHERE ogrenci_no = ANY($1::varchar[])
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [studentNos]
    );
    return res.status(200).json({ success: true, data: notesResult.rows });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/advisors/me/notes/bulk', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const rawStudentNos = Array.isArray(req.body?.ogrenci_nolar) ? req.body.ogrenci_nolar : [];
    const requestedNos = [...new Set(rawStudentNos.map((no) => String(no || '').trim()).filter(Boolean))];
    if (requestedNos.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'En az bir öğrenci seçilmelidir.'
      });
    }

    const advisorKey = req.user.eposta || req.user.sicil_no || req.user.referans_id;
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const ownedNos = new Set((advisor.ogrenciler || []).map((s) => s.ogrenci_no));
    const unauthorized = requestedNos.filter((no) => !ownedNos.has(no));
    if (unauthorized.length > 0) {
      return res.status(403).json({
        success: false,
        error: 'Seçilen öğrencilerden bazıları danışmanınıza bağlı değil.'
      });
    }

    const advisorIdentifier = advisor.sicil_no || advisor.eposta || advisorKey;
    const insertResult = await pool.query(
      `INSERT INTO ogrenci_notlari (
         ogrenci_no, not_turu, icerik,
         yazan_danisman_sicil_no, yazan_danisman_ad_soyad
       )
       SELECT unnest($1::varchar[]), $2, $3, $4, $5
       RETURNING id, ogrenci_no, not_turu, icerik,
                 yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
                 guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
                 olusturulma_tarihi, guncellenme_tarihi`,
      [requestedNos, noteType, content, advisorIdentifier, advisor.ad_soyad]
    );
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ADVISOR_NOTE,
        eylem: 'NOTE_BULK_CREATED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'STUDENT_BATCH',
        hedef_id: `${requestedNos.length} öğrenci`,
        mesaj: `${requestedNos.length} öğrenciye toplu danışman notu (${noteType}) eklendi.`,
        http_durum: 201,
        detay: {
          not_turu: noteType,
          ogrenci_sayisi: requestedNos.length
        }
      },
      req
    );
    return res.status(201).json({ success: true, data: insertResult.rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/advisors/me/students/:studentNo/notes', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    await getAdvisorForStudentNote(req, req.params.studentNo);
    const notesResult = await pool.query(
      `SELECT id, ogrenci_no, not_turu, icerik,
              yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
              guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
              olusturulma_tarihi, guncellenme_tarihi
       FROM ogrenci_notlari
       WHERE ogrenci_no = $1
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [req.params.studentNo]
    );
    return res.status(200).json({ success: true, data: notesResult.rows });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/advisors/me/students/:studentNo/notes', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const advisor = await getAdvisorForStudentNote(req, req.params.studentNo);
    const advisorIdentifier = advisor.sicil_no || advisor.eposta || req.user.eposta || req.user.referans_id;
    const noteResult = await pool.query(
      `INSERT INTO ogrenci_notlari (
         ogrenci_no, not_turu, icerik,
         yazan_danisman_sicil_no, yazan_danisman_ad_soyad
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, ogrenci_no, not_turu, icerik,
                 yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
                 guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
                 olusturulma_tarihi, guncellenme_tarihi`,
      [
        req.params.studentNo,
        noteType,
        content,
        advisorIdentifier,
        advisor.ad_soyad
      ]
    );
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ADVISOR_NOTE,
        eylem: 'NOTE_CREATED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'STUDENT',
        hedef_id: req.params.studentNo,
        mesaj: `${req.params.studentNo} numaralı öğrenciye ${noteType} türünde danışman notu eklendi.`,
        http_durum: 201,
        detay: {
          not_id: noteResult.rows[0]?.id,
          not_turu: noteType,
          ogrenci_no: req.params.studentNo
        }
      },
      req
    );
    return res.status(201).json({ success: true, data: noteResult.rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.patch('/api/v1/advisors/me/students/:studentNo/notes/:noteId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const { noteType, content } = parseStudentNoteInput(req.body);
    const noteId = parseNoteId(req.params.noteId);
    const advisor = await getAdvisorForStudentNote(req, req.params.studentNo);
    const advisorIdentifier = advisor.sicil_no || advisor.eposta || req.user.eposta || req.user.referans_id;
    const noteResult = await pool.query(
      `UPDATE ogrenci_notlari
       SET not_turu = $1,
           icerik = $2,
           guncelleyen_danisman_sicil_no = $3,
           guncelleyen_danisman_ad_soyad = $4,
           guncellenme_tarihi = CURRENT_TIMESTAMP
       WHERE id = $5 AND ogrenci_no = $6
       RETURNING id, ogrenci_no, not_turu, icerik,
                 yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
                 guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
                 olusturulma_tarihi, guncellenme_tarihi`,
      [
        noteType,
        content,
        advisorIdentifier,
        advisor.ad_soyad,
        noteId,
        req.params.studentNo
      ]
    );
    if (noteResult.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Danışman notu bulunamadı.' });
    }
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ADVISOR_NOTE,
        eylem: 'NOTE_UPDATED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'STUDENT',
        hedef_id: req.params.studentNo,
        mesaj: `${req.params.studentNo} numaralı öğrencinin #${noteId} danışman notu güncellendi.`,
        http_durum: 200,
        detay: {
          not_id: noteId,
          not_turu: noteType,
          ogrenci_no: req.params.studentNo
        }
      },
      req
    );
    return res.status(200).json({ success: true, data: noteResult.rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.delete('/api/v1/advisors/me/students/:studentNo/notes/:noteId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Danışman notlarına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const noteId = parseNoteId(req.params.noteId);
    await getAdvisorForStudentNote(req, req.params.studentNo);
    const deleteResult = await pool.query(
      'DELETE FROM ogrenci_notlari WHERE id = $1 AND ogrenci_no = $2 RETURNING id',
      [noteId, req.params.studentNo]
    );
    if (deleteResult.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Danışman notu bulunamadı.' });
    }
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.ADVISOR_NOTE,
        eylem: 'NOTE_DELETED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'STUDENT',
        hedef_id: req.params.studentNo,
        mesaj: `${req.params.studentNo} numaralı öğrencinin #${noteId} danışman notu silindi.`,
        http_durum: 200,
        detay: {
          not_id: noteId,
          ogrenci_no: req.params.studentNo
        }
      },
      req
    );
    return res.status(200).json({ success: true, message: 'Danışman notu silindi.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
