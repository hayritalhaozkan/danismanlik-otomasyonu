const crypto = require('crypto');
const { pool } = require('../db/pool');
const { logger } = require('./logger');

const historyLogger = logger.child({ module: 'form-history' });

const DAILY_FORM_UPDATE_LIMIT = Math.max(
  1,
  Number.parseInt(process.env.FORM_DAILY_UPDATE_LIMIT || '5', 10) || 5
);
const EDIT_COALESCE_WINDOW_MINUTES = Math.max(
  1,
  Number.parseInt(process.env.FORM_EDIT_COALESCE_MINUTES || '15', 10) || 15
);

const IGNORED_HISTORY_FIELDS = new Set([
  'kvkk_onay',
  'kvkk_onay_tarihi',
  'toplam_kardes_sayisi'
]);

function normalizeComparableValue(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  if (Array.isArray(value)) {
    return value
      .filter((item) => item && typeof item === 'object')
      .map((item) => ({
        kurum: typeof item.kurum === 'string' ? item.kurum.trim() : '',
        miktar: Number.isFinite(Number(item.miktar)) ? Number(item.miktar) : 0
      }));
  }
  return value;
}

function areFormValuesEqual(prevValue, nextValue) {
  const normPrev = normalizeComparableValue(prevValue);
  const normNext = normalizeComparableValue(nextValue);

  if (Array.isArray(normPrev) || Array.isArray(normNext)) {
    return JSON.stringify(Array.isArray(normPrev) ? normPrev : [])
      === JSON.stringify(Array.isArray(normNext) ? normNext : []);
  }

  return normPrev === normNext;
}

/**
 * Öğrenci KVKK onayını daha önce vermişse (ilk doldurma tamamlandıysa),
 * önceki form verisi ile yeni form verisi arasındaki alan farklarını döner.
 */
function diffStudentFormData(previousFormData, nextFormData) {
  if (!previousFormData || typeof previousFormData !== 'object') {
    return [];
  }
  // İlk doldurma KVKK onayı ile tamamlanır; henüz KVKK onaylanmamışsa değişiklik kaydı tutulmaz.
  if (previousFormData.kvkk_onay !== 'EVET') {
    return [];
  }
  if (!nextFormData || typeof nextFormData !== 'object') {
    return [];
  }

  const changes = [];
  for (const [field, nextVal] of Object.entries(nextFormData)) {
    if (IGNORED_HISTORY_FIELDS.has(field)) continue;
    const prevVal = Object.hasOwn(previousFormData, field) ? previousFormData[field] : null;
    if (!areFormValuesEqual(prevVal, nextVal)) {
      changes.push({
        alan_adi: field,
        eski_deger: prevVal === undefined ? null : prevVal,
        yeni_deger: nextVal === undefined ? null : nextVal
      });
    }
  }

  return changes;
}

/**
 * 15 dakikalık düzeltme birleştirme planını hesaplar:
 * - Son 15 dakika içinde aynı alan değiştirilmişse yeni kayıt açılmaz:
 *   - Değer ilk eski değere geri döndüyse geçici kayıt silinir (revertedIds)
 *   - Farklı bir değere düzeltildiyse mevcut kaydın yeni_deger'i güncellenir (coalescedUpdates)
 * - Son 15 dakikada kaydı olmayan alanlar freshChanges olarak yeni işlem kotası tüketir.
 */
function partitionChangesForCoalescing(changes, recentRows) {
  const latestByField = new Map();
  for (const row of recentRows || []) {
    if (row.alan_adi && !latestByField.has(row.alan_adi)) {
      latestByField.set(row.alan_adi, row);
    }
  }

  const coalescedUpdates = [];
  const revertedIds = [];
  const freshChanges = [];

  for (const change of changes || []) {
    const recent = latestByField.get(change.alan_adi);
    if (recent) {
      if (areFormValuesEqual(recent.eski_deger, change.yeni_deger)) {
        revertedIds.push(recent.id);
      } else {
        coalescedUpdates.push({
          id: recent.id,
          alan_adi: change.alan_adi,
          yeni_deger: change.yeni_deger ?? null
        });
      }
    } else {
      freshChanges.push(change);
    }
  }

  return { coalescedUpdates, revertedIds, freshChanges };
}

/**
 * Günlük güncelleme kotasını (varsayılan 5) ve 15 dakikalık düzeltme birleştirmeyi
 * uygulayarak form değişikliklerini kaydeder.
 */
