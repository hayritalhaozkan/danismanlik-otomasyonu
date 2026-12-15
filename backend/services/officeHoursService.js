const OFFICE_HOUR_DAYS = ['PAZARTESI', 'SALI', 'CARSAMBA', 'PERSEMBE', 'CUMA'];
const OFFICE_HOUR_DAY_ORDER = new Map(OFFICE_HOUR_DAYS.map((day, idx) => [day, idx]));
const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseOfficeHoursInput(rawItems) {
  if (!Array.isArray(rawItems)) {
    const error = new Error('Görüşme saatleri bir liste olarak gönderilmelidir.');
    error.statusCode = 400;
    throw error;
  }
  if (rawItems.length > 30) {
    const error = new Error('En fazla 30 görüşme saati kaydı eklenebilir.');
    error.statusCode = 400;
    throw error;
  }

  const parsed = rawItems.map((item, idx) => {
    const gun = typeof item?.gun === 'string' ? item.gun.trim().toUpperCase() : '';
    const baslangic = typeof item?.baslangic_saati === 'string' ? item.baslangic_saati.trim() : '';
    const bitis = typeof item?.bitis_saati === 'string' ? item.bitis_saati.trim() : '';
    const yer = typeof item?.yer === 'string' ? item.yer.trim().slice(0, 150) : '';
    const aciklama = typeof item?.aciklama === 'string' ? item.aciklama.trim().slice(0, 255) : '';

    if (!OFFICE_HOUR_DAY_ORDER.has(gun)) {
      const error = new Error(`${idx + 1}. satırda geçersiz gün seçimi.`);
      error.statusCode = 400;
      throw error;
    }
    if (!TIME_HH_MM_REGEX.test(baslangic) || !TIME_HH_MM_REGEX.test(bitis)) {
      const error = new Error(`${idx + 1}. satırda başlangıç ve bitiş saatleri SS:DD formatında olmalıdır.`);
      error.statusCode = 400;
      throw error;
    }
    if (baslangic >= bitis) {
      const error = new Error(`${idx + 1}. satırda bitiş saati başlangıç saatinden sonra olmalıdır.`);
      error.statusCode = 400;
      throw error;
    }

    return {
      gun,
      baslangic_saati: baslangic,
      bitis_saati: bitis,
      yer,
      aciklama
    };
  });

  // Aynı gün içinde çakışan saat kontrolü
  const byDay = new Map();
  for (const slot of parsed) {
    const list = byDay.get(slot.gun) || [];
    for (const other of list) {
      if (slot.baslangic_saati < other.bitis_saati && other.baslangic_saati < slot.bitis_saati) {
        const error = new Error(
          `Aynı günde çakışan görüşme saatleri var (${slot.baslangic_saati}-${slot.bitis_saati} ile ${other.baslangic_saati}-${other.bitis_saati}).`
        );
        error.statusCode = 400;
        throw error;
      }
    }
    list.push(slot);
    byDay.set(slot.gun, list);
  }

  return parsed.sort((a, b) => {
    const dayDiff = OFFICE_HOUR_DAY_ORDER.get(a.gun) - OFFICE_HOUR_DAY_ORDER.get(b.gun);
    return dayDiff !== 0 ? dayDiff : a.baslangic_saati.localeCompare(b.baslangic_saati);
  });
}

function sortOfficeHoursRows(rows) {
  return [...rows].sort((a, b) => {
    const dayDiff = (OFFICE_HOUR_DAY_ORDER.get(a.gun) ?? 99) - (OFFICE_HOUR_DAY_ORDER.get(b.gun) ?? 99);
    return dayDiff !== 0 ? dayDiff : String(a.baslangic_saati).localeCompare(String(b.baslangic_saati));
  });
}

module.exports = {
  OFFICE_HOUR_DAYS,
  parseOfficeHoursInput,
  sortOfficeHoursRows
};
