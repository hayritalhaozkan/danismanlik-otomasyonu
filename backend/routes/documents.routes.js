const express = require('express');
const { pool } = require('../db/pool');
const { universityApi } = require('../services/universityClient');
const { authenticateToken, isAdvisorUser } = require('../middleware/auth');
const { buildZipBuffer, sanitizeZipEntryName } = require('../zipBuilder');
const {
  ANNOUNCEMENT_TYPE_IDS,
  parseAnnouncementTypeId,
  normalizeAllowedFileTypes,
  parseDocumentId,
  parseAnnouncementId,
  parseDocumentAnnouncementInput,
  getAnnouncementWindowState,
  parseDocumentUploadPayload,
  sanitizeDownloadFilename
} = require('../services/documentsService');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('../services/auditService');

const router = express.Router();

// --- Danışman: Belge Duyurusu Yönetimi ---
router.get('/api/v1/advisors/me/document-announcements', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurularına yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const typeFilter = req.query?.duyuru_turu_id !== undefined && req.query?.duyuru_turu_id !== ''
      ? parseAnnouncementTypeId(req.query.duyuru_turu_id)
      : null;

    const params = typeFilter ? [advisorEmail, typeFilter] : [advisorEmail];
    const typeCondition = typeFilter ? 'AND d.duyuru_turu_id = $2' : '';

    const result = await pool.query(
      `SELECT d.id, d.duyuru_turu_id,
              COALESCE(t.kod, CASE WHEN d.duyuru_turu_id = 1 THEN 'NORMAL' ELSE 'BELGE' END) AS duyuru_turu_kod,
              COALESCE(t.ad, CASE WHEN d.duyuru_turu_id = 1 THEN 'Duyuru' ELSE 'Belge Duyurusu' END) AS duyuru_turu_ad,
              d.danisman_eposta, d.danisman_ad_soyad, d.baslik, d.aciklama,
              d.izinli_dosya_turleri, d.hedef_ogrenciler,
              d.baslangic_tarihi, d.bitis_tarihi, d.olusturulma_tarihi, d.guncellenme_tarihi,
              COALESCE(COUNT(b.id) FILTER (WHERE b.silindi_mi = FALSE), 0)::int AS yukleyen_sayisi
       FROM belge_duyurulari d
       LEFT JOIN duyuru_turleri t ON t.id = d.duyuru_turu_id
       LEFT JOIN ogrenci_belgeleri b ON b.duyuru_id = d.id AND b.silindi_mi = FALSE
       WHERE d.danisman_eposta = $1
         AND d.silindi_mi = FALSE
         ${typeCondition}
       GROUP BY d.id, t.kod, t.ad
       ORDER BY d.olusturulma_tarihi DESC, d.id DESC`,
      params
    );
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/advisors/me/document-announcements', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurusunu yalnızca Akademik Danışmanlar oluşturabilir.'
    });
  }

  try {
    const {
      duyuru_turu_id,
      baslik,
      aciklama,
      izinli_dosya_turleri,
      hedef_ogrenciler,
      baslangic_tarihi,
      bitis_tarihi
    } = parseDocumentAnnouncementInput(req.body);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisorName = req.user.ad_soyad || advisorEmail;

    const result = await pool.query(
      `INSERT INTO belge_duyurulari (
         duyuru_turu_id, danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri, hedef_ogrenciler, baslangic_tarihi, bitis_tarihi
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9)
       RETURNING id, duyuru_turu_id, danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri, hedef_ogrenciler,
                 baslangic_tarihi, bitis_tarihi, olusturulma_tarihi, guncellenme_tarihi`,
      [
        duyuru_turu_id,
        advisorEmail,
        advisorName,
        baslik,
        aciklama,
        JSON.stringify(izinli_dosya_turleri),
        hedef_ogrenciler ? JSON.stringify(hedef_ogrenciler) : null,
        baslangic_tarihi,
        bitis_tarihi
      ]
    );

    const isNormal = duyuru_turu_id === ANNOUNCEMENT_TYPE_IDS.NORMAL;
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'ANNOUNCEMENT_CREATED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'ANNOUNCEMENT',
        hedef_id: String(result.rows[0].id),
        mesaj: `${isNormal ? 'Duyuru' : 'Belge duyurusu'} oluşturuldu: ${baslik}`,
        http_durum: 201,
        detay: {
          duyuru_turu_id,
          baslik,
          izinli_dosya_turleri,
          baslangic_tarihi,
          bitis_tarihi
        }
      },
      req
    );

    return res.status(201).json({
      success: true,
      message: isNormal ? 'Duyuru oluşturuldu.' : 'Belge yükleme duyurusu oluşturuldu.',
      data: { ...result.rows[0], yukleyen_sayisi: 0 }
    });
  } catch (error) {
    return next(error);
  }
});

