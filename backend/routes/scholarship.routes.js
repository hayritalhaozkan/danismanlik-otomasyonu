const express = require('express');
const { pool } = require('../db/pool');
const { universityApi } = require('../services/universityClient');
const { authenticateToken, isAdvisorUser, isDepartmentHead } = require('../middleware/auth');
const { editableFormData } = require('../services/studentFormService');
const { getStudentsFormHistoryMap } = require('../services/formHistoryService');
const { syncAdvisorStudentsSnapshot } = require('../services/archiveService');
const { logger } = require('../services/logger');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('../services/auditService');

const scholarshipLogger = logger.child({ module: 'scholarship' });

const router = express.Router();

router.get('/api/v1/scholarship-criteria', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user) && !isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Akademik Danışmanlar ve Bölüm Başkanları erişebilir.'
    });
  }
  try {
    const result = await pool.query(
      'SELECT kriterler, guncelleyen_ad_soyad, guncellenme_tarihi FROM burs_kriterleri WHERE id = 1'
    );
    const row = result.rows[0];
    return res.status(200).json({
      success: true,
      data: row ? row.kriterler : null,
      meta: row
        ? { guncelleyen_ad_soyad: row.guncelleyen_ad_soyad, guncellenme_tarihi: row.guncellenme_tarihi }
        : null
    });
  } catch (error) {
    return next(error);
  }
});

async function handleUpdateScholarshipCriteria(req, res, next) {
  if (!isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Burs değerlendirme kriterlerini yalnızca Bölüm Başkanı güncelleyebilir.'
    });
  }
  const kriterler = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : null;
  if (!kriterler) {
    return res.status(400).json({
      success: false,
      error: 'Geçerli bir burs kriterleri nesnesi gönderilmelidir.'
    });
  }
  try {
    const result = await pool.query(
      `INSERT INTO burs_kriterleri (id, kriterler, guncelleyen_ad_soyad, guncellenme_tarihi)
       VALUES (1, $1::jsonb, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (id) DO UPDATE SET
         kriterler = EXCLUDED.kriterler,
         guncelleyen_ad_soyad = EXCLUDED.guncelleyen_ad_soyad,
         guncellenme_tarihi = CURRENT_TIMESTAMP
       RETURNING kriterler, guncelleyen_ad_soyad, guncellenme_tarihi`,
      [JSON.stringify(kriterler), req.user.ad_soyad || req.user.username]
    );
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.SCHOLARSHIP,
        eylem: 'SCHOLARSHIP_CRITERIA_UPDATED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'SCHOLARSHIP_CRITERIA',
        hedef_id: '1',
        mesaj: 'Burs değerlendirme ve puanlama kriterleri güncellendi.',
        http_durum: 200,
        detay: {
          net_asgari_ucret: kriterler.net_asgari_ucret,
          oncelikli_ek_puan: kriterler.oncelikli_grup?.ek_puan
        }
      },
      req
    );
    return res.status(200).json({
      success: true,
      message: 'Burs değerlendirme kriterleri güncellendi.',
      data: result.rows[0].kriterler,
      meta: {
        guncelleyen_ad_soyad: result.rows[0].guncelleyen_ad_soyad,
        guncellenme_tarihi: result.rows[0].guncellenme_tarihi
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function handleGetDepartmentAdvisors(req, res, next) {
  if (!isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Bölüm Başkanı erişebilir.'
    });
  }
  try {
    const advisors = req.user.baskan_birimkod
      ? await universityApi.getDepartmentAdvisorsWithStudents(req.user.baskan_birimkod)
      : await universityApi.getAllAdvisorsWithStudents();

    const manuallyArchivedNos = new Set();
    await Promise.all(
      advisors.map(async (adv) => {
        try {
          const syncRes = await syncAdvisorStudentsSnapshot(adv);
          for (const no of syncRes.manuallyArchivedNos || []) {
            manuallyArchivedNos.add(no);
          }
        } catch (syncError) {
          scholarshipLogger.error('Bölüm arşiv senkronizasyon hatası', {
            advisorEmail: adv.eposta,
            error: syncError
          });
        }
      })
    );

    const activeAdvisors = advisors.map((adv) => ({
      ...adv,
      ogrenciler: (adv.ogrenciler || []).filter((s) => !manuallyArchivedNos.has(s.ogrenci_no))
    }));

    const allStudentNos = activeAdvisors.flatMap((adv) => adv.ogrenciler.map((s) => s.ogrenci_no));
    let formsByNo = new Map();
    let historyByNo = new Map();
    if (allStudentNos.length > 0) {
      const [formsResult, fetchedHistoryMap] = await Promise.all([
        pool.query(
          'SELECT ogrenci_no, form_data FROM ogrenci_formlari WHERE ogrenci_no = ANY($1::varchar[])',
          [allStudentNos]
        ),
        getStudentsFormHistoryMap(allStudentNos)
      ]);
      formsByNo = new Map(formsResult.rows.map((row) => [row.ogrenci_no, row.form_data || {}]));
      historyByNo = fetchedHistoryMap;
    }
    const mergedAdvisors = activeAdvisors.map((adv) => ({
      ...adv,
      ogrenciler: adv.ogrenciler.map((student) => ({
        ...student,
        ...editableFormData(formsByNo.get(student.ogrenci_no) || {}),
        form_history: historyByNo.get(student.ogrenci_no) || {}
      }))
    }));
    return res.status(200).json({ success: true, data: mergedAdvisors });
  } catch (error) {
    return next(error);
  }
}

router.put('/api/v1/department-head/scholarship-criteria', authenticateToken, handleUpdateScholarshipCriteria);
router.get('/api/v1/department-head/advisors', authenticateToken, handleGetDepartmentAdvisors);

module.exports = router;
