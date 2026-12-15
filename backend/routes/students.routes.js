const express = require('express');
const { pool } = require('../db/pool');
const { universityApi } = require('../services/universityClient');
const { authenticateToken } = require('../middleware/auth');
const {
  editableFormData,
  parseStudentFormInput,
  mergeStudentWithForm,
  getStudentWithForm,
  assertCanAccessStudent
} = require('../services/studentFormService');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('../services/auditService');

const router = express.Router();

/**
 * GET /api/v1/students/me
 * Giriş yapan öğrencinin tüm formunu (ÖBS + Güncellenebilir alanlar) döner
 */
router.get('/api/v1/students/me', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;

  try {
    const student = await getStudentWithForm(studentNo);
    return res.status(200).json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/v1/students/me/form
 * Öğrencinin bilgi formunu güncellemesi.
 */
router.put('/api/v1/students/me/form', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler kendi bilgi formunu güncelleyebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  const studentId = Number(studentNo);

  let formData;
  try {
    formData = parseStudentFormInput(req.body);
  } catch (validationError) {
    return res.status(validationError.statusCode || 400).json({
      success: false,
      error: validationError.message
    });
  }

  try {
    const student = await universityApi.getStudentByNumber(studentNo);
    const updateRes = await pool.query(
      `INSERT INTO ogrenci_formlari (ogrenci_id, ogrenci_no, form_data)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (ogrenci_id) DO UPDATE SET
         form_data = ogrenci_formlari.form_data || EXCLUDED.form_data,
         guncellenme_tarihi = CURRENT_TIMESTAMP
       RETURNING form_data`,
      [studentId, studentNo, JSON.stringify(formData)]
    );

    const updatedFields = Object.keys(formData);
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.STUDENT_FORM,
        eylem: 'STUDENT_FORM_UPDATED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'STUDENT',
        hedef_id: String(studentNo),
        mesaj: `${studentNo} numaralı öğrenci bilgi formunu güncelledi (${updatedFields.length} alan).`,
        http_durum: 200,
        detay: {
          guncellenen_alanlar: updatedFields,
          alan_sayisi: updatedFields.length,
          ...(Object.hasOwn(formData, 'kvkk_onay') ? { kvkk_onay: formData.kvkk_onay } : {})
        }
      },
      req
    );

    return res.status(200).json({
      success: true,
      message: 'Öğrenci Bilgi Formu başarıyla kaydedildi.',
      data: { ...student, ...editableFormData(updateRes.rows[0].form_data) }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/students/:ogrenci_no
 * Belirli öğrencinin tüm TF-ÖİŞL-13 formunu döner (Danışman İnceleme Çekmecesi)
 */
router.get('/api/v1/students/:ogrenci_no', authenticateToken, async (req, res, next) => {
  const ogrenciNo = String(req.params.ogrenci_no || '').trim();

  try {
    await assertCanAccessStudent(req.user, ogrenciNo);
    const student = await universityApi.getStudentByNumber(ogrenciNo);
    const studentWithForm = await mergeStudentWithForm(student);

    if (String(req.user?.ogrenci_no || '').trim() !== ogrenciNo) {
      recordAuditEvent(
        {
          seviye: AUDIT_LEVELS.INFO,
          kategori: AUDIT_CATEGORIES.STUDENT_FORM,
          eylem: 'STUDENT_PROFILE_VIEWED',
          durum: AUDIT_STATUSES.BASARILI,
          hedef_tipi: 'STUDENT',
          hedef_id: ogrenciNo,
          mesaj: `${ogrenciNo} numaralı öğrencinin profili görüntülendi.`,
          http_durum: 200
        },
        req
      );
    }

    return res.status(200).json({
      success: true,
      data: studentWithForm
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