router.put('/api/v1/advisors/me/document-announcements/:announcementId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurusunu yalnızca Akademik Danışmanlar güncelleyebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const {
      duyuru_turu_id,
      baslik,
      aciklama,
      izinli_dosya_turleri,
      hedef_ogrenciler,
      baslangic_tarihi,
      bitis_tarihi
    } = parseDocumentAnnouncementInput(req.body);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const result = await pool.query(
      `UPDATE belge_duyurulari
       SET duyuru_turu_id = $1,
           baslik = $2,
           aciklama = $3,
           izinli_dosya_turleri = $4::jsonb,
           hedef_ogrenciler = $5::jsonb,
           baslangic_tarihi = $6,
           bitis_tarihi = $7,
           guncellenme_tarihi = CURRENT_TIMESTAMP
       WHERE id = $8 AND danisman_eposta = $9 AND silindi_mi = FALSE
       RETURNING id, duyuru_turu_id, danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri, hedef_ogrenciler,
                 baslangic_tarihi, bitis_tarihi, olusturulma_tarihi, guncellenme_tarihi`,
      [
        duyuru_turu_id,
        baslik,
        aciklama,
        JSON.stringify(izinli_dosya_turleri),
        hedef_ogrenciler ? JSON.stringify(hedef_ogrenciler) : null,
        baslangic_tarihi,
        bitis_tarihi,
        annId,
        advisorEmail
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Duyuru bulunamadı.' });
    }

    const isNormal = duyuru_turu_id === ANNOUNCEMENT_TYPE_IDS.NORMAL;
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'ANNOUNCEMENT_UPDATED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'ANNOUNCEMENT',
        hedef_id: String(annId),
        mesaj: `${isNormal ? 'Duyuru' : 'Belge duyurusu'} (#${annId}) güncellendi: ${baslik}`,
        http_durum: 200,
        detay: {
          duyuru_turu_id,
          baslik,
          izinli_dosya_turleri
        }
      },
      req
    );

    return res.status(200).json({
      success: true,
      message: isNormal ? 'Duyuru güncellendi.' : 'Belge yükleme duyurusu güncellendi.',
      data: result.rows[0]
    });
  } catch (error) {
    return next(error);
  }
});

router.delete('/api/v1/advisors/me/document-announcements/:announcementId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Belge duyurusunu yalnızca Akademik Danışmanlar silebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `UPDATE belge_duyurulari
         SET silindi_mi = TRUE,
             silinme_tarihi = CURRENT_TIMESTAMP,
             silen_eposta = $2
         WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE
         RETURNING id`,
        [annId, advisorEmail]
      );

      if (result.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, error: 'Belge duyurusu bulunamadı.' });
      }

      await client.query(
        `UPDATE ogrenci_belgeleri
         SET silindi_mi = TRUE,
             silinme_tarihi = CURRENT_TIMESTAMP,
             silen_eposta = $2
         WHERE duyuru_id = $1 AND silindi_mi = FALSE`,
        [annId, advisorEmail]
      );

      await client.query('COMMIT');
      recordAuditEvent(
        {
          seviye: AUDIT_LEVELS.INFO,
          kategori: AUDIT_CATEGORIES.DOCUMENT,
          eylem: 'ANNOUNCEMENT_DELETED',
          durum: AUDIT_STATUSES.BASARILI,
          hedef_tipi: 'ANNOUNCEMENT',
          hedef_id: String(annId),
          mesaj: `Belge duyurusu (#${annId}) silindi.`,
          http_durum: 200
        },
        req
      );
      return res.status(200).json({ success: true, message: 'Belge duyurusu silindi.' });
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

