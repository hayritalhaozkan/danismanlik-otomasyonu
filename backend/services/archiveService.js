const { pool } = require('../db/pool');
const { universityApi } = require('./universityClient');
const { editableFormData } = require('./studentFormService');
const { getStudentFormHistory } = require('./formHistoryService');
const { buildZipBuffer } = require('../zipBuilder');
const { logger } = require('./logger');
const {
  AUDIT_CATEGORIES,
  AUDIT_LEVELS,
  AUDIT_STATUSES,
  recordAuditEvent
} = require('./auditService');

const archiveLogger = logger.child({ module: 'archive' });

const INACTIVE_STATUS_KEYWORDS = ['MEZUN', 'KAYIT SİL', 'KAYDI SİL', 'İLİŞİK KES', 'PASİF', 'TERK', 'AYRIL'];

function normalizeEmail(value) {
  return String(value || '').trim().toLocaleLowerCase('en-US');
}

function isInactiveStudentStatus(status) {
  const upper = String(status || '').trim().toLocaleUpperCase('tr-TR');
  if (!upper) return false;
  return INACTIVE_STATUS_KEYWORDS.some((keyword) => upper.includes(keyword));
}

function buildStudentSnapshotRow(student, advisorContext = {}) {
  const ogrenciNo = String(student?.ogrenci_no || '').trim();
  const adSoyad = String(
    student?.ad_soyad || `${student?.ad || ''} ${student?.soyad || ''}`.trim()
  ).trim();
  const fakulte = String(student?.fakulte || advisorContext.fakulte || '').trim();
  const bolum = String(student?.bolum || advisorContext.bolum || '').trim();
  const birimkod = String(student?.birimkod || advisorContext.birimkod || '').trim();
  const sinifNum = Number(student?.sinif);
  const sinif = Number.isInteger(sinifNum) && sinifNum >= 0 && sinifNum <= 20 ? sinifNum : null;
  const ganoNum = Number(student?.gano);
  const gano = Number.isFinite(ganoNum) && ganoNum >= 0 && ganoNum <= 4 ? Number(ganoNum.toFixed(2)) : null;
  const ogrenimDurumu = String(student?.ogrenim_durumu || '').trim();
  const danismanEposta = normalizeEmail(
    student?.danisman_eposta || advisorContext.eposta || ''
  );
  const danismanAdSoyad = String(
    student?.danisman || advisorContext.ad_soyad || advisorContext.unvan_ad_soyad || ''
  ).trim();

  return {
    ogrenci_no: ogrenciNo,
    ad_soyad: adSoyad,
    fakulte,
    bolum,
    birimkod,
    sinif,
    gano,
    ogrenim_durumu: ogrenimDurumu,
    danisman_eposta: danismanEposta,
    danisman_ad_soyad: danismanAdSoyad,
    obs_snapshot: student || {}
  };
}