async function applyStudentFormChangesWithPolicy(
  ogrenciNo,
  changes,
  degistirenId = '',
  {
    dailyLimit = DAILY_FORM_UPDATE_LIMIT,
    coalesceMinutes = EDIT_COALESCE_WINDOW_MINUTES
  } = {}
) {
  if (!ogrenciNo || !Array.isArray(changes) || changes.length === 0) {
    return {
      allowed: true,
      recordedCount: 0,
      coalescedCount: 0,
      revertedCount: 0,
      limit: dailyLimit
    };
  }

  const normalizedNo = String(ogrenciNo).trim();
  const actorId = String(degistirenId || normalizedNo).trim();

  // 1. Son 15 dakikadaki değişiklikleri çek (düzeltme birleştirme için)
  const recentRes = await pool.query(
    `SELECT id, alan_adi, eski_deger, yeni_deger, degistirme_tarihi
     FROM ogrenci_form_degisiklikleri
     WHERE ogrenci_no = $1
       AND degistirme_tarihi >= CURRENT_TIMESTAMP - ($2::int * INTERVAL '1 minute')
     ORDER BY degistirme_tarihi DESC, id DESC`,
    [normalizedNo, coalesceMinutes]
  );

  const { coalescedUpdates, revertedIds, freshChanges } = partitionChangesForCoalescing(
    changes,
    recentRes.rows
  );

  // 2. Yalnızca yeni (15 dk dışındaki) alan değişiklikleri günlük kotayı kontrol eder
  let usedToday = 0;
  if (freshChanges.length > 0) {
    const countRes = await pool.query(
      `SELECT COUNT(DISTINCT COALESCE(islem_id, id::text))::int AS count
       FROM ogrenci_form_degisiklikleri
       WHERE ogrenci_no = $1
         AND degistirme_tarihi >= date_trunc('day', CURRENT_TIMESTAMP)`,
      [normalizedNo]
    );
    usedToday = Number(countRes.rows[0]?.count || 0);
    if (usedToday >= dailyLimit) {
      return {
        allowed: false,
        limit: dailyLimit,
        usedToday
      };
    }
  }

  // 3. 15 dk içinde eski değerine döndürülen geçici kayıtları temizle
  if (revertedIds.length > 0) {
    await pool.query(
      'DELETE FROM ogrenci_form_degisiklikleri WHERE id = ANY($1::bigint[])',
      [revertedIds]
    );
  }

  // 4. 15 dk içinde tekrar düzeltilen alanları mevcut satırda birleştir
  for (const upd of coalescedUpdates) {
    await pool.query(
      `UPDATE ogrenci_form_degisiklikleri
       SET yeni_deger = $2::jsonb,
           degistirme_tarihi = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [upd.id, JSON.stringify(upd.yeni_deger)]
    );
  }

  // 5. Yeni değişiklikleri tek bir islem_id ile kaydet
  if (freshChanges.length > 0) {
    const batchId = crypto.randomUUID();
    const alanlar = freshChanges.map((c) => c.alan_adi);
    const eskiDegerler = freshChanges.map((c) => JSON.stringify(c.eski_deger ?? null));
    const yeniDegerler = freshChanges.map((c) => JSON.stringify(c.yeni_deger ?? null));

    await pool.query(
      `INSERT INTO ogrenci_form_degisiklikleri (ogrenci_no, alan_adi, eski_deger, yeni_deger, degistiren_id, islem_id)
       SELECT $1, t.alan_adi, t.eski_deger::jsonb, t.yeni_deger::jsonb, $5, $6
       FROM UNNEST($2::varchar[], $3::text[], $4::text[]) AS t(alan_adi, eski_deger, yeni_deger)`,
      [normalizedNo, alanlar, eskiDegerler, yeniDegerler, actorId, batchId]
    );
  }

  return {
    allowed: true,
    recordedCount: freshChanges.length,
    coalescedCount: coalescedUpdates.length,
    revertedCount: revertedIds.length,
    limit: dailyLimit,
    usedToday: freshChanges.length > 0 ? usedToday + 1 : usedToday
  };
}

function groupHistoryRowsByField(rows) {
  const grouped = {};
  for (const row of rows || []) {
    const field = row.alan_adi;
    if (!field) continue;
    if (!grouped[field]) grouped[field] = [];
    grouped[field].push({
      id: row.id,
      alan_adi: field,
      eski_deger: row.eski_deger,
      yeni_deger: row.yeni_deger,
      degistirme_tarihi: row.degistirme_tarihi
    });
  }
  return grouped;
}

async function getStudentFormHistory(ogrenciNo) {
  if (!ogrenciNo) return {};
  try {
    const res = await pool.query(
      `SELECT id, ogrenci_no, alan_adi, eski_deger, yeni_deger, degistirme_tarihi
       FROM ogrenci_form_degisiklikleri
       WHERE ogrenci_no = $1
       ORDER BY degistirme_tarihi DESC, id DESC`,
      [String(ogrenciNo).trim()]
    );
    return groupHistoryRowsByField(res.rows);
  } catch (error) {
    historyLogger.warn('Öğrenci form değişiklik geçmişi alınamadı', { ogrenciNo, error });
    return {};
  }
}

async function getStudentsFormHistoryMap(ogrenciNos) {
  const map = new Map();
  if (!Array.isArray(ogrenciNos) || ogrenciNos.length === 0) {
    return map;
  }
  try {
    const res = await pool.query(
      `SELECT id, ogrenci_no, alan_adi, eski_deger, yeni_deger, degistirme_tarihi
       FROM ogrenci_form_degisiklikleri
       WHERE ogrenci_no = ANY($1::varchar[])
       ORDER BY degistirme_tarihi DESC, id DESC`,
      [ogrenciNos]
    );
    const rowsByStudent = new Map();
    for (const row of res.rows) {
      if (!rowsByStudent.has(row.ogrenci_no)) {
        rowsByStudent.set(row.ogrenci_no, []);
      }
      rowsByStudent.get(row.ogrenci_no).push(row);
    }
    for (const [no, rows] of rowsByStudent.entries()) {
      map.set(no, groupHistoryRowsByField(rows));
    }
  } catch (error) {
    historyLogger.warn('Toplu form değişiklik geçmişi alınamadı', { count: ogrenciNos.length, error });
  }
  return map;
}

module.exports = {
  DAILY_FORM_UPDATE_LIMIT,
  EDIT_COALESCE_WINDOW_MINUTES,
  IGNORED_HISTORY_FIELDS,
  normalizeComparableValue,
  areFormValuesEqual,
  diffStudentFormData,
  partitionChangesForCoalescing,
  applyStudentFormChangesWithPolicy,
  groupHistoryRowsByField,
  getStudentFormHistory,
  getStudentsFormHistoryMap
};