router.get('/api/v1/advisors/me/document-announcements/:announcementId/documents', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const annRes = await pool.query(
      `SELECT id, danisman_eposta, danisman_ad_soyad, baslik, aciklama, izinli_dosya_turleri,
              baslangic_tarihi, bitis_tarihi, olusturulma_tarihi, guncellenme_tarihi
       FROM belge_duyurulari
       WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE`,
      [annId, advisorEmail]
    );
    if (annRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge duyurusu bulunamadı.' });
    }

    const docsRes = await pool.query(
      `SELECT id, duyuru_id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
              dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi
       FROM ogrenci_belgeleri
       WHERE duyuru_id = $1 AND silindi_mi = FALSE
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [annId]
    );

    return res.status(200).json({
      success: true,
      announcement: annRes.rows[0],
      data: docsRes.rows
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/advisors/me/document-announcements/:announcementId/download-zip', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Toplu belge indirme işlemine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const advisorEmail = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');

    const annRes = await pool.query(
      `SELECT id, baslik
       FROM belge_duyurulari
       WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE`,
      [annId, advisorEmail]
    );
    if (annRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge duyurusu bulunamadı.' });
    }

    const rawIds = req.body?.document_ids;
    let selectedIds = null;
    if (Array.isArray(rawIds) && rawIds.length > 0) {
      selectedIds = [...new Set(rawIds.map((val) => Number(val)).filter((n) => Number.isSafeInteger(n) && n > 0))];
      if (selectedIds.length === 0) {
        return res.status(400).json({ success: false, error: 'Geçerli bir belge seçimi yapınız.' });
      }
    }

    const docsRes = selectedIds
      ? await pool.query(
          `SELECT id, ogrenci_no, ogrenci_ad_soyad, dosya_adi, dosya_icerik, olusturulma_tarihi
           FROM ogrenci_belgeleri
           WHERE duyuru_id = $1 AND id = ANY($2::int[]) AND silindi_mi = FALSE
           ORDER BY ogrenci_no ASC, id ASC`,
          [annId, selectedIds]
        )
      : await pool.query(
          `SELECT id, ogrenci_no, ogrenci_ad_soyad, dosya_adi, dosya_icerik, olusturulma_tarihi
           FROM ogrenci_belgeleri
           WHERE duyuru_id = $1 AND silindi_mi = FALSE
           ORDER BY ogrenci_no ASC, id ASC`,
          [annId]
        );

    if (docsRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'İndirilecek belge bulunamadı.' });
    }

    const entries = docsRes.rows.map((doc) => ({
      name: `${doc.ogrenci_no}_${doc.ogrenci_ad_soyad}_${doc.dosya_adi}`,
      content: doc.dosya_icerik,
      date: doc.olusturulma_tarihi ? new Date(doc.olusturulma_tarihi) : new Date()
    }));

    const zipBuffer = buildZipBuffer(entries);
    const baseZipName = sanitizeZipEntryName(annRes.rows[0].baslik, `belge-duyurusu-${annId}`);
    const zipFilename = `${baseZipName}.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(zipFilename)}`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'DOCUMENT_ZIP_DOWNLOADED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'ANNOUNCEMENT',
        hedef_id: String(annId),
        mesaj: `Duyuru (#${annId}) belgeleri ZIP olarak indirildi (${entries.length} dosya).`,
        http_durum: 200,
        detay: {
          belge_sayisi: entries.length,
          zip_boyutu: zipBuffer.length
        }
      },
      req
    );
    return res.send(zipBuffer);
  } catch (error) {
    return next(error);
  }
});