async function runWithConcurrency(items, limit, worker) {
  const results = [];
  let index = 0;

  async function next() {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

/**
 * Danışman öğrenci listesi çekildiğinde:
 * 1) Gelen aktif öğrencilerin son ÖBS özetini tek sorguda günceller.
 * 2) Daha önce OTOMATİK arşive düşmüş ama API'den geri gelen öğrencileri otomatik aktifleştirir.
 * 3) MANUEL arşivlenmiş öğrencileri korur ve bunların numaralarını döner.
 * 4) Danışmanın listesinde artık görünmeyen öğrencileri tekil ÖBS kontrolünden geçirip
 *    gerçekten sistemden çıkmışsa otomatik arşive alır (API kesintisi/boş liste korumalı).
 */
async function syncAdvisorStudentsSnapshot(advisor) {
  const manuallyArchivedNos = new Set();
  if (!advisor || !Array.isArray(advisor.ogrenciler)) {
    return { manuallyArchivedNos, autoArchived: [], autoRestored: [] };
  }

  const advisorEmail = normalizeEmail(advisor.eposta || advisor.danisman_eposta || '');
  const incomingStudents = advisor.ogrenciler.filter((s) => s && String(s.ogrenci_no || '').trim());

  // Koruma kalkanı: API boş liste döndürdüyse (kesinti/geçici hata riski) kimseyi otomatik arşivleme.
  if (incomingStudents.length === 0) {
    if (advisorEmail) {
      const manualRes = await pool.query(
        `SELECT ogrenci_no FROM ogrenci_kayitlari
         WHERE danisman_eposta = $1 AND arsivli = TRUE AND arsiv_kaynagi = 'MANUEL'`,
        [advisorEmail]
      );
      for (const row of manualRes?.rows || []) {
        if (row.ogrenci_no) manuallyArchivedNos.add(row.ogrenci_no);
      }
    }
    return { manuallyArchivedNos, autoArchived: [], autoRestored: [] };
  }

  const rows = incomingStudents.map((student) => buildStudentSnapshotRow(student, advisor));
  const incomingNos = rows.map((r) => r.ogrenci_no);

  const upsertResult = await pool.query(
    `INSERT INTO ogrenci_kayitlari (
       ogrenci_no, ad_soyad, fakulte, bolum, birimkod,
       sinif, gano, ogrenim_durumu, danisman_eposta, danisman_ad_soyad,
       obs_snapshot, son_gorulme_tarihi, guncellenme_tarihi
     )
     SELECT * FROM unnest(
       $1::varchar[], $2::varchar[], $3::varchar[], $4::varchar[], $5::varchar[],
       $6::smallint[], $7::numeric[], $8::varchar[], $9::varchar[], $10::varchar[],
       $11::jsonb[]
     ) AS t(
       ogrenci_no, ad_soyad, fakulte, bolum, birimkod,
       sinif, gano, ogrenim_durumu, danisman_eposta, danisman_ad_soyad,
       obs_snapshot
     ),
     LATERAL (SELECT CURRENT_TIMESTAMP AS son_gorulme_tarihi, CURRENT_TIMESTAMP AS guncellenme_tarihi) ts
     ON CONFLICT (ogrenci_no) DO UPDATE SET
       ad_soyad = EXCLUDED.ad_soyad,
       fakulte = EXCLUDED.fakulte,
       bolum = EXCLUDED.bolum,
       birimkod = CASE WHEN EXCLUDED.birimkod <> '' THEN EXCLUDED.birimkod ELSE ogrenci_kayitlari.birimkod END,
       sinif = EXCLUDED.sinif,
       gano = EXCLUDED.gano,
       ogrenim_durumu = EXCLUDED.ogrenim_durumu,
       danisman_eposta = CASE WHEN EXCLUDED.danisman_eposta <> '' THEN EXCLUDED.danisman_eposta ELSE ogrenci_kayitlari.danisman_eposta END,
       danisman_ad_soyad = CASE WHEN EXCLUDED.danisman_ad_soyad <> '' THEN EXCLUDED.danisman_ad_soyad ELSE ogrenci_kayitlari.danisman_ad_soyad END,
       obs_snapshot = EXCLUDED.obs_snapshot,
       son_gorulme_tarihi = CURRENT_TIMESTAMP,
       guncellenme_tarihi = CURRENT_TIMESTAMP,
       arsivli = CASE
         WHEN ogrenci_kayitlari.arsivli = TRUE AND ogrenci_kayitlari.arsiv_kaynagi = 'OTOMATIK' THEN FALSE
         ELSE ogrenci_kayitlari.arsivli
       END,
       arsiv_kaynagi = CASE
         WHEN ogrenci_kayitlari.arsivli = TRUE AND ogrenci_kayitlari.arsiv_kaynagi = 'OTOMATIK' THEN NULL
         ELSE ogrenci_kayitlari.arsiv_kaynagi
       END,
       arsiv_nedeni = CASE
         WHEN ogrenci_kayitlari.arsivli = TRUE AND ogrenci_kayitlari.arsiv_kaynagi = 'OTOMATIK' THEN ''
         ELSE ogrenci_kayitlari.arsiv_nedeni
       END,
       arsivden_cikma_tarihi = CASE
         WHEN ogrenci_kayitlari.arsivli = TRUE AND ogrenci_kayitlari.arsiv_kaynagi = 'OTOMATIK' THEN CURRENT_TIMESTAMP
         ELSE ogrenci_kayitlari.arsivden_cikma_tarihi
       END
     RETURNING ogrenci_no, arsivli, arsiv_kaynagi`,
    [
      rows.map((r) => r.ogrenci_no),
      rows.map((r) => r.ad_soyad),
      rows.map((r) => r.fakulte),
      rows.map((r) => r.bolum),
      rows.map((r) => r.birimkod),
      rows.map((r) => r.sinif),
      rows.map((r) => r.gano),
      rows.map((r) => r.ogrenim_durumu),
      rows.map((r) => r.danisman_eposta),
      rows.map((r) => r.danisman_ad_soyad),
      rows.map((r) => JSON.stringify(r.obs_snapshot))
    ]
  );

  for (const row of upsertResult?.rows || []) {
    if (row.arsivli === true && row.arsiv_kaynagi === 'MANUEL') {
      manuallyArchivedNos.add(row.ogrenci_no);
    }
  }

  const autoArchived = [];
  if (advisorEmail) {
    const missingResult = await pool.query(
      `SELECT ogrenci_no
       FROM ogrenci_kayitlari
       WHERE danisman_eposta = $1
         AND arsivli = FALSE
         AND NOT (ogrenci_no = ANY($2::varchar[]))`,
      [advisorEmail, incomingNos]
    );
    const missingNos = (missingResult?.rows || [])
      .map((r) => r.ogrenci_no)
      .filter((no) => typeof no === 'string' && no.trim().length > 0);

    if (missingNos.length > 0) {
      await runWithConcurrency(missingNos, 5, async (missingNo) => {
        try {
          const freshStudent = await universityApi.getStudentByNumber(missingNo);
          const freshAdvisorEmail = normalizeEmail(freshStudent?.danisman_eposta || '');

          // Öğrenci başka bir danışmana aktarılmışsa arşivleme, yeni danışmanını güncelle
          if (freshAdvisorEmail && freshAdvisorEmail !== advisorEmail) {
            const snap = buildStudentSnapshotRow(freshStudent);
            await pool.query(
              `UPDATE ogrenci_kayitlari
               SET danisman_eposta = $2,
                   danisman_ad_soyad = $3,
                   obs_snapshot = $4::jsonb,
                   son_gorulme_tarihi = CURRENT_TIMESTAMP,
                   guncellenme_tarihi = CURRENT_TIMESTAMP
               WHERE ogrenci_no = $1`,
              [missingNo, snap.danisman_eposta, snap.danisman_ad_soyad, JSON.stringify(snap.obs_snapshot)]
            );
            return;
          }

          // Başka danışmana geçmediği halde danışman listesinden düştüyse otomatik arşivle
          const reason = isInactiveStudentStatus(freshStudent?.ogrenim_durumu)
            ? `Öğrenim durumu (${freshStudent.ogrenim_durumu}) nedeniyle otomatik arşivlendi.`
            : 'Danışman öğrenci listesinde artık yer almadığı için otomatik arşivlendi.';
          await pool.query(
            `UPDATE ogrenci_kayitlari
             SET arsivli = TRUE,
                 arsiv_kaynagi = 'OTOMATIK',
                 arsiv_nedeni = $2,
                 arsivleyen_eposta = NULL,
                 arsivleyen_ad_soyad = 'Sistem (Otomatik)',
                 arsivlenme_tarihi = CURRENT_TIMESTAMP,
                 guncellenme_tarihi = CURRENT_TIMESTAMP
             WHERE ogrenci_no = $1 AND arsivli = FALSE`,
            [missingNo, reason]
          );
          autoArchived.push(missingNo);
        } catch (err) {
          // Yalnızca kesin 404 (ÖBS'de artık yok) durumunda otomatik arşivle; 5xx/ağ hatalarında dokunma
          if (err && err.statusCode === 404) {
            await pool.query(
              `UPDATE ogrenci_kayitlari
               SET arsivli = TRUE,
                   arsiv_kaynagi = 'OTOMATIK',
                   arsiv_nedeni = 'Üniversite sisteminden kaldırıldığı için otomatik arşivlendi.',
                   arsivleyen_eposta = NULL,
                   arsivleyen_ad_soyad = 'Sistem (Otomatik)',
                   arsivlenme_tarihi = CURRENT_TIMESTAMP,
                   guncellenme_tarihi = CURRENT_TIMESTAMP
               WHERE ogrenci_no = $1 AND arsivli = FALSE`,
              [missingNo]
            );
            autoArchived.push(missingNo);
          }
        }
      });
    }
  }

  if (autoArchived.length > 0) {
    archiveLogger.info('Öğrenciler otomatik arşive alındı', {
      advisorEmail,
      count: autoArchived.length,
      studentNos: autoArchived
    });
    recordAuditEvent({
      seviye: AUDIT_LEVELS.INFO,
      kategori: AUDIT_CATEGORIES.ARCHIVE,
      eylem: 'STUDENT_AUTO_ARCHIVED',
      durum: AUDIT_STATUSES.BASARILI,
      aktor_id: 'system',
      aktor_ad_soyad: 'Sistem (Otomatik)',
      aktor_rol: 'SYSTEM',
      hedef_tipi: 'STUDENT_BATCH',
      hedef_id: `${autoArchived.length} öğrenci`,
      mesaj: `${autoArchived.length} öğrenci ÖBS senkronizasyonu sonucunda otomatik arşive alındı.`,
      detay: {
        danisman_eposta: advisorEmail,
        ogrenci_nolar: autoArchived
      }
    });
  }

  return { manuallyArchivedNos, autoArchived };
}

async function listArchivedStudents({ bolum = '', arsivKaynagi = '', search = '' } = {}) {
  const conditions = ['k.arsivli = TRUE'];
  const params = [];

  if (bolum && bolum !== 'ALL') {
    params.push(bolum.trim());
    conditions.push(`LOWER(k.bolum) = LOWER($${params.length})`);
  }
  if (arsivKaynagi === 'OTOMATIK' || arsivKaynagi === 'MANUEL') {
    params.push(arsivKaynagi);
    conditions.push(`k.arsiv_kaynagi = $${params.length}`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(k.ogrenci_no ILIKE $${params.length} OR k.ad_soyad ILIKE $${params.length} OR k.danisman_ad_soyad ILIKE $${params.length})`
    );
  }

  const listResult = await pool.query(
    `SELECT k.ogrenci_no, k.ad_soyad, k.fakulte, k.bolum, k.birimkod,
            k.sinif, k.gano, k.ogrenim_durumu, k.danisman_eposta, k.danisman_ad_soyad,
            k.arsivli, k.arsiv_kaynagi, k.arsiv_nedeni,
            k.arsivleyen_eposta, k.arsivleyen_ad_soyad,
            k.arsivlenme_tarihi, k.arsivden_cikma_tarihi, k.son_gorulme_tarihi,
            (f.ogrenci_no IS NOT NULL) AS form_var_mi,
            COALESCE(n.not_sayisi, 0)::int AS not_sayisi,
            COALESCE(b.belge_sayisi, 0)::int AS belge_sayisi
     FROM ogrenci_kayitlari k
     LEFT JOIN ogrenci_formlari f ON f.ogrenci_no = k.ogrenci_no
     LEFT JOIN (
       SELECT ogrenci_no, COUNT(*) AS not_sayisi
       FROM ogrenci_notlari
       GROUP BY ogrenci_no
     ) n ON n.ogrenci_no = k.ogrenci_no
     LEFT JOIN (
       SELECT ogrenci_no, COUNT(*) AS belge_sayisi
       FROM ogrenci_belgeleri
       WHERE silindi_mi = FALSE
       GROUP BY ogrenci_no
     ) b ON b.ogrenci_no = k.ogrenci_no
     WHERE ${conditions.join(' AND ')}
     ORDER BY k.arsivlenme_tarihi DESC NULLS LAST, k.ogrenci_no ASC`,
    params
  );

  const deptResult = await pool.query(
    `SELECT DISTINCT bolum
     FROM ogrenci_kayitlari
     WHERE arsivli = TRUE AND bolum <> ''
     ORDER BY bolum ASC`
  );

  return {
    students: listResult.rows,
    departments: (deptResult?.rows || []).map((r) => r.bolum)
  };
}

async function getArchivedStudentDetail(studentNo, { bolum = '' } = {}) {
  const normalizedNo = String(studentNo || '').trim();
  const params = [normalizedNo];
  let bolumCondition = '';
  if (bolum && bolum !== 'ALL') {
    params.push(bolum.trim());
    bolumCondition = `AND LOWER(k.bolum) = LOWER($${params.length})`;
  }
  const recordRes = await pool.query(
    `SELECT k.*, f.form_data
     FROM ogrenci_kayitlari k
     LEFT JOIN ogrenci_formlari f ON f.ogrenci_no = k.ogrenci_no
     WHERE k.ogrenci_no = $1 AND k.arsivli = TRUE ${bolumCondition}`,
    params
  );

  if (recordRes.rowCount === 0) {
    const error = new Error('Arşivde bu numaraya ait öğrenci kaydı bulunamadı.');
    error.statusCode = 404;
    throw error;
  }

  const row = recordRes.rows[0];
  const [notesRes, docsRes, formHistory] = await Promise.all([
    pool.query(
      `SELECT id, ogrenci_no, not_turu, icerik,
              yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
              guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
              olusturulma_tarihi, guncellenme_tarihi
       FROM ogrenci_notlari
       WHERE ogrenci_no = $1
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [normalizedNo]
    ),
    pool.query(
      `SELECT id, duyuru_id, ogrenci_no, ogrenci_ad_soyad, danisman_eposta,
              belge_turu, aciklama, dosya_adi, mime_type, dosya_boyutu, olusturulma_tarihi
       FROM ogrenci_belgeleri
       WHERE ogrenci_no = $1 AND silindi_mi = FALSE
       ORDER BY olusturulma_tarihi DESC, id DESC`,
      [normalizedNo]
    ),
    getStudentFormHistory(normalizedNo)
  ]);

  const snapshot = row.obs_snapshot && typeof row.obs_snapshot === 'object' ? row.obs_snapshot : {};
  const mergedStudent = {
    ...snapshot,
    ogrenci_no: row.ogrenci_no,
    ad_soyad: row.ad_soyad || snapshot.ad_soyad || '',
    fakulte: row.fakulte || snapshot.fakulte || '',
    bolum: row.bolum || snapshot.bolum || '',
    sinif: row.sinif ?? snapshot.sinif ?? null,
    gano: row.gano !== null && row.gano !== undefined ? Number(row.gano) : (snapshot.gano ?? null),
    ogrenim_durumu: row.ogrenim_durumu || snapshot.ogrenim_durumu || '',
    danisman: row.danisman_ad_soyad || snapshot.danisman || '',
    danisman_eposta: row.danisman_eposta || snapshot.danisman_eposta || '',
    ...editableFormData(row.form_data || {}),
    form_history: formHistory
  };

  return {
    student: mergedStudent,
    archiveMeta: {
      arsiv_kaynagi: row.arsiv_kaynagi,
      arsiv_nedeni: row.arsiv_nedeni,
      arsivleyen_eposta: row.arsivleyen_eposta,
      arsivleyen_ad_soyad: row.arsivleyen_ad_soyad,
      arsivlenme_tarihi: row.arsivlenme_tarihi,
      arsivden_cikma_tarihi: row.arsivden_cikma_tarihi,
      son_gorulme_tarihi: row.son_gorulme_tarihi
    },
    notes: notesRes.rows,
    documents: docsRes.rows,
    formHistory
  };
}

async function manualArchiveStudent(studentNo, actorUser, reason = '') {
  const normalizedNo = String(studentNo || '').trim();
  if (!normalizedNo) {
    const error = new Error('Geçerli bir öğrenci numarası gereklidir.');
    error.statusCode = 400;
    throw error;
  }

  const trimmedReason = String(reason || '').trim().slice(0, 255) || 'Bölüm Başkanı tarafından manuel arşivlendi.';
  const actorEmail = normalizeEmail(actorUser?.eposta || actorUser?.username || '');
  const actorName = String(actorUser?.ad_soyad || actorUser?.username || 'Bölüm Başkanı').trim();

  // Önce mevcut kayıt var mı bak; yoksa ÖBS'den çekip snapshot oluştur
  const existing = await pool.query(
    'SELECT ogrenci_no FROM ogrenci_kayitlari WHERE ogrenci_no = $1',
    [normalizedNo]
  );

  if (existing.rowCount === 0) {
    const obsStudent = await universityApi.getStudentByNumber(normalizedNo);
    const snap = buildStudentSnapshotRow(obsStudent);
    const insertRes = await pool.query(
      `INSERT INTO ogrenci_kayitlari (
         ogrenci_no, ad_soyad, fakulte, bolum, birimkod,
         sinif, gano, ogrenim_durumu, danisman_eposta, danisman_ad_soyad,
         obs_snapshot, arsivli, arsiv_kaynagi, arsiv_nedeni,
         arsivleyen_eposta, arsivleyen_ad_soyad, arsivlenme_tarihi
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, TRUE, 'MANUEL', $12, $13, $14, CURRENT_TIMESTAMP)
       RETURNING ogrenci_no, ad_soyad, bolum, arsivli, arsiv_kaynagi, arsiv_nedeni, arsivlenme_tarihi`,
      [
        snap.ogrenci_no, snap.ad_soyad, snap.fakulte, snap.bolum, snap.birimkod,
        snap.sinif, snap.gano, snap.ogrenim_durumu, snap.danisman_eposta, snap.danisman_ad_soyad,
        JSON.stringify(snap.obs_snapshot), trimmedReason, actorEmail, actorName
      ]
    );
    return insertRes.rows[0];
  }

  const updateRes = await pool.query(
    `UPDATE ogrenci_kayitlari
     SET arsivli = TRUE,
         arsiv_kaynagi = 'MANUEL',
         arsiv_nedeni = $2,
         arsivleyen_eposta = $3,
         arsivleyen_ad_soyad = $4,
         arsivlenme_tarihi = CURRENT_TIMESTAMP,
         guncellenme_tarihi = CURRENT_TIMESTAMP
     WHERE ogrenci_no = $1
     RETURNING ogrenci_no, ad_soyad, bolum, arsivli, arsiv_kaynagi, arsiv_nedeni, arsivlenme_tarihi`,
    [normalizedNo, trimmedReason, actorEmail, actorName]
  );
  return updateRes.rows[0];
}

async function restoreArchivedStudent(studentNo) {
  const normalizedNo = String(studentNo || '').trim();
  if (!normalizedNo) {
    const error = new Error('Geçerli bir öğrenci numarası gereklidir.');
    error.statusCode = 400;
    throw error;
  }

  const updateRes = await pool.query(
    `UPDATE ogrenci_kayitlari
     SET arsivli = FALSE,
         arsiv_kaynagi = NULL,
         arsiv_nedeni = '',
         arsivden_cikma_tarihi = CURRENT_TIMESTAMP,
         guncellenme_tarihi = CURRENT_TIMESTAMP
     WHERE ogrenci_no = $1 AND arsivli = TRUE
     RETURNING ogrenci_no, ad_soyad, bolum, arsivli, arsivden_cikma_tarihi`,
    [normalizedNo]
  );

  if (updateRes.rowCount === 0) {
    const error = new Error('Arşivde bu numaraya ait öğrenci bulunamadı.');
    error.statusCode = 404;
    throw error;
  }

  return updateRes.rows[0];
}

function csvEscape(value) {
  const text = String(value ?? '');
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

function buildCsvContent(columns, rows) {
  const header = columns.map((col) => csvEscape(col.header)).join(',');
  const lines = rows.map((row) => columns.map((col) => csvEscape(row[col.key])).join(','));
  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}

async function exportArchivedStudentsZipBuffer({ bolum = '', search = '' } = {}) {
  const conditions = ['k.arsivli = TRUE'];
  const params = [];

  if (bolum && bolum !== 'ALL') {
    params.push(bolum.trim());
    conditions.push(`LOWER(k.bolum) = LOWER($${params.length})`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(k.ogrenci_no ILIKE $${params.length} OR k.ad_soyad ILIKE $${params.length} OR k.danisman_ad_soyad ILIKE $${params.length})`
    );
  }

  const studentsRes = await pool.query(
    `SELECT k.*, f.form_data
     FROM ogrenci_kayitlari k
     LEFT JOIN ogrenci_formlari f ON f.ogrenci_no = k.ogrenci_no
     WHERE ${conditions.join(' AND ')}
     ORDER BY k.arsivlenme_tarihi DESC NULLS LAST, k.ogrenci_no ASC`,
    params
  );

  const studentNos = studentsRes.rows.map((r) => r.ogrenci_no);
  let notesRows = [];

  if (studentNos.length > 0) {
    const notesRes = await pool.query(
      `SELECT n.ogrenci_no, k.ad_soyad AS ogrenci_ad_soyad, n.not_turu, n.icerik,
              n.yazan_danisman_ad_soyad, n.yazan_danisman_sicil_no,
              n.guncelleyen_danisman_ad_soyad, n.olusturulma_tarihi
       FROM ogrenci_notlari n
       LEFT JOIN ogrenci_kayitlari k ON k.ogrenci_no = n.ogrenci_no
       WHERE n.ogrenci_no = ANY($1::varchar[])
       ORDER BY n.ogrenci_no ASC, n.olusturulma_tarihi DESC`,
      [studentNos]
    );
    notesRows = notesRes.rows;
  }

  const studentColumns = [
    { header: 'Öğrenci No', key: 'ogrenci_no' },
    { header: 'Ad Soyad', key: 'ad_soyad' },
    { header: 'Fakülte', key: 'fakulte' },
    { header: 'Bölüm', key: 'bolum' },
    { header: 'Sınıf', key: 'sinif' },
    { header: 'GANO', key: 'gano' },
    { header: 'Son Danışman', key: 'danisman_ad_soyad' },
    { header: 'Danışman E-Posta', key: 'danisman_eposta' },
    { header: 'Arşivlenme Tarihi', key: 'arsivlenme_tarihi' },
    { header: 'Arşiv Nedeni', key: 'arsiv_nedeni' },
    { header: 'T.C. Kimlik No', key: 'tc_kimlik_no' },
    { header: 'Öğretim Türü', key: 'ogretim_turu' },
    { header: 'Cep Tel', key: 'cep_tel' },
    { header: 'E-Posta', key: 'eposta' },
    { header: 'Kan Grubu', key: 'kan_grubu' },
    { header: 'Doğum Yeri', key: 'dogum_yeri' },
    { header: 'Doğum Tarihi', key: 'dogum_tarihi' },
    { header: 'İkamet Türü', key: 'ikamet_turu' },
    { header: 'Adres', key: 'adres' },
    { header: 'Aile İli', key: 'aile_ili' },
    { header: 'Aile Telefonu', key: 'aile_telefon' },
    { header: 'Aile Aylık Geliri (TL)', key: 'aile_aylik_gelir' },
    { header: 'Aile Oturduğu Ev', key: 'aile_oturdugu_ev' },
    { header: 'Toplam Kardeş Sayısı', key: 'toplam_kardes_sayisi' },
    { header: 'Burs Alıyor mu?', key: 'burs_aliyor_mu' },
    { header: 'Öğrenim Kredisi Alıyor mu?', key: 'ogrenim_kredisi_aliyor_mu' },
    { header: 'Engel Durumu', key: 'engel_durumu' },
    { header: 'Şehit/Gazi Çocuğu', key: 'sehit_gazi_cocugu' },
    { header: 'Yetiştirme Yurdu', key: 'yetistirme_yurdu' }
  ];

  const flattenedStudents = studentsRes.rows.map((row) => {
    const form = editableFormData(row.form_data || {});
    return {
      ogrenci_no: row.ogrenci_no,
      ad_soyad: row.ad_soyad,
      fakulte: row.fakulte,
      bolum: row.bolum,
      sinif: row.sinif ?? '',
      gano: row.gano ?? '',
      danisman_ad_soyad: row.danisman_ad_soyad,
      danisman_eposta: row.danisman_eposta,
      arsivlenme_tarihi: row.arsivlenme_tarihi ? new Date(row.arsivlenme_tarihi).toISOString() : '',
      arsiv_nedeni: row.arsiv_nedeni || '',
      ...form
    };
  });

  const noteColumns = [
    { header: 'Öğrenci No', key: 'ogrenci_no' },
    { header: 'Öğrenci Ad Soyad', key: 'ogrenci_ad_soyad' },
    { header: 'Not Türü', key: 'not_turu' },
    { header: 'İçerik', key: 'icerik' },
    { header: 'Yazan Danışman', key: 'yazan_danisman_ad_soyad' },
    { header: 'Son Güncelleyen', key: 'guncelleyen_danisman_ad_soyad' },
    { header: 'Oluşturulma Tarihi', key: 'olusturulma_tarihi' }
  ];

  const docColumns = [
    { header: 'Öğrenci No', key: 'ogrenci_no' },
    { header: 'Öğrenci Ad Soyad', key: 'ogrenci_ad_soyad' },
    { header: 'Belge Türü', key: 'belge_turu' },
    { header: 'Açıklama', key: 'aciklama' },
    { header: 'Dosya Adı', key: 'dosya_adi' },
    { header: 'MIME Türü', key: 'mime_type' },
    { header: 'Boyut (Byte)', key: 'dosya_boyutu' },
    { header: 'Yüklenme Tarihi', key: 'olusturulma_tarihi' }
  ];

  const notesByStudentNo = new Map();
  for (const note of notesRows) {
    const list = notesByStudentNo.get(note.ogrenci_no) || [];
    const dateStr = note.olusturulma_tarihi
      ? new Date(note.olusturulma_tarihi).toISOString().slice(0, 16).replace('T', ' ')
      : '';
    const author = note.yazan_danisman_ad_soyad || '';
    const headerPart = [dateStr, note.not_turu, author].filter(Boolean).join(' | ');
    list.push(`[${headerPart}] ${note.icerik || ''}`);
    notesByStudentNo.set(note.ogrenci_no, list);
  }

  const combinedColumns = [
    ...studentColumns,
    { header: 'Danışman Not Sayısı', key: 'not_sayisi' },
    { header: 'Danışman Notları', key: 'danisman_notlari' }
  ];

  const combinedRows = flattenedStudents.map((student) => {
    const studentNotes = notesByStudentNo.get(student.ogrenci_no) || [];
    return {
      ...student,
      not_sayisi: studentNotes.length,
      danisman_notlari: studentNotes.join('\n')
    };
  });

  const entries = [
    {
      name: 'arsiv_ogrenciler_ve_formlar.csv',
      content: Buffer.from(buildCsvContent(studentColumns, flattenedStudents), 'utf8')
    },
    {
      name: 'arsiv_danisman_notlari.csv',
      content: Buffer.from(buildCsvContent(noteColumns, notesRows), 'utf8')
    },
    {
      name: 'arsiv_tum_bilgiler_birlesik.csv',
      content: Buffer.from(buildCsvContent(combinedColumns, combinedRows), 'utf8')
    }
  ];

  return {
    zipBuffer: buildZipBuffer(entries),
    studentCount: flattenedStudents.length
  };
}

async function getArchivedStudentsForPdfExport({ bolum = '', search = '' } = {}) {
  const conditions = ['k.arsivli = TRUE'];
  const params = [];

  if (bolum && bolum !== 'ALL') {
    params.push(bolum.trim());
    conditions.push(`LOWER(k.bolum) = LOWER($${params.length})`);
  }
  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(k.ogrenci_no ILIKE $${params.length} OR k.ad_soyad ILIKE $${params.length} OR k.danisman_ad_soyad ILIKE $${params.length})`
    );
  }

  const studentsRes = await pool.query(
    `SELECT k.*, f.form_data
     FROM ogrenci_kayitlari k
     LEFT JOIN ogrenci_formlari f ON f.ogrenci_no = k.ogrenci_no
     WHERE ${conditions.join(' AND ')}
     ORDER BY k.bolum ASC, k.ogrenci_no ASC`,
    params
  );

  const studentNos = studentsRes.rows.map((r) => r.ogrenci_no);
  const notesByStudentNo = new Map();
  if (studentNos.length > 0) {
    const notesRes = await pool.query(
      `SELECT id, ogrenci_no, not_turu, icerik,
              yazan_danisman_sicil_no, yazan_danisman_ad_soyad,
              guncelleyen_danisman_sicil_no, guncelleyen_danisman_ad_soyad,
              olusturulma_tarihi, guncellenme_tarihi
       FROM ogrenci_notlari
       WHERE ogrenci_no = ANY($1::varchar[])
       ORDER BY ogrenci_no ASC, olusturulma_tarihi DESC, id DESC`,
      [studentNos]
    );
    for (const note of notesRes.rows) {
      const list = notesByStudentNo.get(note.ogrenci_no) || [];
      list.push(note);
      notesByStudentNo.set(note.ogrenci_no, list);
    }
  }

  return studentsRes.rows.map((row) => {
    const snapshot = row.obs_snapshot && typeof row.obs_snapshot === 'object' ? row.obs_snapshot : {};
    const mergedStudent = {
      ...snapshot,
      ogrenci_no: row.ogrenci_no,
      ad_soyad: row.ad_soyad || snapshot.ad_soyad || '',
      fakulte: row.fakulte || snapshot.fakulte || '',
      bolum: row.bolum || snapshot.bolum || '',
      sinif: row.sinif ?? snapshot.sinif ?? null,
      gano: row.gano !== null && row.gano !== undefined ? Number(row.gano) : (snapshot.gano ?? null),
      ogrenim_durumu: row.ogrenim_durumu || snapshot.ogrenim_durumu || '',
      danisman: row.danisman_ad_soyad || snapshot.danisman || '',
      danisman_eposta: row.danisman_eposta || snapshot.danisman_eposta || '',
      ...editableFormData(row.form_data || {})
    };
    return {
      student: mergedStudent,
      notes: notesByStudentNo.get(row.ogrenci_no) || [],
      archiveMeta: {
        arsiv_kaynagi: row.arsiv_kaynagi,
        arsiv_nedeni: row.arsiv_nedeni,
        arsivleyen_eposta: row.arsivleyen_eposta,
        arsivleyen_ad_soyad: row.arsivleyen_ad_soyad,
        arsivlenme_tarihi: row.arsivlenme_tarihi
      }
    };
  });
}

module.exports = {
  buildStudentSnapshotRow,
  isInactiveStudentStatus,
  syncAdvisorStudentsSnapshot,
  listArchivedStudents,
  getArchivedStudentDetail,
  getArchivedStudentsForPdfExport,
  exportArchivedStudentsZipBuffer,
  manualArchiveStudent,
  restoreArchivedStudent
};
