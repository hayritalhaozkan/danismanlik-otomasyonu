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
  diffStudentFormData,
  applyStudentFormChangesWithPolicy,
  getStudentFormHistory
} = require('../services/formHistoryService');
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
      `WITH previous_form AS (
         SELECT form_data
         FROM ogrenci_formlari
         WHERE ogrenci_id = $1
       ),
       upserted AS (
         INSERT INTO ogrenci_formlari (ogrenci_id, ogrenci_no, form_data)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (ogrenci_id) DO UPDATE SET
           form_data = ogrenci_formlari.form_data || EXCLUDED.form_data,
           guncellenme_tarihi = CURRENT_TIMESTAMP
         RETURNING form_data
       )
       SELECT
         upserted.form_data AS form_data,
         (SELECT form_data FROM previous_form) AS previous_form_data
       FROM upserted`,
      [studentId, studentNo, JSON.stringify(formData)]
    );

    const savedRow = updateRes.rows[0] || {};
    const fieldChanges = diffStudentFormData(savedRow.previous_form_data, formData);
    if (fieldChanges.length > 0) {
      const policyResult = await applyStudentFormChangesWithPolicy(
        studentNo,
        fieldChanges,
        req.user?.username || studentNo
      );
      if (!policyResult.allowed) {
        // Günlük kota aşıldıysa önceki form verisini geri yükle
        if (savedRow.previous_form_data) {
          await pool.query(
            `UPDATE ogrenci_formlari
             SET form_data = $2::jsonb
             WHERE ogrenci_id = $1`,
            [studentId, JSON.stringify(savedRow.previous_form_data)]
          );
        }
        return res.status(429).json({
          success: false,
          error: `Günlük form güncelleme sınırına (${policyResult.limit}) ulaştınız. Yeni değişiklik yapmak için yarın tekrar deneyebilirsiniz.`
        });
      }
    }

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
          degisen_alan_sayisi: fieldChanges.length,
          ...(Object.hasOwn(formData, 'kvkk_onay') ? { kvkk_onay: formData.kvkk_onay } : {})
        }
      },
      req
    );

    return res.status(200).json({
      success: true,
      message: 'Öğrenci Bilgi Formu başarıyla kaydedildi.',
      data: { ...student, ...editableFormData(savedRow.form_data || {}) }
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

    const isSelfView = String(req.user?.ogrenci_no || '').trim() === ogrenciNo;
    let formHistory = undefined;
    if (!isSelfView) {
      formHistory = await getStudentFormHistory(ogrenciNo);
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
      data: formHistory ? { ...studentWithForm, form_history: formHistory } : studentWithForm
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