// --- Öğrenci: Belge Duyurularını Görüntüleme ve Duyuruya Belge Yükleme ---
router.get('/api/v1/students/me/document-announcements', authenticateToken, async (req, res, next) => {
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
      return res.status(200).json({ success: true, data: [] });
    }

    const typeFilter = req.query?.duyuru_turu_id !== undefined && req.query?.duyuru_turu_id !== ''
      ? parseAnnouncementTypeId(req.query.duyuru_turu_id)
      : null;

    const params = typeFilter ? [advisorEmail, studentNo, typeFilter] : [advisorEmail, studentNo];
    const typeCondition = typeFilter ? 'AND d.duyuru_turu_id = $3' : '';

    const result = await pool.query(
      `SELECT d.id, d.duyuru_turu_id, d.danisman_eposta, d.danisman_ad_soyad, d.baslik, d.aciklama,
              d.izinli_dosya_turleri,
              d.baslangic_tarihi, d.bitis_tarihi, d.olusturulma_tarihi, d.guncellenme_tarihi,
              o.okunma_tarihi,
              b.id AS belge_id, b.dosya_adi AS belge_dosya_adi, b.mime_type AS belge_mime_type,
              b.dosya_boyutu AS belge_dosya_boyutu, b.aciklama AS belge_aciklama,
              b.olusturulma_tarihi AS belge_olusturulma_tarihi
       FROM belge_duyurulari d
       LEFT JOIN duyuru_okumalari o ON o.duyuru_id = d.id AND o.ogrenci_no = $2
       LEFT JOIN LATERAL (
         SELECT id, dosya_adi, mime_type, dosya_boyutu, aciklama, olusturulma_tarihi
         FROM ogrenci_belgeleri
         WHERE duyuru_id = d.id AND ogrenci_no = $2 AND silindi_mi = FALSE
         ORDER BY olusturulma_tarihi DESC, id DESC
         LIMIT 1
       ) b ON TRUE
       WHERE d.danisman_eposta = $1
         AND d.silindi_mi = FALSE
         AND (d.hedef_ogrenciler IS NULL OR d.hedef_ogrenciler ? $2)
         ${typeCondition}
       ORDER BY COALESCE(d.bitis_tarihi, d.olusturulma_tarihi) DESC, d.id DESC`,
      params
    );

    const data = result.rows.map((row) => ({
      id: row.id,
      duyuru_turu_id: Number(row.duyuru_turu_id || ANNOUNCEMENT_TYPE_IDS.DOCUMENT),
      danisman_eposta: row.danisman_eposta,
      danisman_ad_soyad: row.danisman_ad_soyad,
      baslik: row.baslik,
      aciklama: row.aciklama,
      izinli_dosya_turleri: Number(row.duyuru_turu_id) === ANNOUNCEMENT_TYPE_IDS.NORMAL
        ? []
        : normalizeAllowedFileTypes(row.izinli_dosya_turleri),
      baslangic_tarihi: row.baslangic_tarihi,
      bitis_tarihi: row.bitis_tarihi,
      olusturulma_tarihi: row.olusturulma_tarihi,
      guncellenme_tarihi: row.guncellenme_tarihi,
      okundu_mu: Boolean(row.okunma_tarihi),
      okunma_tarihi: row.okunma_tarihi || null,
      belge: row.belge_id
        ? {
            id: row.belge_id,
            duyuru_id: row.id,
            dosya_adi: row.belge_dosya_adi,
            mime_type: row.belge_mime_type,
            dosya_boyutu: row.belge_dosya_boyutu,
            aciklama: row.belge_aciklama,
            olusturulma_tarihi: row.belge_olusturulma_tarihi
          }
        : null
    }));

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/students/me/document-announcements/:announcementId/read', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');

    const annRes = await pool.query(
      `SELECT id
       FROM belge_duyurulari
       WHERE id = $1 AND danisman_eposta = $2 AND silindi_mi = FALSE
         AND (hedef_ogrenciler IS NULL OR hedef_ogrenciler ? $3)`,
      [annId, advisorEmail, String(studentNo)]
    );
    if (annRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Duyuru bulunamadı.' });
    }

    await pool.query(
      `INSERT INTO duyuru_okumalari (duyuru_id, ogrenci_no)
       VALUES ($1, $2)
       ON CONFLICT (duyuru_id, ogrenci_no) DO NOTHING`,
      [annId, studentNo]
    );

    return res.status(200).json({
      success: true,
      data: { duyuru_id: annId, okundu_mu: true }
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/students/me/document-announcements/:announcementId/documents', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler belge yükleyebilir.'
    });
  }

  try {
    const annId = parseAnnouncementId(req.params.announcementId);
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');

    if (!advisorEmail) {
      return res.status(400).json({
        success: false,
        error: 'Kayıtlı akademik danışman bilginiz bulunamadığı için belge gönderilemedi.'
      });
    }

    const annRes = await pool.query(
      `SELECT id, duyuru_turu_id, danisman_eposta, izinli_dosya_turleri, baslangic_tarihi, bitis_tarihi
       FROM belge_duyurulari
       WHERE id = $1 AND danisman_eposta = $2 AND duyuru_turu_id = 2 AND silindi_mi = FALSE
         AND (hedef_ogrenciler IS NULL OR hedef_ogrenciler ? $3)`,
      [annId, advisorEmail, String(studentNo)]
    );
    if (annRes.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: 'Belge yükleme duyurusu bulunamadı.'
      });
    }

    const announcement = annRes.rows[0];
    const windowState = getAnnouncementWindowState(announcement);
    if (windowState === 'UPCOMING') {
      return res.status(400).json({
        success: false,
        error: 'Bu belge duyurusunun yükleme süresi henüz başlamadı.'
      });
    }
    if (windowState === 'EXPIRED') {
      return res.status(400).json({
        success: false,
        error: 'Bu belge duyurusunun yükleme süresi doldu.'
      });
    }

    const { belgeTuru, aciklama, dosyaAdi, mimeType, fileBuffer } = parseDocumentUploadPayload(
      req.body,
      announcement.izinli_dosya_turleri
    );

    const deleter = req.user.eposta || req.user.username || studentNo;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE ogrenci_belgeleri
         SET silindi_mi = TRUE,
             silinme_tarihi = CURRENT_TIMESTAMP,
             silen_eposta = $3
         WHERE duyuru_id = $1 AND ogrenci_no = $2 AND silindi_mi = FALSE`,
        [annId, studentNo, deleter]
      );

      const insertRes = await client.query(
        `INSERT INTO ogrenci_belgeleri (
           duyuru_id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
           dosya_adi, mime_type, dosya_boyutu, dosya_icerik
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id, duyuru_id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
                   dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi`,
        [
          annId,
          studentNo,
          student.ad_soyad || req.user.ad_soyad || studentNo,
          advisorEmail,
          belgeTuru,
          aciklama,
          dosyaAdi,
          mimeType,
          fileBuffer.length,
          fileBuffer
        ]
      );

      await client.query(
        `INSERT INTO duyuru_okumalari (duyuru_id, ogrenci_no)
         VALUES ($1, $2)
         ON CONFLICT (duyuru_id, ogrenci_no) DO NOTHING`,
        [annId, studentNo]
      );

      await client.query('COMMIT');
      recordAuditEvent(
        {
          seviye: AUDIT_LEVELS.INFO,
          kategori: AUDIT_CATEGORIES.DOCUMENT,
          eylem: 'DOCUMENT_UPLOADED',
          durum: AUDIT_STATUSES.BASARILI,
          hedef_tipi: 'DOCUMENT',
          hedef_id: String(insertRes.rows[0].id),
          mesaj: `${studentNo} numaralı öğrenci duyuruya (#${annId}) belge yükledi: ${dosyaAdi}`,
          http_durum: 201,
          detay: {
            duyuru_id: annId,
            belge_turu: belgeTuru,
            dosya_adi: dosyaAdi,
            mime_type: mimeType,
            dosya_boyutu: fileBuffer.length
          }
        },
        req
      );
      return res.status(201).json({
        success: true,
        message: 'Belgeniz duyuruya başarıyla yüklendi.',
        data: insertRes.rows[0]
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

// --- Öğrenci: Doğrudan Belge İşlemleri ---
router.get('/api/v1/students/me/documents', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  const studentNo = req.user.ogrenci_no || req.user.referans_id;
  try {
    const result = await pool.query(
      `SELECT id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
              dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi
       FROM ogrenci_belgeleri
       WHERE ogrenci_no = $1 AND silindi_mi = FALSE
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [studentNo]
    );
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    return next(error);
  }
});

router.post('/api/v1/students/me/documents', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Yalnızca öğrenciler danışmanına belge yükleyebilir.'
    });
  }

  try {
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const { belgeTuru, aciklama, dosyaAdi, mimeType, fileBuffer } = parseDocumentUploadPayload(req.body);

    const student = await universityApi.getStudentByNumber(studentNo);
    const advisorEmail = String(student.danisman_eposta || '').trim().toLocaleLowerCase('en-US');
    if (!advisorEmail) {
      return res.status(400).json({
        success: false,
        error: 'Kayıtlı akademik danışman bilginiz bulunamadığı için belge gönderilemedi.'
      });
    }

    const insertRes = await pool.query(
      `INSERT INTO ogrenci_belgeleri (
         ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
         dosya_adi, mime_type, dosya_boyutu, dosya_icerik
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
                 dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi`,
      [
        studentNo,
        student.ad_soyad || req.user.ad_soyad || studentNo,
        advisorEmail,
        belgeTuru,
        aciklama,
        dosyaAdi,
        mimeType,
        fileBuffer.length,
        fileBuffer
      ]
    );

    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'DOCUMENT_UPLOADED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'DOCUMENT',
        hedef_id: String(insertRes.rows[0].id),
        mesaj: `${studentNo} numaralı öğrenci doğrudan belge yükledi: ${dosyaAdi}`,
        http_durum: 201,
        detay: {
          belge_turu: belgeTuru,
          dosya_adi: dosyaAdi,
          mime_type: mimeType,
          dosya_boyutu: fileBuffer.length
        }
      },
      req
    );

    return res.status(201).json({
      success: true,
      message: 'Belge danışmanınıza başarıyla gönderildi.',
      data: insertRes.rows[0]
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/students/me/documents/:docId/download', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const result = await pool.query(
      `SELECT dosya_adi, mime_type, dosya_icerik
       FROM ogrenci_belgeleri
       WHERE id = $1 AND ogrenci_no = $2 AND silindi_mi = FALSE`,
      [docId, studentNo]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı.' });
    }
    const doc = result.rows[0];
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    const safeName = sanitizeDownloadFilename(doc.dosya_adi);
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(safeName)}`);
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'DOCUMENT_DOWNLOADED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'DOCUMENT',
        hedef_id: String(docId),
        mesaj: `${studentNo} numaralı öğrenci kendi belgesini (#${docId}) indirdi.`,
        http_durum: 200,
        detay: { dosya_adi: doc.dosya_adi }
      },
      req
    );
    return res.send(doc.dosya_icerik);
  } catch (error) {
    return next(error);
  }
});

