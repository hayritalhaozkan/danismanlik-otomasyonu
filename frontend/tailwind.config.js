/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        selcuk: {
          navy: '#003366',       // Ana Kurumsal Renk
          navyDark: '#002244',   // Buton Hover / Aktif
          accent: '#0088CC',     // Vurgu / İkincil Renk
          accentDark: '#0055A4', // Alternatif Vurgu
          bg: '#F8F9FA',         // Sayfa Zemin Rengi
          card: '#FFFFFF',       // Kart / Panel Yüzeyi
          text: '#333333',       // Birincil Metin Rengi
          muted: '#666666',      // İkincil / Pasif Metin Rengi
          tableHeader: '#F1F5F9' // Veri Tablosu Başlık Zemin Rengi
        }
      },
      fontFamily: {
        sans: ['Inter', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '4px',
        md: '6px',
        lg: '8px',
      }
    },
  },
  plugins: [],
}
