# Selçuk Üniversitesi Teknoloji Fakültesi — Öğrenci Danışmanlık Otomasyonu (Tam Prototip)

Bu proje, Selçuk Üniversitesi Teknoloji Fakültesi Bilgisayar Mühendisliği Bölümü için geliştirilmiş, **API-First**, **Decoupled (Ayrık)**, **Rol Tabanlı (Danışman / Öğrenci)** ve **Mikroservis/Docker** mimarisine sahip tam prototip danışmanlık otomasyonudur.

---

## 🏛 Mimarisi ve Teknoloji Yığını

- **Uygulama veritabanı:** PostgreSQL 15; öğrenci formları ve danışman notları saklanır.
- **Uygulama API:** Node.js + Express.js REST API; frontend bu servisi çağırır, JWT yetkilendirmesini yönetir.
- **Bilgi İşlem Mock API:** Ayrı Express servisi; geliştirme/demo sırasında kimlik doğrulama, öğrenci ve danışman verilerini sağlar. Mock fixture'ları `mock-university-api/data.json` içindedir, PostgreSQL'e yazılmaz.
- **Frontend UI:** React 18 (Vite tabanlı) + Tailwind CSS + Context API Role Routing
- **Tasarım Sistemi:** `.agents/skills/design/SKILL.md` (Selçuk Üniversitesi Kurumsal Kimlik Rehberi: `#003366` Selçuk Laciverti, `#0088CC` Vurgu, `#F8F9FA` Arka Plan, zebra tablolar, yumuşak gölgeler)
- **Test ve TDD:** `.agents/skills/tdd/SKILL.md` kurallarına uygun public seam testleri (`backend/api.test.js`)
- **Orkestrasyon:** Docker Compose; PostgreSQL, uygulama API'si, Bilgi İşlem Mock API'si ve frontend ayrı servislerdir.

Veri akışı: `Frontend → Uygulama API → (Bilgi İşlem Mock API + PostgreSQL)`. Gerçek kurumsal API hazır olduğunda backend'deki provider/adapter gerçek sözleşmeye göre uyarlanır (gerekirse `UNIVERSITY_API_BASE_URL` değiştirilir); frontend'in uygulama API sözleşmesi değişmez. Formlar ve danışman notları uygulamanın kendi verisidir, kurumsal mock servisinden alınmaz. Eski PostgreSQL kurulumlarında başlangıç migrasyonu eski kurumsal tabloları kaldırır; uygulama veritabanında formlar ve danışman notları kalır. Duyuru tabloları ve kayıtları başlangıçta kaldırılır.

---

## 👥 Roller ve Kullanıcı Senaryoları

1. **Akademik Danışman Portalı (`/danisman`):**
   - Danışman profil kartı, fakülte ve bölüm bilgileri
   - Danışmana bağlı öğrencilerin aranabilir, sayfalanabilir veri tablosu
   - GANO, doğum yeri/tarihi, uyruk, okul, aile ili, kan grubu, özel durum ve burs alanlarında birleştirilebilir gelişmiş filtreler; sonuçları Excel'e aktarma
   - Öğrenci detay çekmecesinden özel danışman notu ekleme, düzenleme, silme ve geçmiş notları inceleme
   - Notları öğrenci bazında veya tüm öğrenciler için Excel (`.xlsx`) ya da CSV olarak dışa aktarma

2. **Öğrenci Portalı (`/ogrenci`):**
   - **Akademik Durum (Salt Okunur):** Sınıf, GNO (Rektörlük onaylı rozet), Öğrenim Durumu, Kayıt Tarihi
   - Mock API'de bulunmayan doğum bilgileri, uyruk, önceki okul, aile ili ve engellilik belgesi bilgisini öğrenci formdan girebilir; danışman aynı formda görüntüler.
   - **Sorumlu Danışman Kartı:** Danışmanın kurumsal e-posta ve iletişim bilgileri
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
| 👨‍🏫 **Akademik Danışman** | `zeynep.arslan@selcuk.edu.tr` | `selcuk123` | Zeynep Arslan (Edebiyat Fakültesi, Türk Dili ve Edebiyatı) |
| 🎓 **Öğrenci 4** | `223401001` | `selcuk123` | Deniz Yıldız |
| 🎓 **Öğrenci 5** | `223401002` | `selcuk123` | Ece Aydın |
| 🎓 **Öğrenci 6** | `223401003` | `selcuk123` | Mert Şahin |

---

## 🚀 Hızlı Başlangıç (Docker ile Tek Komutla Çalıştırma)

Projeyi ayağa kaldırmak için:

```bash
docker compose up --build
```

Servisler başarıyla başlatıldığında:
- **Web Portalı (Frontend):** [http://localhost:5173](http://localhost:5173)
- **REST API (Backend):** [http://localhost:3000](http://localhost:3000)
- **Uygulama ve Bilgi İşlem Mock API Swagger seçicisi:** [http://localhost:3000/api-docs/](http://localhost:3000/api-docs/)
- **Mock API'nin bağımsız Swagger arayüzü:** [http://localhost:4000/api-docs/](http://localhost:4000/api-docs/)
- **Mock API sağlık kontrolü:** [http://localhost:4000/health](http://localhost:4000/health)
- **Sağlık Kontrolü:** [http://localhost:3000/health](http://localhost:3000/health)

---

## 🔌 API Seam'leri (Uç Noktalar)

- `POST /api/v1/auth/login` -> Kullanıcı adı ve şifre doğrular, JWT döner
- `GET /api/v1/auth/me` -> Aktif oturum sahibini döner
- `GET /api/v1/advisors/me/students` -> Giriş yapan danışmanın öğrencilerini döner
- `GET/POST /api/v1/advisors/me/students/:studentNo/notes` -> Danışmana bağlı öğrencinin notlarını listeler veya not ekler
- `PATCH/DELETE /api/v1/advisors/me/students/:studentNo/notes/:noteId` -> Notu günceller veya siler
- `GET /api/v1/students/me` -> Giriş yapan öğrencinin profil ve danışmanını döner
- `PUT /api/v1/students/me/contact` -> Öğrencinin telefon/eposta bilgisini günceller (GNO kilitlidir)
- `GET /api/v1/students/:ogrenci_no` -> Belirli bir öğrencinin detayını döner

Uygulama API'si yalnızca uygulamanın uç noktalarını yayımlar. Mock servis uç noktaları kendi Swagger belgesinde (`localhost:4000/api-docs`) listelenir; uygulama Swagger'ındaki seçim listesinden iki belge arasında geçiş yapılabilir.
