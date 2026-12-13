// Backend adresi koda gömülmez; ortam değişkeninden (VITE_API_BASE_URL) okunur.
// Vite bu değeri proje kökündeki .env dosyasından (vite.config.js -> envDir) veya
// sürecin ortamından alır.
const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();

if (!rawApiBaseUrl) {
  throw new Error(
    'VITE_API_BASE_URL tanımlı değil. Proje kökündeki .env dosyasına ekleyin ' +
    '(örnek için .env.example dosyasına bakın).'
  );
}

export const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, '');
