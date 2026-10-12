---
name: selcuk-tasarim-sistemi
description: Selçuk Üniversitesi Bilgisayar Mühendisliği projeleri için kurumsal renk paleti, tipografi ve UI tasarım kurallarını sağlar. Frontend (React, Vue, HTML/CSS) kodu üretirken kullanılmalıdır.
---
# Selçuk Üniversitesi Tasarım Sistemi

Bu yetenek (skill), Selçuk Üniversitesi Teknoloji Fakültesi - Bilgisayar Mühendisliği projeleri için arayüz (frontend) kodları üretirken kurumsal kimliği korumanı sağlar. Tasarımlar her zaman resmi, akademik, temiz ve modern olmalıdır.

## 🎨 Renk Paleti

*   **Ana Kurumsal Renk (Selçuk Laciverti):** `#003366` (Header, Navbar, birincil butonlar ve vurgularda kullanılır)
*   **İkincil / Vurgu Rengi (Açık Mavi):** `#0088CC` veya `#0055A4` (Linkler, hover durumları, alt başlık altı çizgileri)
*   **Arka Plan Rengi:** `#F8F9FA` (Genel sayfa zemin rengi, kartların öne çıkmasını sağlar)
*   **Yüzey (Card) Rengi:** `#FFFFFF` (Beyaz - İçeriklerin bulunduğu kartların arka planı)
*   **Birincil Metin Rengi:** `#333333` (Okunabilirlik için tam siyah yerine koyu gri)
*   **İkincil Metin Rengi:** `#666666` (Açıklamalar, tarih bilgileri, pasif yazılar)

## 🔤 Tipografi (Yazı Tipleri)

*   **Ana Font Ailesi:** `Inter`, `Roboto`, veya `Open Sans` (Eğer hiçbiri yoksa `sans-serif`).
*   **Başlıklar (H1, H2, H3 vb.):** Yazı kalınlığı `Bold (700)` veya `Semi-bold (600)`. Başlık rengi genellikle ana kurumsal renk olan `#003366` olmalıdır.
*   **Gövde Metni (Body):** Boyut `16px` (Tailwind: `text-base`), satır yüksekliği `1.5` veya `1.6` (`leading-relaxed`), ağırlık `Regular (400)`.

## 📐 Düzen ve Boşluklar (Layout & Spacing)

*   **Hizalama:** Sayfa içerikleri ortalanmış bir konteyner içinde olmalıdır. Maksimum genişlik `1200px` (Tailwind: `max-w-7xl mx-auto`).
*   **Köşe Yuvarlama (Border Radius):** Akademik ve resmi bir duruş için abartılı yuvarlamalardan kaçının. Kartlar ve butonlar için `4px` ile `8px` arası (Tailwind: `rounded` veya `rounded-md`) kullanın.
*   **Gölgelendirme (Shadows):** Kart yapılarını sayfadan ayırmak için çok hafif ve yumuşak gölgeler kullanın (Tailwind: `shadow-sm` veya `shadow`). Keskin ve koyu gölgelerden kaçının.

## 🖼 UI Bileşenleri Kuralları

*   **Navbar (Üst Menü):** Arka plan rengi `#003366`, içerisindeki yazılar ve linkler `white` (`#FFFFFF`) olmalıdır.
*   **Butonlar:**
    *   *Birincil Buton:* `bg-[#003366] text-white hover:bg-[#002244] transition-colors`
    *   *İkincil Buton:* `border border-[#003366] text-[#003366] hover:bg-[#F0F8FF] transition-colors`
*   **Tablolar (Data Tables):** Tablo başlıkları (th) belirgin bir gri arka plana (örn: `#F1F5F9`) sahip olmalı, tablo satırları zebra desenli (bir beyaz, bir çok açık gri) olmalıdır.

## 📝 Kullanım Alanı
Kullanıcı senden "Uygulamanın ekranını tasarla", "Frontend kodunu yaz", "Arayüz oluştur" dediği anda, tasarıma karar verirken doğrudan bu dokümandaki renkleri, font kurallarını ve Tailwind CSS sınıflarını kullan.
