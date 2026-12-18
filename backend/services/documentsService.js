const ANNOUNCEMENT_TYPE_IDS = {
  NORMAL: 1,
  DOCUMENT: 2
};

const VALID_ANNOUNCEMENT_TYPE_IDS = new Set([
  ANNOUNCEMENT_TYPE_IDS.NORMAL,
  ANNOUNCEMENT_TYPE_IDS.DOCUMENT
]);

function parseAnnouncementTypeId(rawValue, fallback = ANNOUNCEMENT_TYPE_IDS.DOCUMENT) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return fallback;
  }
  const num = Number(rawValue);
  if (!VALID_ANNOUNCEMENT_TYPE_IDS.has(num)) {
    const error = new Error('Geçersiz duyuru türü seçildi (1: Duyuru, 2: Belge Duyurusu).');
    error.statusCode = 400;
    throw error;
  }
  return num;
}

const ALLOWED_DOCUMENT_TYPES = new Set([
  'TRANSKRIPT',
  'SAGLIK_ENGEL',
  'BURS_GELIR',
  'DILEKCE',
  'DIGER'
]);

const DOCUMENT_FILE_TYPE_GROUPS = {
  PDF: {
    label: 'PDF',
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf']
  },
  WORD: {
    label: 'Word (DOC/DOCX)',
    extensions: ['.doc', '.docx'],
    mimeTypes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  },
  EXCEL: {
    label: 'Excel (XLS/XLSX)',
    extensions: ['.xls', '.xlsx'],
    mimeTypes: [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
  },
  IMAGE: {
    label: 'Görsel (JPG/PNG/WEBP)',
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp']
  },
  ZIP: {
    label: 'ZIP Arşivi',
    extensions: ['.zip'],
    mimeTypes: ['application/zip', 'application/x-zip-compressed']
  }
};

const DEFAULT_ALLOWED_FILE_TYPE_KEYS = ['PDF', 'IMAGE', 'WORD'];
const ALLOWED_DOCUMENT_MIME_TYPES = new Set(
  Object.values(DOCUMENT_FILE_TYPE_GROUPS).flatMap((group) => group.mimeTypes)
);
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB

function normalizeAllowedFileTypes(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return [...DEFAULT_ALLOWED_FILE_TYPE_KEYS];
  }
  const list = Array.isArray(rawValue) ? rawValue : [];
  return [...new Set(
    list
      .map((item) => (typeof item === 'string' ? item.trim().toUpperCase() : ''))
      .filter((key) => Object.hasOwn(DOCUMENT_FILE_TYPE_GROUPS, key))
  )];
}

function getFileExtension(filename) {
  const cleaned = String(filename || '').trim().toLowerCase();
  const dotIdx = cleaned.lastIndexOf('.');
  return dotIdx > 0 ? cleaned.slice(dotIdx) : '';
}

function resolveAllowedMimeForUpload(dosyaAdi, mimeType, allowedFileTypeKeys) {
  const keys = normalizeAllowedFileTypes(allowedFileTypeKeys);
  const effectiveKeys = keys.length > 0 ? keys : DEFAULT_ALLOWED_FILE_TYPE_KEYS;
  const ext = getFileExtension(dosyaAdi);

  for (const key of effectiveKeys) {
    const group = DOCUMENT_FILE_TYPE_GROUPS[key];
    if (mimeType && group.mimeTypes.includes(mimeType)) {
      return { allowed: true, resolvedMime: mimeType };
    }
    if ((!mimeType || mimeType === 'application/octet-stream') && ext && group.extensions.includes(ext)) {
      return { allowed: true, resolvedMime: group.mimeTypes[0] };
    }
  }

  const labels = effectiveKeys.map((key) => DOCUMENT_FILE_TYPE_GROUPS[key].label).join(', ');
  return {
    allowed: false,
    error: `Bu duyuru için yalnızca şu dosya türleri yüklenebilir: ${labels}.`
  };
}

function parseDocumentId(value) {
  const docId = Number(value);
  if (!Number.isSafeInteger(docId) || docId < 1) {
    const error = new Error('Belge numarası geçersiz.');
    error.statusCode = 400;
    throw error;
  }
  return docId;
}

function parseAnnouncementId(value) {
  const annId = Number(value);
  if (!Number.isSafeInteger(annId) || annId < 1) {
    const error = new Error('Belge duyurusu numarası geçersiz.');
    error.statusCode = 400;
    throw error;
  }
  return annId;
}

function normalizeTargetStudents(rawValue) {
  if (rawValue === undefined || rawValue === null) {
    return null;
  }
  if (!Array.isArray(rawValue)) {
    const error = new Error('Hedef öğrenciler listesi geçersiz.');
    error.statusCode = 400;
    throw error;
  }
  const normalized = [...new Set(
    rawValue
      .map((item) => String(item || '').trim())
      .filter((no) => /^\d{5,20}$/.test(no))
  )];
  return normalized.length > 0 ? normalized : null;
}