router.delete('/api/v1/students/me/documents/:docId', authenticateToken, async (req, res, next) => {
  if (req.user.rol !== 'OGRENCI') {
    return res.status(403).json({
      success: false,
      error: 'Bu uç noktaya yalnızca Öğrenciler erişebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const studentNo = req.user.ogrenci_no || req.user.referans_id;
    const deleter = req.user.eposta || req.user.username || studentNo;

    const existingRes = await pool.query(
      `SELECT b.id, b.duyuru_id, d.baslangic_tarihi, d.bitis_tarihi, d.silindi_mi AS duyuru_silindi_mi
       FROM ogrenci_belgeleri b
       LEFT JOIN belge_duyurulari d ON d.id = b.duyuru_id
       WHERE b.id = $1 AND b.ogrenci_no = $2 AND b.silindi_mi = FALSE`,
      [docId, studentNo]
    );
    if (existingRes.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı.' });
    }
    const existing = existingRes.rows[0];
    if (existing.duyuru_id) {
      if (existing.duyuru_silindi_mi) {
        return res.status(400).json({
          success: false,
          error: 'Bu belge duyurusu kaldırıldığı için işlem yapılamaz.'
        });
      }
      const windowState = getAnnouncementWindowState(existing);
      if (windowState !== 'ACTIVE') {
        return res.status(400).json({
          success: false,
          error: 'Bu belge duyurusunun yükleme tarihleri dışında belge silinemez.'
        });
      }
    }

    await pool.query(
      `UPDATE ogrenci_belgeleri
       SET silindi_mi = TRUE,
           silinme_tarihi = CURRENT_TIMESTAMP,
           silen_eposta = $3
       WHERE id = $1 AND ogrenci_no = $2 AND silindi_mi = FALSE
       RETURNING id`,
      [docId, studentNo, deleter]
    );
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'DOCUMENT_DELETED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'DOCUMENT',
        hedef_id: String(docId),
        mesaj: `${studentNo} numaralı öğrenci belgesini (#${docId}) sildi.`,
        http_durum: 200
      },
      req
    );
    return res.status(200).json({ success: true, message: 'Belge silindi.' });
  } catch (error) {
    return next(error);
  }
});

