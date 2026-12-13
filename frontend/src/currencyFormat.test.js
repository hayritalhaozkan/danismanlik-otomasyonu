import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCurrencyDisplay,
  formatCurrencyInput,
  parseCurrencyAmount,
  validateCurrencyFields
} from './currencyFormat.js';

test('formatCurrencyInput adds Turkish dot thousand separators', () => {
  assert.equal(formatCurrencyInput(''), '');
  assert.equal(formatCurrencyInput(0), '');
  assert.equal(formatCurrencyInput('0'), '');
  assert.equal(formatCurrencyInput(500), '500');
  assert.equal(formatCurrencyInput(3000), '3.000');
  assert.equal(formatCurrencyInput('18500'), '18.500');
  assert.equal(formatCurrencyInput('125.000'), '125.000');
  assert.equal(formatCurrencyInput(1500000), '1.500.000');
});

test('parseCurrencyAmount strips dots, letters, and leading zeros', () => {
  assert.equal(parseCurrencyAmount(''), '');
  assert.equal(parseCurrencyAmount('000'), '');
  assert.equal(parseCurrencyAmount('3.000'), 3000);
  assert.equal(parseCurrencyAmount('22.104 TL'), 22104);
  assert.equal(parseCurrencyAmount('0500'), 500);
  assert.equal(parseCurrencyAmount('123456789012', 9), 123456789);
});

test('formatCurrencyDisplay always shows 0 or dot-grouped integer', () => {
  assert.equal(formatCurrencyDisplay(0), '0');
  assert.equal(formatCurrencyDisplay(''), '0');
  assert.equal(formatCurrencyDisplay(null), '0');
  assert.equal(formatCurrencyDisplay(4200), '4.200');
  assert.equal(formatCurrencyDisplay('97000'), '97.000');
});

test('validateCurrencyFields enforces positive amounts when EVET is selected', () => {
  assert.equal(
    validateCurrencyFields({
      ogrenim_kredisi_aliyor_mu: 'EVET',
      ogrenim_kredisi_miktari: 0
    }),
    'Öğrenim kredisi alıyorsanız geçerli bir aylık kredi tutarı (TL) giriniz.'
  );

  assert.equal(
    validateCurrencyFields({
      calisiyor_musunuz: 'EVET',
      calisma_gelir_miktari: ''
    }),
    'Çalışıyorsanız geçerli bir aylık çalışma geliri (TL) giriniz.'
  );

  assert.equal(
    validateCurrencyFields({
      burs_aliyor_mu: 'EVET',
      burslar: [],
      burs_miktari: 0
    }),
    'Burs alıyorsanız en az bir geçerli burs tutarı (TL) giriniz.'
  );

  assert.equal(
    validateCurrencyFields({
      anne_aylik_gelir: -500
    }),
    'Anne aylık geliri geçerli, sıfır veya pozitif bir tam sayı olmalıdır.'
  );

  assert.equal(
    validateCurrencyFields({
      anne_aylik_gelir: 18500,
      baba_aylik_gelir: 24000,
      aile_aylik_gelir: 42500,
      burs_aliyor_mu: 'EVET',
      burslar: [{ kurum: 'KYK Bursu', miktar: 3000 }],
      burs_miktari: 3000,
      ogrenim_kredisi_aliyor_mu: 'EVET',
      ogrenim_kredisi_miktari: 3000,
      calisiyor_musunuz: 'EVET',
      calisma_gelir_miktari: 12000
    }),
    null
  );
});
