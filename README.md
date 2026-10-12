# Selçuk Üniversitesi Teknoloji Fakültesi — Öğrenci Danışmanlık Otomasyonu (Tam Prototip)

Bu proje, Selçuk Üniversitesi Teknoloji Fakültesi Bilgisayar Mühendisliği Bölümü için geliştirilmiş, **API-First**, **Decoupled (Ayrık)**, **Rol Tabanlı (Danışman / Öğrenci)** ve **Mikroservis/Docker** mimarisine sahip tam prototip danışmanlık otomasyonudur.

---

## 🏛 Mimarisi ve Teknoloji Yığını

- **Veritabanı (RDBMS):** PostgreSQL 15 (İlişkisel şema, `ON DELETE CASCADE`, `snake_case`, `kullanicilar` tablosu, indeksli ve otomatik seed edilen test veritabanı)
- **Backend API:** Node.js + Express.js REST API (`pg` Connection Pool, JWT Yetkilendirme, CORS desteği, Global Error Handling)
- **Frontend UI:** React 18 (Vite tabanlı) + Tailwind CSS + Context API Role Routing
- **Tasarım Sistemi:** `.agents/skills/design/SKILL.md` (Selçuk Üniversitesi Kurumsal Kimlik Rehberi: `#003366` Selçuk Laciverti, `#0088CC` Vurgu, `#F8F9FA` Arka Plan, zebra tablolar, yumuşak gölgeler)
- **Test ve TDD:** `.agents/skills/tdd/SKILL.md` kurallarına uygun public seam testleri (`backend/api.test.js`)
- **Orkestrasyon:** Docker Compose (PostgreSQL `healthcheck` mekanizması ile sıralı başlatma)

---

## 👥 Roller ve Kullanıcı Senaryoları

1. **Akademik Danışman Portalı (`/danisman`):**
   - Danışman profil kartı, fakülte ve bölüm bilgileri
   - Danışmana bağlı öğrencilerin aranabilir, sayfalanabilir veri tablosu
   - Sağdan açılan çekmece (Drawer) ile öğrencinin detaylı T.C., telefon ve iletişim kayıtlarını inceleme

2. **Öğrenci Portalı (`/ogrenci`):**
   - **Akademik Durum (Salt Okunur):** Sınıf, GNO (Rektörlük onaylı rozet), Öğrenim Durumu, Kayıt Tarihi
   - **Sorumlu Danışman Kartı:** Danışmanın oda no, kurumsal e-posta ve iletişim bilgileri
   - **İletişim Bilgilerini Güncelleme Formu:** Öğrenci telefon ve kurumsal e-postasını anında güncelleyebilir (`PUT /api/v1/students/me/contact`). Güncellenen bilgi danışmanın ekranına anlık yansır.

---

## 🔑 Hazır Test Hesapları (Demo Accounts)

Giriş ekranında (`/login`) tek tıkla test edebileceğiniz veya manuel girebileceğiniz hazır hesaplar:

| Rol | Kullanıcı Adı | Şifre | Açıklama |
| :--- | :--- | :--- | :--- |
| 👨‍🏫 **Akademik Danışman** | `ayilmaz@selcuk.edu.tr` | `selcuk123` | Dr. Öğr. Üyesi Ahmet Yılmaz |
| 🎓 **Öğrenci 1** | `213301001` | `selcuk123` | Ali Kaya (3. Sınıf, GNO: 3.42) |
| 🎓 **Öğrenci 2** | `213301002` | `selcuk123` | Ayşe Demir (2. Sınıf, GNO: 3.85) |
| 🎓 **Öğrenci 3** | `213301003` | `selcuk123` | Mehmet Çelik (4. Sınıf, GNO: 2.91) |

---

## 🚀 Hızlı Başlangıç (Docker ile Tek Komutla Çalıştırma)

Projeyi ayağa kaldırmak için:

```bash
cd selcuk-danismanlik
docker-compose up --build
```

Servisler başarıyla başlatıldığında:
- **Web Portalı (Frontend):** [http://localhost:5173](http://localhost:5173)
- **REST API (Backend):** [http://localhost:3000](http://localhost:3000)
- **Sağlık Kontrolü:** [http://localhost:3000/health](http://localhost:3000/health)

---

## 🔌 API Seam'leri (Uç Noktalar)

- `POST /api/v1/auth/login` -> Kullanıcı adı ve şifre doğrular, JWT döner
- `GET /api/v1/auth/me` -> Aktif oturum sahibini döner
- `GET /api/v1/advisors/me/students` -> Giriş yapan danışmanın öğrencilerini döner
- `GET /api/v1/students/me` -> Giriş yapan öğrencinin profil ve danışmanını döner
- `PUT /api/v1/students/me/contact` -> Öğrencinin telefon/eposta bilgisini günceller (GNO kilitlidir)
- `GET /api/v1/students/:ogrenci_no` -> Belirli bir öğrencinin detayını döner