// --- Danışman: Öğrenci Belgeleri ---
router.get('/api/v1/advisors/me/documents', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const advisorKey = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);

    const result = await pool.query(
      `SELECT id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta, belge_turu, aciklama,
              dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi
       FROM ogrenci_belgeleri
       WHERE (danisman_eposta = $1 OR ogrenci_no = ANY($2::varchar[]))
         AND silindi_mi = FALSE
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [advisorKey, studentNos]
    );
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/api/v1/advisors/me/documents/:docId/download', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerine yalnızca Akademik Danışmanlar erişebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const advisorKey = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);

    const result = await pool.query(
      `SELECT dosya_adi, mime_type, dosya_icerik
       FROM ogrenci_belgeleri
       WHERE id = $1
         AND (danisman_eposta = $2 OR ogrenci_no = ANY($3::varchar[]))
         AND silindi_mi = FALSE`,
      [docId, advisorKey, studentNos]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı veya erişim yetkiniz yok.' });
    }
    const doc = result.rows[0];
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    const safeName = sanitizeDownloadFilename(doc.dosya_adi);
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(safeName)}`);
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'DOCUMENT_DOWNLOADED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'DOCUMENT',
        hedef_id: String(docId),
        mesaj: `Danışman öğrenci belgesini (#${docId}) indirdi.`,
        http_durum: 200,
        detay: { dosya_adi: doc.dosya_adi }
      },
      req
    );
    return res.send(doc.dosya_icerik);
  } catch (error) {
    return next(error);
  }
});

