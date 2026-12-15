const express = require('express');
const { pool } = require('../db/pool');
const { universityApi } = require('../services/universityClient');
const { authenticateToken, isAdvisorUser, isDepartmentHead } = require('../middleware/auth');
const { parseOfficeHoursInput, sortOfficeHoursRows } = require('../services/officeHoursService');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('../services/auditService');

const router = express.Router();

router.get('/api/v1/advisors/me/office-hours', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Görüşme saatlerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
  try {
    const result = await pool.query(
      `SELECT id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi
       FROM danisman_gorusme_saatleri
       WHERE danisman_eposta = $1`,
      [advisorEmail]
    );
    return res.status(200).json({ success: true, data: sortOfficeHoursRows(result.rows) });
  } catch (error) {
    return next(error);
  }
});

router.put('/api/v1/advisors/me/office-hours', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Görüşme saatlerini yalnızca Akademik Danışmanlar güncelleyebilir.'
    });
  }

  try {
    const slots = parseOfficeHoursInput(req.body?.saatler);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisorName = req.user.ad_soyad || advisorEmail;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'DELETE FROM danisman_gorusme_saatleri WHERE danisman_eposta = $1',
        [advisorEmail]
      );

      const inserted = [];
      for (const slot of slots) {
        const resRow = await client.query(
          `INSERT INTO danisman_gorusme_saatleri (
             danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi`,
          [
            advisorEmail,
            advisorName,
            slot.gun,
            slot.baslangic_saati,
            slot.bitis_saati,
            slot.yer,
            slot.aciklama
          ]
        );
        inserted.push(resRow.rows[0]);
      }

      await client.query('COMMIT');
      recordAuditEvent(
        {
          seviye: AUDIT_LEVELS.INFO,
          kategori: AUDIT_CATEGORIES.OFFICE_HOURS,
          eylem: 'OFFICE_HOURS_UPDATED',
          durum: AUDIT_STATUSES.BASARILI,
          hedef_tipi: 'ADVISOR',
          hedef_id: advisorEmail,
          mesaj: `Görüşme saatleri güncellendi (${inserted.length} kayıt).`,
          http_durum: 200,
          detay: { slot_sayisi: inserted.length }
        },
        req
      );
      return res.status(200).json({
        success: true,
        message: 'Danışman görüşme saatleri kaydedildi.',
        data: sortOfficeHoursRows(inserted)
      });
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/department-head/office-hours', authenticateToken, async (req, res, next) => {
  if (!isDepartmentHead(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Bölüm görüşme saatlerine yalnızca Bölüm Başkanı erişebilir.'
    });
  }

  try {
    const advisors = req.user.baskan_birimkod
      ? await universityApi.getDepartmentAdvisorsWithStudents(req.user.baskan_birimkod)
      : await universityApi.getAllAdvisorsWithStudents();

    const advisorEmails = advisors
      .map((adv) => String(adv.eposta || '').trim().toLocaleLowerCase('en-US'))
      .filter(Boolean);

    let rowsByEmail = new Map();
    if (advisorEmails.length > 0) {
      const hoursResult = await pool.query(
        `SELECT id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi
         FROM danisman_gorusme_saatleri
         WHERE danisman_eposta = ANY($1::varchar[])`,
        [advisorEmails]
      );
      for (const row of hoursResult.rows) {
        const key = String(row.danisman_eposta || '').toLocaleLowerCase('en-US');
        const list = rowsByEmail.get(key) || [];
        list.push(row);
        rowsByEmail.set(key, list);
      }
    }

    const data = advisors.map((adv) => {
      const key = String(adv.eposta || '').trim().toLocaleLowerCase('en-US');
      return {
        eposta: adv.eposta,
        ad_soyad: adv.ad_soyad || adv.unvan_ad_soyad,
        ogrenci_sayisi: (adv.ogrenciler || []).length,
        saatler: sortOfficeHoursRows(rowsByEmail.get(key) || [])
      };
    });

    return res.status(200).json({
      success: true,
      bolum: req.user.baskan_bolum || '',
      data
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/students/me/advisor-office-hours', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  try {
    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');
    if (!advisorEmail) {
      return res.status(200).json({
        success: true,
        danisman: student.danisman || '',
        danisman_eposta: '',
        data: []
      });
    }
    const result = await pool.query(
      `SELECT id, danisman_eposta, danisman_ad_soyad, gun, baslangic_saati, bitis_saati, yer, aciklama, guncellenme_tarihi
       FROM danisman_gorusme_saatleri
       WHERE danisman_eposta = $1`,
      [advisorEmail]
    );
    return res.status(200).json({
      success: true,
      danisman: student.danisman || '',
      danisman_eposta: advisorEmail,
      data: sortOfficeHoursRows(result.rows)
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
