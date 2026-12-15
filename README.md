# Selçuk Üniversitesi — Öğrenci Danışmanlık Otomasyonu

Selçuk Üniversitesi Teknoloji Fakültesi için geliştirilmiş; **Öğrenci Bilgi Formu (TF-ÖİŞL-13)** yönetimi, **akademik danışmanlık takibi**, **özel danışman notları**, **Zimbra webmail şablonlu iletişim** ve **dinamik burs değerlendirme/puanlama** süreçlerini tek bir çatı altında toplayan tam yığın (full-stack) web uygulamasıdır.

---

## İçindekiler

1. [Sistem Mimarisi](#1-sistem-mimarisi)
2. [Teknoloji Yığını](#2-teknoloji-yığını)
3. [Kullanıcı Rolleri ve Özellikler](#3-kullanıcı-rolleri-ve-özellikler)
4. [Burs Değerlendirme ve Puanlama Sistemi](#4-burs-değerlendirme-ve-puanlama-sistemi)
5. [Veritabanı Şeması ve Veri Yönetimi](#5-veritabanı-şeması-ve-veri-yönetimi)
6. [REST API Uç Noktaları](#6-rest-api-uç-noktaları)
7. [Dizin Yapısı](#7-dizin-yapısı)
8. [Kurulum ve Çalıştırma](#8-kurulum-ve-çalıştırma)
9. [Test Altyapısı](#9-test-altyapısı)
10. [Güvenlik ve Mimari Notlar](#10-güvenlik-ve-mimari-notlar)

---

## 1. Sistem Mimarisi

Uygulama, kurumsal akademik verileri (kimlik doğrulama, öğrenci/danışman eşleştirmesi, GANO, sınıf, bölüm vb.) **Selçuk Üniversitesi Test API** servisinden alırken; uygulamaya özgü verileri (TF-ÖİŞL-13 öğrenci form yanıtları, danışman notları ve burs puanlama kriterleri) kendi **PostgreSQL** veritabanında saklar.

```mermaid
flowchart LR
    U["Kullanıcı Tarayıcısı<br/>(Öğrenci / Danışman / Bölüm Başkanı)"] --> FE["Frontend<br/>React 18 + Vite + Tailwind<br/>(:5173)"]
    FE -->|"REST API (JWT)"| BE["Backend API<br/>Node.js + Express<br/>(:3000)"]
    BE -->|"Formlar, Notlar, Kriterler"| DB[("PostgreSQL 15<br/>(:5432 / host :5433)")]
    BE -->|"Kimlik & ÖBS Kayıtları"| UNI["Selçuk Üniversitesi Test API<br/>(tf.selcuk.edu.tr/testapi)"]
```

- **Frontend (`selcuk_frontend`)**: Rol tabanlı tek sayfa uygulaması (SPA).
- **Backend (`selcuk_backend`)**: JWT kimlik doğrulama, üniversite API istemcisi, PostgreSQL veri birleştirme ve OpenAPI/Swagger dokümantasyonu.
- **Veritabanı (`selcuk_db`)**: Uygulama verileri için JSONB destekli PostgreSQL 15.

---

## 2. Teknoloji Yığını

| Katman | Teknolojiler |
| :--- | :--- |
| **Frontend** | React 18, Vite 5, Tailwind CSS 3, Lucide React, ExcelJS (`xlsx` dışa aktarma) |
| **Backend** | Node.js 20, Express 4, `pg` (PostgreSQL Pool), `jsonwebtoken`, `cors`, `dotenv`, `swagger-ui-express` |
| **Veritabanı** | PostgreSQL 15 (Alpine) |
| **Konteynerizasyon** | Docker & Docker Compose |
| **Test** | Jest + Supertest (Backend), Node.js yerleşik test koşucusu `node --test` (Frontend) |

---

## 3. Kullanıcı Rolleri ve Özellikler

### A. Öğrenci Portalı (`OGRENCI`)
- **TF-ÖİŞL-13 Öğrenci Bilgi Formu**:
  - Üniversite sisteminden gelen akademik bilgiler (Ad Soyad, Öğrenci No, Fakülte, Bölüm, Sınıf, GANO, Danışman vb.) salt okunur olarak gösterilir.
  - Kişisel bilgiler, iletişim, ikamet, sağlık/engel durumu, şehit/gazi veya yetiştirme yurdu durumu, anne/baba bilgileri, hane geliri ve mülkleri, okuyan kardeş sayıları, burs/kredi ve çalışma durumu düzenlenebilir.
  - **Çoklu Burs Kaydı**: Öğrenciler aldıkları birden fazla bursu kurum adı ve aylık tutar bazında listeleyebilir.
- **Fotoğraf Yükleme ve Kamera Çekimi**: Dosya yüklemenin yanı sıra tarayıcı kamerası (`getUserMedia`) üzerinden 360×450 vesikalık oranında doğrudan fotoğraf çekme desteği bulunur.
- **İstemci & Sunucu Doğrulaması**: 11 haneli T.C. Kimlik No, 10 haneli Türk cep/aile telefonu formatlama (`5XX XXX XX XX`), geçerli tarih/yıl, engel oranı (1–100) ve e-posta kontrolleri.
- **Resmi Çıktı (Yazdırma)**: `StudentPrintDocument` bileşeni ile Selçuk Üniversitesi Teknoloji Fakültesi Dekanlığı antetli, **TF-ÖİŞL-13** doküman formatında tek sayfalık yazdırılabilir form çıktısı.

### B. Akademik Danışman Portalı (`DANISMAN`)
- **Öğrenci Listesi ve Özet Kartları**: Danışmana bağlı tüm öğrencilerin ÖBS ve form verilerinin birleştirilmiş görünümü.
- **3 Kademeli Filtreleme Sistemi**:
  1. **Temel Filtreler**: Ad/soyad/numara araması, sınıf ve öğrenim durumu filtreleri.
  2. **Gelişmiş Filtre Formu**: GANO aralığı, burs puanı aralığı, öğretim türü (`N.Ö.` / `İ.Ö.`), mezuniyet uygunluğu, ikamet türü, kan grubu, aile ili, doğum tarihi aralığı, engellilik (belgeli/belgesiz), kronik hastalık, şehit/gazi, yetiştirme yurdu, aile geliri aralığı, ev durumu, kardeş sayısı, burs/kredi/çalışma durumu. Aktif filtreler etiket (chip) olarak tek tek kaldırılabilir.
  3. **Özel (Dinamik) Filtre Oluşturucu**: Öğrenci nesnesindeki tüm alanlar üzerinde veri tipine göre (`contains`, `not_contains`, `starts_with`, `ends_with`, `between`, `gt`, `gte`, `lt`, `lte`, `before`, `after`, `is_empty`, `is_not_empty` vb.) çoklu kural tanımlama.
- **Öğrenci İnceleme Çekmecesi**: Seçili öğrencinin tüm TF-ÖİŞL-13 bilgilerini, burs puanı dökümünü, tekil Excel çıktısını ve yazdırılabilir formunu görüntüleme.
- **Danışman Notları (`AdvisorNotesPanel`)**:
  - Öğrencilerin kesinlikle göremediği, yalnızca danışmanlara açık not sistemi.
  - **Tekil veya Toplu Not Alma**: Birden fazla öğrenci seçilerek tek seferde not eklenebilir.
  - **4 Kategori**: `Genel`, `Akademik`, `Burs`, `Görüşme`.
  - Yazar ve son güncelleyen danışman bilgisi (ad soyad + sicil no) ile geçmiş takibi.
  - Notları **Excel (`.xlsx`)** veya **CSV (`.csv`)** formatında dışa aktarma.
- **Zimbra Webmail Entegrasyonu ve Şablon Yönetimi**:
  - Seçili öğrencilere `https://ogrposta.selcuk.edu.tr/?view=compose&to=...` üzerinden toplu e-posta oluşturma bağlantısı üretir.
  - `localStorage` üzerinde saklanan özelleştirilebilir e-posta şablonları ve tekil öğrenci gönderimlerinde otomatik doldurulan yer tutucular: `{{adSoyad}}`, `{{ogrenciNo}}`, `{{sinif}}`, `{{bolum}}`, `{{gano}}`.
- **Burs Değerlendirme & Puan Sıralaması (`AdvisorScholarshipRankingView`)**:
  - Bağlı öğrencileri güncel burs puanına göre yüksekten düşüğe sıralar (eşitlikte GANO'ya göre).
  - Minimum puan ve "Sadece öncelikli gruplar" filtresi, kategori bazlı puan dökümü ve sıralamayı Excel'e aktarma.
- **Detaylı Excel Dışa Aktarma**: Filtrelenmiş öğrenci listesini 68 sütunluk, otomatik filtreli ve üst satırı dondurulmuş `.xlsx` çalışma kitabı olarak indirme.

### C. Bölüm Başkanı Paneli (`BOLUM_BASKANI`)
- **Bölüm Danışmanları ve Öğrenciler**: Bölüm Başkanı yetkisi üniversite API'sindeki `GET /ayarlar` bölüm başkanı bilgisinden otomatik belirlenir; yalnızca kendi bölümündeki danışmanları ve bağlı öğrencilerini burs puanına göre sıralı olarak (salt okunur) görüntüler.
- **Dinamik Burs Kriterleri Yönetimi (`ScholarshipCriteriaPanel`)**:
  - Net asgari ücret referansını, 6 kategorinin tavan ve alt puanlarını, öncelikli grup ek puanını ve engel oranı eşiğini düzenleme veya varsayılana sıfırlama.
  - Değişiklikler veritabanına kaydedilir ve tüm danışman/bölüm başkanı ekranlarındaki puanları anında günceller.
- **Çift Görünüm Geçişi**: Bölüm Başkanları aynı zamanda kendi öğrencileri olan akademik danışmanlar olduğu için tek tıkla **Danışman Paneli ↔ Bölüm Başkanı Paneli** arasında geçiş yapabilir.

---

## 4. Burs Değerlendirme ve Puanlama Sistemi

Puanlama motoru (`frontend/src/scholarshipScoring.js`) **100 temel puan + 30 öncelikli grup ek puanı** esasına göre çalışır. Tüm ağırlıklar Admin panelinden özelleştirilebilir.

| Kategori | Varsayılan Maks. Puan | Değerlendirme Ölçütü |
| :--- | :---: | :--- |
| **A. Ekonomik Durum** | 40 | Kişi başı aylık hane geliri / Net Asgari Ücret (`22.104 TL`): `<%25` (40), `%25–40` (30), `%41–60` (20), `%61–80` (10), `>%80` (0) |
| **B. Aile ve Sosyal Durum** | 20 | Anne & baba vefat veya yetiştirme yurdu (+20), tek ebeveyn vefat (+12), boşanmış/ayrı (+8), ailede engelli birey (+8) |
| **C. Barınma ve İkamet** | 15 | Aile kirada (+6); öğrenci özel yurt/ev/diğer (+9), KYK yurdu (+5), ailesiyle (0) |
| **D. Okuyan Kardeş Sayısı** | 10 | Üniversitede okuyan kardeş başı +4 (maks. 8), ilk/orta/lise kardeş başı +2 (maks. 6) |
| **E. Öğrencinin Gelir & Burs Durumu** | 10 | Burs yok & çalışmıyor (10), sadece öğrenim kredisi (7), karşılıksız burs (2), çalışıyor (0) |
| **F. Akademik Başarı (GANO)** | 5 | GANO ≥ 3.00 veya 1. Sınıf (5), 2.50–2.99 (3), 2.00–2.49 (1), <2.00 (0) |
| **G. Öncelikli Gruplar (Ek Puan)** | +30 | Şehit/Gazi çocuğu, Yetiştirme Yurdu geçmişi veya `%40+` engelli öğrenci |

> **Hane Kişi Sayısı Hesabı**: Hayatta olan ebeveyn sayısı + öğrenci (1) + toplam kardeş sayısı (en az 1).

---

## 5. Veritabanı Şeması ve Veri Yönetimi

Veritabanı tabloları `db/init.sql` ile başlatılır ve `backend/index.js` içindeki `ensureDatabaseTables()` fonksiyonu ile uygulama açılışında şema tutarlılığı garanti altına alınır:

1. **`ogrenci_formlari`**
   - `ogrenci_id` (`BIGINT`, PK), `ogrenci_no` (`VARCHAR(32)`, UNIQUE), `form_data` (`JSONB`), `guncellenme_tarihi` (`TIMESTAMPTZ`).
   - Öğrencilerin TF-ÖİŞL-13 form alanlarını esnek JSONB yapısında saklar.
2. **`ogrenci_notlari`**
   - `id` (`SERIAL`, PK), `ogrenci_no`, `not_turu` (`GENEL` | `AKADEMIK` | `BURSLAR` | `GORUSME`), `icerik` (`TEXT`), `yazan_danisman_sicil_no`, `yazan_danisman_ad_soyad`, `guncelleyen_danisman_sicil_no`, `guncelleyen_danisman_ad_soyad`, `olusturulma_tarihi`, `guncellenme_tarihi`.
   - `idx_ogrenci_notlari_ogrenci (ogrenci_no, olusturulma_tarihi DESC)` indeksi ile hızlı sorgulanır.
3. **`burs_kriterleri`**
   - `id` (`INTEGER`, PK, `CHECK (id = 1)`), `kriterler` (`JSONB`), `guncelleyen_ad_soyad`, `guncellenme_tarihi`.
   - Sistem genelindeki aktif burs puanlama kriterlerini tek satırda tutar.
4. **`sistem_loglari`**
   - `id` (`BIGSERIAL`, PK), `olusturulma_tarihi`, `seviye` (`INFO` | `WARN` | `ERROR`), `kategori`, `eylem`, `durum` (`BASARILI` | `BASARISIZ` | `ENGELLENDI`), `aktor_id`, `aktor_ad_soyad`, `aktor_rol`, `hedef_tipi`, `hedef_id`, `mesaj`, `istek_id` (`X-Request-Id`), `http_metot`, `http_yol`, `http_durum`, `ip_adresi`, `kullanici_ajani`, `detay` (`JSONB`).
   - Tüm kritik kullanıcı ve sistem aksiyonlarının KVKK uyumlu denetim izlerini saklar.

### Otomatik Migrasyon ve Demo Veri Tohumlama
- **Eski Tablo Migrasyonu**: Veritabanında eski kurumsal tablolar (`ogrenciler`, `danismanlar`, `kullanicilar`, `bolumler`, `fakulteler`) mevcutsa, öğrenci form verileri transaction içinde `ogrenci_formlari` tablosuna aktarılır ve eski tablolar kaldırılır.
- **Demo Form Tohumlama (`backend/seedDemoForms.js`)**: Sunucu açılışında üniversite API'sindeki öğrenciler kontrol edilir ve boş olan öğrenci formları deterministik demo verilerle doldurulur. Üretim ortamında `DISABLE_DEMO_SEED=true` ile devre dışı bırakılabilir.

---

## 6. REST API Uç Noktaları

Swagger arayüzü `http://localhost:3000/api-docs/` adresinde hem **Uygulama API'si** (`/api-docs/openapi.json`) hem de **Selçuk Test API** şemalarını sunar.

| Metot | Uç Nokta | Yetki / Rol | Açıklama |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Herkese açık | Servis ve PostgreSQL bağlantı durumu |
| `POST` | `/api/v1/auth/login` | Herkese açık | Üniversite API doğrulaması ile JWT (8 saat) üretir |
| `GET` | `/api/v1/auth/me` | JWT | Giriş yapmış kullanıcının token bilgilerini döner |
| `GET` | `/api/v1/students/me` | `OGRENCI` | Öğrencinin ÖBS + form verilerini birleştirip döner |
| `PUT` | `/api/v1/students/me/form` | `OGRENCI` | Öğrencinin izinli TF-ÖİŞL-13 form alanlarını kaydeder |
| `GET` | `/api/v1/students/:ogrenci_no` | — | Belirli bir öğrencinin birleştirilmiş form verisini döner |
| `GET` | `/api/v1/advisors/me/students` | `DANISMAN` | Danışmana bağlı öğrencileri form verileriyle döner |
| `GET` | `/api/v1/advisors/me/notes` | `DANISMAN` | Danışmana bağlı tüm öğrencilerin notlarını döner |
| `POST` | `/api/v1/advisors/me/notes/bulk` | `DANISMAN` | Seçili birden fazla öğrenciye toplu not ekler |
| `GET` | `/api/v1/advisors/me/students/:studentNo/notes` | `DANISMAN` | Tek öğrencinin danışman notlarını döner |
| `POST` | `/api/v1/advisors/me/students/:studentNo/notes` | `DANISMAN` | Tek öğrenciye yeni danışman notu ekler |
| `PATCH` | `/api/v1/advisors/me/students/:studentNo/notes/:noteId` | `DANISMAN` | Mevcut danışman notunu günceller |
| `DELETE` | `/api/v1/advisors/me/students/:studentNo/notes/:noteId` | `DANISMAN` | Mevcut danışman notunu siler |
| `GET` | `/api/v1/scholarship-criteria` | `DANISMAN` / `BOLUM_BASKANI` | Aktif burs puanlama kriterlerini döner |
| `PUT` | `/api/v1/department-head/scholarship-criteria` | `BOLUM_BASKANI` | Burs puanlama kriterlerini günceller |
| `GET` | `/api/v1/department-head/advisors` | `BOLUM_BASKANI` | Bölüm Başkanının bölümündeki danışmanları ve öğrencilerini (formlarla) döner |
| `GET` | `/api/v1/department-head/logs` | `BOLUM_BASKANI` | Sistem ve denetim loglarını filtreli ve sayfalı olarak döner |
| `GET` | `/api/v1/department-head/logs/summary` | `BOLUM_BASKANI` | Log özet metriklerini ve kategori/seviye dağılımlarını döner |
| `GET` | `/api/v1/department-head/logs/export` | `BOLUM_BASKANI` | Filtrelenmiş sistem loglarını UTF-8 BOM'lu CSV olarak indirir |
| `DELETE` | `/api/v1/department-head/logs/purge` | `BOLUM_BASKANI` | Belirtilen günden eski denetim loglarını temizler (en az 7 gün) |

---

## 7. Dizin Yapısı

```text
danismanlik-otomasyonu/
├── docker-compose.yml              # PostgreSQL, Backend ve Frontend orkestrasyonu
├── .env                            # Ortam değişkenleri (Git'e eklenmez)
├── db/
│   └── init.sql                    # İlk veritabanı tablo şemaları
├── backend/
│   ├── Dockerfile
│   ├── index.js                    # Express sunucusu, JWT, DB şema kontrolü ve tüm API rotaları
│   ├── universityApi.js            # Selçuk Üniversitesi Test API istemcisi ve rol çözümleme
│   ├── seedDemoForms.js            # Boş öğrenci formları için demo veri üretici
│   ├── openapi.json                # Uygulama REST API OpenAPI 3 şeması
│   ├── api.test.js                 # API entegrasyon testleri (Jest + Supertest)
│   └── universityApi.test.js       # Üniversite API istemci birim testleri
├── frontend/
│   ├── Dockerfile
│   ├── vite.config.js              # Vite + React yapılandırması
│   ├── tailwind.config.js          # Tailwind CSS yapılandırması
│   ├── public/img/SelcukLogo.png   # Selçuk Üniversitesi kurumsal logosu
│   └── src/
│       ├── App.jsx                 # Giriş, Öğrenci Portalı (TF-ÖİŞL-13), Danışman Paneli ve Yazdırma
│       ├── AdminDashboard.jsx      # Yönetici Paneli, Burs Kriterleri ve Sıralama Görünümü
│       ├── AdvisorNotesPanel.jsx   # Toplu/tekil danışman notları yönetim paneli
│       ├── SelectField.jsx         # Özelleştirilmiş erişilebilir seçim bileşeni
│       ├── scholarshipScoring.js   # Burs puanlama motoru (+ .test.js)
│       ├── currencyFormat.js       # Türk Lirası binlik formatlama ve doğrulama (+ .test.js)
│       ├── studentFilters.js       # Gelişmiş ve dinamik filtreleme motoru (+ .test.js)
│       ├── studentListExport.js    # 68 sütunluk öğrenci listesi & tekil form Excel dışa aktarımı (+ .test.js)
│       ├── studentNotesExport.js   # Danışman notları CSV/Excel dışa aktarımı (+ .test.js)
│       └── zimbraCompose.js        # Zimbra webmail URL ve şablon yardımcıları (+ .test.js)
```

---

## 8. Kurulum ve Çalıştırma

### Ortam Değişkenleri (`.env`)

Proje kök dizininde `.env.example` dosyasını `.env` adıyla kopyalayıp doldurun (`.env` Git'e eklenmez). Koda gömülü adres, parola veya anahtar yoktur; **zorunlu değişkenler eksikse backend açılışta hangilerinin eksik olduğunu yazarak durur**, `docker compose` de aynı şekilde başlamaz.

| Değişken | Zorunlu | Açıklama |
| :--- | :---: | :--- |
| `UNIVERSITY_API_BASE_URL` | ✔ | Üniversite API adresi. Test → canlı geçişi yalnızca bu değerle yapılır. |
| `UNIVERSITY_API_OPENAPI_URL` | – | Boşsa `UNIVERSITY_API_BASE_URL + /openapi.json` kullanılır. |
| `JWT_SECRET` | ✔ | Üretimde en az 32 karakter. |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | ✔ | PostgreSQL bağlantısı (`DB_PORT` varsayılan 5432). |
| `VITE_API_BASE_URL` | ✔ | Tarayıcının backend'e eriştiği adres (frontend, kökteki `.env`'i okur). |
| `PORT`, `FRONTEND_PORT`, `DB_DOCKER_PORT`, `NODE_ENV` | – | Port / ortam ayarları. |
| `LOG_LEVEL`, `LOG_FORMAT`, `LOG_TO_FILE`, `LOG_DIR` | – | Yapısal loglama seviyesi (`debug`/`info`/`warn`/`error`/`silent`), formatı (`pretty`/`json`) ve dosya çıktısı. |
| `LOG_MAX_SIZE_MB`, `LOG_RETENTION_DAYS` | – | Günlük/boyut bazlı log dosyası rotasyonu (varsayılan 10 MB, 30 gün). |
| `AUDIT_LOG_ENABLED`, `AUDIT_LOG_RETENTION_DAYS` | – | PostgreSQL `sistem_loglari` denetim kaydı ve saklama süresi (varsayılan 180 gün). |

```env
UNIVERSITY_API_BASE_URL=https://tf.selcuk.edu.tr/testapi
JWT_SECRET=<guclu_jwt_gizli_anahtari>
DB_HOST=db
DB_USER=<veritabani_kullanicisi>
DB_PASSWORD=<veritabani_sifresi>
DB_NAME=selcuk_danismanlik
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

### Docker Compose ile Çalıştırma (Önerilen)

```bash
docker compose up --build
```

Servisler ayağa kalktığında:
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:3000`
- **Swagger Dokümantasyonu**: `http://localhost:3000/api-docs/`
- **Healthcheck**: `http://localhost:3000/health`

### Yerel (Docker Olmadan) Çalıştırma

1. PostgreSQL veritabanını oluşturup `db/init.sql` dosyasını çalıştırın ve `.env` içinde `DB_HOST=localhost` olarak ayarlayın.
2. Backend'i başlatın:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
3. Frontend'i başlatın:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## 9. Test Altyapısı

Her katmanın kendi otomatik test paketi bulunmaktadır:

- **Backend Testleri** (Jest + Supertest):
  ```bash
  cd backend
  npm test
  ```
- **Frontend Birim Testleri** (Node.js yerleşik test runner — burs puanlama, TL formatlama, filtreleme, Excel/CSV export ve Zimbra şablon testleri):
  ```bash
  cd frontend
  npm test
  ```

---

## 10. Güvenlik ve Mimari Notlar

- **Loglama ve Denetim İzleri (Audit Trail)**:
  - **Uygulama & HTTP Logları**: `backend/services/logger.js` ve `backend/middleware/requestLogger.js` her HTTP isteğine `X-Request-Id` korelasyon kimliği atar, `AsyncLocalStorage` ile tüm alt modül loglarını aynı isteğe bağlar, ortamına göre `pretty` veya tek satır NDJSON çıktısı üretir ve `backend/logs/` altında günlük/boyut rotasyonlu `app-YYYY-MM-DD.log` ve `error-YYYY-MM-DD.log` dosyalarına yazar.
  - **KVKK Hassas Veri Maskeleme**: Şifreler, JWT token'lar, T.C. Kimlik Numaraları (`123******01`), telefon numaraları (`******45`), base64 fotoğraf/belge içerikleri ve danışman notu metinleri loglardan ve denetim kayıtlarından otomatik olarak maskelenir/hariç tutulur.
  - **Veritabanı Denetim Logları**: Kritik kullanıcı/sistem işlemleri `sistem_loglari` tablosuna fail-safe biçimde kaydedilir; yalnızca backend REST API (`/api/v1/department-head/logs*`) ve veritabanı üzerinden sorgulanabilir veya CSV olarak dışa aktarılabilir.
- **Salt Okunur Akademik Veriler**: Öğrenciler `PUT /api/v1/students/me/form` üzerinden yalnızca beyaz listedeki (`studentFormFields`) form alanlarını güncelleyebilir; GANO, sınıf, bölüm ve danışman gibi kurumsal alanlar üniversite API'sinden salt okunur çekilir.
- **Danışman Sahiplik Kontrolü**: Tüm danışman notu işlemlerinde, hedef öğrencinin gerçekten oturum açan danışmana bağlı olduğu üniversite API üzerinden doğrulanır.
- **CSV Injection Koruması**: `studentNotesExport.js` içinde `=`, `+`, `-`, `@` ile başlayan hücre değerleri CSV çıktısında güvenli biçimde kaçışlanır.
- **Geliştirme / İyileştirme Notları**:
  - `GET /api/v1/students/:ogrenci_no` uç noktasında şu an `authenticateToken` ve rol/sahiplik doğrulaması bulunmamaktadır; üretim öncesi yalnızca ilgili danışman veya yönetici erişimine kısıtlanması önerilir.
  - `frontend/src/App.jsx` (~4.900 satır) tek dosyada Giriş, Öğrenci Portalı, Danışman Paneli ve Yazdırma bileşenlerini barındırmaktadır; uzun vadede bakım kolaylığı için modüler bileşenlere ayrılması faydalı olacaktır.
  - Üretim ortamında `cors({ origin: '*' })` yerine izinli alan adlarının tanımlanması ve `JWT_SECRET` / `ADMIN_PASSWORD` için varsayılan değerlerin yerine güçlü gizli anahtarların kullanılması gerekir.
