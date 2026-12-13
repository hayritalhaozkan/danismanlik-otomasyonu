import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOfficeHoursPrintHtml,
  sortOfficeHours,
  validateOfficeHoursSlots
} from './officeHoursExport.js';

test('validateOfficeHoursSlots accepts non-overlapping valid slots', () => {
  assert.equal(
    validateOfficeHoursSlots([
      { gun: 'PAZARTESI', baslangic_saati: '10:00', bitis_saati: '12:00', yer: 'M1-204' },
      { gun: 'PAZARTESI', baslangic_saati: '12:00', bitis_saati: '13:30', yer: 'M1-204' },
      { gun: 'CARSAMBA', baslangic_saati: '14:00', bitis_saati: '16:00', yer: 'Online' }
    ]),
    null
  );
});

test('validateOfficeHoursSlots rejects inverted times and same-day overlaps', () => {
  assert.match(
    validateOfficeHoursSlots([
      { gun: 'SALI', baslangic_saati: '14:00', bitis_saati: '13:00' }
    ]),
    /bitiş saati başlangıç saatinden sonra/
  );

  assert.match(
    validateOfficeHoursSlots([
      { gun: 'CUMA', baslangic_saati: '10:00', bitis_saati: '12:00' },
      { gun: 'CUMA', baslangic_saati: '11:30', bitis_saati: '13:00' }
    ]),
    /Cuma günü için 11:30-13:00 ile 10:00-12:00 saatleri çakışıyor/
  );
});

test('sortOfficeHours orders by weekday and start time', () => {
  const sorted = sortOfficeHours([
    { gun: 'CUMA', baslangic_saati: '09:00', bitis_saati: '10:00' },
    { gun: 'PAZARTESI', baslangic_saati: '14:00', bitis_saati: '15:00' },
    { gun: 'PAZARTESI', baslangic_saati: '10:00', bitis_saati: '11:00' }
  ]);
  assert.deepEqual(
    sorted.map((s) => `${s.gun}-${s.baslangic_saati}`),
    ['PAZARTESI-10:00', 'PAZARTESI-14:00', 'CUMA-09:00']
  );
});

test('buildOfficeHoursPrintHtml escapes HTML and renders Turkish day labels', () => {
  const html = buildOfficeHoursPrintHtml({
    title: 'Bölüm Görüşme Saatleri',
    subtitle: 'Bilgisayar Mühendisliği',
    rows: [
      {
        danisman_ad_soyad: 'Prof. Dr. Onur Ekinci',
        danisman_eposta: 'oekinci@selcuk.edu.tr',
        gun: 'CARSAMBA',
        baslangic_saati: '13:30',
        bitis_saati: '15:30',
        aciklama: '<Randevusuz>'
      }
    ],
    printedDate: '13.12.2026'
  });
  assert.ok(html.includes('Çarşamba'));
  assert.ok(html.includes('13:30 – 15:30'));
  assert.ok(html.includes('&lt;Randevusuz&gt;'));
  assert.ok(!html.includes('<Randevusuz>'));
});