function parseDocumentAnnouncementInput(body) {
  const duyuruTuruId = parseAnnouncementTypeId(body?.duyuru_turu_id, ANNOUNCEMENT_TYPE_IDS.DOCUMENT);
  const baslik = typeof body?.baslik === 'string' ? body.baslik.trim() : '';
  const aciklama = typeof body?.aciklama === 'string' ? body.aciklama.trim().slice(0, 2000) : '';
  const hedefOgrenciler = normalizeTargetStudents(body?.hedef_ogrenciler);

  if (!baslik || baslik.length > 180) {
    const error = new Error('Duyuru başlığı 1-180 karakter arasında olmalıdır.');
    error.statusCode = 400;
    throw error;
  }

  if (duyuruTuruId === ANNOUNCEMENT_TYPE_IDS.NORMAL) {
    if (!aciklama) {
      const error = new Error('Duyuru içeriği zorunludur.');
      error.statusCode = 400;
      throw error;
    }
    return {
      duyuru_turu_id: ANNOUNCEMENT_TYPE_IDS.NORMAL,
      baslik,
      aciklama,
      izinli_dosya_turleri: [],
      hedef_ogrenciler: hedefOgrenciler,
      baslangic_tarihi: null,
      bitis_tarihi: null
    };
  }

  const baslangicRaw = typeof body?.baslangic_tarihi === 'string' ? body.baslangic_tarihi.trim() : '';
  const bitisRaw = typeof body?.bitis_tarihi === 'string' ? body.bitis_tarihi.trim() : '';
  const izinliDosyaTurleri = normalizeAllowedFileTypes(body?.izinli_dosya_turleri);

  if (izinliDosyaTurleri.length === 0) {
    const error = new Error('En az bir izinli dosya türü seçilmelidir.');
    error.statusCode = 400;
    throw error;
  }
  const baslangic = new Date(baslangicRaw);
  const bitis = new Date(bitisRaw);
  if (!baslangicRaw || Number.isNaN(baslangic.getTime())) {
    const error = new Error('Geçerli bir başlangıç tarihi ve saati giriniz.');
    error.statusCode = 400;
    throw error;
  }
  if (!bitisRaw || Number.isNaN(bitis.getTime())) {
    const error = new Error('Geçerli bir bitiş tarihi ve saati giriniz.');
    error.statusCode = 400;
    throw error;
  }
  if (bitis.getTime() <= baslangic.getTime()) {
    const error = new Error('Bitiş tarihi, başlangıç tarihinden sonra olmalıdır.');
    error.statusCode = 400;
    throw error;
  }

  return {
    duyuru_turu_id: ANNOUNCEMENT_TYPE_IDS.DOCUMENT,
    baslik,
    aciklama,
    izinli_dosya_turleri: izinliDosyaTurleri,
    hedef_ogrenciler: hedefOgrenciler,
    baslangic_tarihi: baslangic.toISOString(),
    bitis_tarihi: bitis.toISOString()
  };
}

function getAnnouncementWindowState(announcement, now = new Date()) {
  const startMs = new Date(announcement.baslangic_tarihi).getTime();
  const endMs = new Date(announcement.bitis_tarihi).getTime();
  const nowMs = now.getTime();
  if (nowMs < startMs) return 'UPCOMING';
  if (nowMs > endMs) return 'EXPIRED';
  return 'ACTIVE';
}

function parseDocumentUploadPayload(body, allowedFileTypeKeys = null) {
  const belgeTuru = typeof body?.belge_turu === 'string'
    ? body.belge_turu.trim().toUpperCase()
    : 'DIGER';
  const aciklama = typeof body?.aciklama === 'string'
    ? body.aciklama.trim().slice(0, 255)
    : '';
  const dosyaAdi = typeof body?.dosya_adi === 'string'
    ? body.dosya_adi.trim().slice(0, 255)
    : '';
  const rawMimeType = typeof body?.mime_type === 'string'
    ? body.mime_type.trim().toLowerCase()
    : '';
  const rawBase64 = typeof body?.dosya_base64 === 'string'
    ? body.dosya_base64.trim()
    : '';

  if (!ALLOWED_DOCUMENT_TYPES.has(belgeTuru)) {
    const error = new Error('Geçersiz belge türü seçildi.');
    error.statusCode = 400;
    throw error;
  }
  if (!dosyaAdi) {
    const error = new Error('Dosya adı zorunludur.');
    error.statusCode = 400;
    throw error;
  }

  let mimeType = rawMimeType;
  if (allowedFileTypeKeys !== null) {
    const check = resolveAllowedMimeForUpload(dosyaAdi, rawMimeType, allowedFileTypeKeys);
    if (!check.allowed) {
      const error = new Error(check.error);
      error.statusCode = 400;
      throw error;
    }
    mimeType = check.resolvedMime;
  } else if (!ALLOWED_DOCUMENT_MIME_TYPES.has(rawMimeType)) {
    const error = new Error('Desteklenmeyen dosya türü. Yalnızca PDF, JPG, PNG, WEBP, Word, Excel veya ZIP yüklenebilir.');
    error.statusCode = 400;
    throw error;
  }

  if (!rawBase64) {
    const error = new Error('Dosya içeriği boş olamaz.');
    error.statusCode = 400;
    throw error;
  }

  const base64Payload = rawBase64.includes(',') ? rawBase64.split(',').pop() : rawBase64;
  const fileBuffer = Buffer.from(base64Payload, 'base64');
  if (!fileBuffer.length) {
    const error = new Error('Dosya içeriği okunamadı.');
    error.statusCode = 400;
    throw error;
  }
  if (fileBuffer.length > MAX_DOCUMENT_BYTES) {
    const error = new Error('Dosya boyutu en fazla 5 MB olabilir.');
    error.statusCode = 400;
    throw error;
  }

  return { belgeTuru, aciklama, dosyaAdi, mimeType, fileBuffer };
}

function sanitizeDownloadFilename(name) {
  const cleaned = String(name || 'belge')
    .replace(/[\r\n"\\]/g, '')
    .trim();
  return cleaned || 'belge';
}

module.exports = {
  ANNOUNCEMENT_TYPE_IDS,
  parseAnnouncementTypeId,
  normalizeAllowedFileTypes,
  parseDocumentId,
  parseAnnouncementId,
  parseDocumentAnnouncementInput,
  getAnnouncementWindowState,
  parseDocumentUploadPayload,
  sanitizeDownloadFilename
};
