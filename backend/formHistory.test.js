const { pool } = require('./db/pool');
const {
  DAILY_FORM_UPDATE_LIMIT,
  EDIT_COALESCE_WINDOW_MINUTES,
  diffStudentFormData,
  partitionChangesForCoalescing,
  applyStudentFormChangesWithPolicy,
  groupHistoryRowsByField
} = require('./services/formHistoryService');

describe('formHistoryService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('varsayılan politika değerleri günde 5 güncelleme ve 15 dakika birleştirme penceresidir', () => {
    expect(DAILY_FORM_UPDATE_LIMIT).toBe(5);
    expect(EDIT_COALESCE_WINDOW_MINUTES).toBe(15);
  });

  it('ilk doldurma sırasında (önceki kayıt yokken veya KVKK onaylanmamışken) değişiklik kaydı üretmez', () => {
    expect(diffStudentFormData(null, { cep_tel: '532 111 22 33', kvkk_onay: 'EVET' })).toEqual([]);
    expect(
      diffStudentFormData(
        { cep_tel: '532 000 00 00', kvkk_onay: 'HAYIR' },
        { cep_tel: '532 111 22 33', kvkk_onay: 'EVET' }
      )
    ).toEqual([]);
  });

  it('KVKK onaylandıktan sonraki güncellemelerde yalnızca gerçekten değişen alanları tespit eder', () => {
    const previous = {
      kvkk_onay: 'EVET',
      kvkk_onay_tarihi: '2026-10-01T10:00:00Z',
      cep_tel: '532 111 22 33',
      adres: 'Selçuklu / Konya',
      aile_aylik_gelir: 20000,
      burslar: [{ kurum: 'KYK', miktar: 3000 }],
      toplam_kardes_sayisi: 1
    };
    const next = {
      kvkk_onay: 'EVET',
      kvkk_onay_tarihi: '2026-12-18T20:00:00Z',
      cep_tel: '534 979 78 74',
      adres: '  Selçuklu / Konya  ',
      aile_aylik_gelir: 25000,
      burslar: [{ kurum: 'KYK', miktar: 3500 }],
      toplam_kardes_sayisi: 2
    };

    const changes = diffStudentFormData(previous, next);
    expect(changes).toEqual([
      { alan_adi: 'cep_tel', eski_deger: '532 111 22 33', yeni_deger: '534 979 78 74' },
      { alan_adi: 'aile_aylik_gelir', eski_deger: 20000, yeni_deger: 25000 },
      {
        alan_adi: 'burslar',
        eski_deger: [{ kurum: 'KYK', miktar: 3000 }],
        yeni_deger: [{ kurum: 'KYK', miktar: 3500 }]
      }
    ]);
  });

  it('15 dakikalık pencerede aynı alan düzeltmesini birleştirir, eski değere dönüldüyse kaydı siler', () => {
    const recentRows = [
      { id: 10, alan_adi: 'cep_tel', eski_deger: '532 111 22 33', yeni_deger: '532 999 00 00' },
      { id: 11, alan_adi: 'adres', eski_deger: 'Konya', yeni_deger: 'Ankara' }
    ];
    const incomingChanges = [
      { alan_adi: 'cep_tel', eski_deger: '532 999 00 00', yeni_deger: '532 999 88 77' },
      { alan_adi: 'adres', eski_deger: 'Ankara', yeni_deger: 'Konya' },
      { alan_adi: 'eposta', eski_deger: 'a@b.com', yeni_deger: 'c@d.com' }
    ];

    const result = partitionChangesForCoalescing(incomingChanges, recentRows);
    expect(result.coalescedUpdates).toEqual([
      { id: 10, alan_adi: 'cep_tel', yeni_deger: '532 999 88 77' }
    ]);
    expect(result.revertedIds).toEqual([11]);
    expect(result.freshChanges).toEqual([
      { alan_adi: 'eposta', eski_deger: 'a@b.com', yeni_deger: 'c@d.com' }
    ]);
  });

  it('günlük 5 sınırına ulaşıldığında yeni değişiklikleri engeller', async () => {
    const querySpy = jest.spyOn(pool, 'query')
      .mockResolvedValueOnce({ rows: [] }) // son 15 dk kaydı yok
      .mockResolvedValueOnce({ rows: [{ count: 5 }] }); // bugün 5 işlem yapılmış

    const result = await applyStudentFormChangesWithPolicy(
      '202633001',
      [{ alan_adi: 'cep_tel', eski_deger: '111', yeni_deger: '222' }],
      '202633001@ogr.selcuk.edu.tr'
    );

    expect(result).toEqual({
      allowed: false,
      limit: 5,
      usedToday: 5
    });
    expect(querySpy).toHaveBeenCalledTimes(2);
  });

  it('günlük sınır dolmuş olsa bile 15 dakika içindeki yazım hatası düzeltmesine izin verir ve kota yakmaz', async () => {
    const querySpy = jest.spyOn(pool, 'query')
      .mockResolvedValueOnce({
        rows: [{ id: 42, alan_adi: 'cep_tel', eski_deger: '111', yeni_deger: '222' }]
      })
      .mockResolvedValueOnce({ rowCount: 1 });

    const result = await applyStudentFormChangesWithPolicy(
      '202633001',
      [{ alan_adi: 'cep_tel', eski_deger: '222', yeni_deger: '223' }],
      '202633001@ogr.selcuk.edu.tr'
    );

    expect(result.allowed).toBe(true);
    expect(result.coalescedCount).toBe(1);
    expect(result.recordedCount).toBe(0);
    expect(querySpy).toHaveBeenCalledTimes(2);
    expect(querySpy.mock.calls[1][0]).toContain('UPDATE ogrenci_form_degisiklikleri');
  });

  it('geçmiş satırlarını alan adına göre gruplar', () => {
    const grouped = groupHistoryRowsByField([
      { id: 2, alan_adi: 'cep_tel', eski_deger: '222', yeni_deger: '333', degistirme_tarihi: '2026-12-18T12:00:00Z' },
      { id: 1, alan_adi: 'cep_tel', eski_deger: '111', yeni_deger: '222', degistirme_tarihi: '2026-12-10T12:00:00Z' },
      { id: 3, alan_adi: 'adres', eski_deger: 'A', yeni_deger: 'B', degistirme_tarihi: '2026-12-15T12:00:00Z' }
    ]);

    expect(grouped.cep_tel).toHaveLength(2);
    expect(grouped.cep_tel[0].yeni_deger).toBe('333');
    expect(grouped.adres).toHaveLength(1);
  });
});
