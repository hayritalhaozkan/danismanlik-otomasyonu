export const MAX_CURRENCY_DIGITS = 9;
export const MAX_CURRENCY_AMOUNT = 999999999;

export function parseCurrencyAmount(value, maxDigits = MAX_CURRENCY_DIGITS) {
  if (value === null || value === undefined || value === '') return '';
  const digits = String(value).replace(/[^0-9]/g, '').replace(/^0+/, '').slice(0, maxDigits);
  if (!digits) return '';
  return Number(digits);
}

export function formatCurrencyInput(value) {
  if (value === null || value === undefined || value === '') return '';
  const parsed = parseCurrencyAmount(value);
  if (parsed === '' || parsed === 0) return '';
  return String(parsed).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatCurrencyDisplay(value) {
  const numeric = Number(
    typeof value === 'string' ? value.replace(/\./g, '').trim() : value
  );
  if (!Number.isFinite(numeric) || numeric <= 0) return '0';
  return String(Math.round(numeric)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

const CURRENCY_FIELD_LABELS = [
  ['anne_aylik_gelir', 'Anne aylık geliri'],
  ['baba_aylik_gelir', 'Baba aylık geliri'],
  ['aile_aylik_gelir', 'Ailenin ortalama aylık geliri'],
  ['burs_miktari', 'Burs tutarı'],
  ['ogrenim_kredisi_miktari', 'Öğrenim kredisi tutarı'],
  ['calisma_gelir_miktari', 'Çalışma geliri']
];

export function validateCurrencyFields(formData) {
  if (!formData) return null;

  for (const [field, label] of CURRENCY_FIELD_LABELS) {
    const raw = formData[field];
    if (raw === '' || raw === null || raw === undefined) continue;
    const num = Number(raw);
    if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
      return `${label} geçerli, sıfır veya pozitif bir tam sayı olmalıdır.`;
    }
    if (num > MAX_CURRENCY_AMOUNT) {
      return `${label} en fazla ${formatCurrencyDisplay(MAX_CURRENCY_AMOUNT)} TL olabilir.`;
    }
  }

  if (formData.burs_aliyor_mu === 'EVET') {
    const burslar = Array.isArray(formData.burslar) ? formData.burslar : [];
    const totalFromList = burslar.reduce((sum, item) => sum + (Number(item?.miktar) || 0), 0);
    const total = totalFromList > 0 ? totalFromList : (Number(formData.burs_miktari) || 0);
    if (total <= 0) {
      return 'Burs alıyorsanız en az bir geçerli burs tutarı (TL) giriniz.';
    }
  }

  if (formData.ogrenim_kredisi_aliyor_mu === 'EVET') {
    const kredi = Number(formData.ogrenim_kredisi_miktari) || 0;
    if (kredi <= 0) {
      return 'Öğrenim kredisi alıyorsanız geçerli bir aylık kredi tutarı (TL) giriniz.';
    }
  }

  if (formData.calisiyor_musunuz === 'EVET') {
    const calisma = Number(formData.calisma_gelir_miktari) || 0;
    if (calisma <= 0) {
      return 'Çalışıyorsanız geçerli bir aylık çalışma geliri (TL) giriniz.';
    }
  }

  return null;
}