router.delete('/api/v1/advisors/me/documents/:docId', authenticateToken, async (req, res, next) => {
  if (!isAdvisorUser(req.user)) {
    return res.status(403).json({
      success: false,
      error: 'Öğrenci belgelerini yalnızca Akademik Danışmanlar silebilir.'
    });
  }

  try {
    const docId = parseDocumentId(req.params.docId);
    const advisorKey = String(req.user.eposta || req.user.referans_id || '').trim().toLocaleLowerCase('en-US');
    const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
    const studentNos = (advisor.ogrenciler || []).map((s) => s.ogrenci_no);

    const result = await pool.query(
      `UPDATE ogrenci_belgeleri
       SET silindi_mi = TRUE,
           silinme_tarihi = CURRENT_TIMESTAMP,
           silen_eposta = $2
       WHERE id = $1
         AND (danisman_eposta = $2 OR ogrenci_no = ANY($3::varchar[]))
         AND silindi_mi = FALSE
       RETURNING id`,
      [docId, advisorKey, studentNos]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: 'Belge bulunamadı veya erişim yetkiniz yok.' });
    }
    recordAuditEvent(
      {
        seviye: AUDIT_LEVELS.INFO,
        kategori: AUDIT_CATEGORIES.DOCUMENT,
        eylem: 'DOCUMENT_DELETED',
        durum: AUDIT_STATUSES.BASARILI,
        hedef_tipi: 'DOCUMENT',
        hedef_id: String(docId),
        mesaj: `Danışman öğrenci belgesini (#${docId}) sildi.`,
        http_durum: 200
      },
      req
    );
    return res.status(200).json({ success: true, message: 'Belge silindi.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
