# Selçuk Üniversitesi Öğrenci Danışmanlık Otomasyonu

Danışman ve öğrenci portalları sağlayan prototip uygulama. Kimlik doğrulama ve akademik kayıtlar resmi Selçuk Üniversitesi Test API'sinden alınır; öğrenci bilgi formları ve danışman notları uygulamanın PostgreSQL veritabanında tutulur.

## Mimari

- **Frontend:** React, Vite ve Tailwind CSS
- **Uygulama API'si:** Node.js ve Express; JWT oturumları, uygulama uç noktaları ve üniversite API adaptörü
- **Üniversite veri kaynağı:** `https://tf.selcuk.edu.tr/testapi`
- **Uygulama veritabanı:** PostgreSQL; öğrenci tarafından doldurulan form alanları ve danışman notları
- **Yerel geliştirme:** Docker Compose

Veri akışı: `Frontend → Uygulama API → (Selçuk Test API + PostgreSQL)`. Compose yerel bir üniversite mock servisi başlatmaz. Servis adresi gerekirse `UNIVERSITY_API_BASE_URL` ile değiştirilebilir; varsayılan adres resmi Test API'dir. Üniversite API'sinde bulunmayan öğrenci formu bilgileri ve danışman notları yalnızca uygulamanın veritabanında saklanır.

## Özellikler

### Danışman portalı

- Resmi Test API'sinden danışman sicil numarasına göre öğrenci listesini görüntüleme
- Öğrencileri seçip Zimbra'da e-posta oluşturma; adresler öğrenci numarasından `ogrenci_no@ogr.selcuk.edu.tr` biçiminde oluşturulur.
- GANO, akademik durum, aile ve öğrenci formu bilgilerine göre gelişmiş filtreleme
- Filtrelenmiş öğrenci listesini Excel'e aktarma
- Öğrenci formunu görüntüleme
- Öğrenci bazında özel danışman notları ekleme, düzenleme, silme ve Excel/CSV olarak dışa aktarma

### Öğrenci portalı

- Üniversite Test API'sinden gelen akademik ve danışman bilgilerini görüntüleme
- Doğum yeri/tarihi, önceki okul, aile ili ve diğer form bilgilerini düzenleyip kaydetme
- Bilgi formunu PDF olarak dışa aktarma

Üniversite API'sinde bulunmayan e-posta/telefon iletişim bilgileri gösterilmez veya güncellenmez. Zimbra alıcı adresleri öğrenci numarasından oluşturulur. API'den gelen GANO, uyruk ve diğer akademik kayıt bilgileri öğrenci tarafından değiştirilemez.

## Test hesapları

Giriş ekranındaki hızlı giriş seçenekleri resmi Test API'si için yayımlanan test hesaplarından oluşturulmuştur. Test hesaplarının güncel listesi ve şifreleri [Test API test verileri sayfasında](https://tf.selcuk.edu.tr/testapi/test-verileri) bulunur. Öğrenci girişi öğrenci numarasıyla yapılır; personel girişi kurumsal e-posta adresini kullanır.

## Docker ile çalıştırma

Repo kökünde Compose değişkenlerini sağlayan `.env` dosyası gerekir. Ardından:

```bash
docker compose up --build
```

Varsayılan adresler:

- Frontend: <http://localhost:5173>
- Uygulama API'si: <http://localhost:3000>
- API dokümantasyonu: <http://localhost:3000/api-docs/>
- Sağlık kontrolü: <http://localhost:3000/health>
- Resmi Test API dokümantasyonu: <https://tf.selcuk.edu.tr/testapi/openapi.json>

## Uygulama API uç noktaları

- `POST /api/v1/auth/login` — Üniversite hesabını doğrular ve uygulama JWT'si döndürür.
- `GET /api/v1/auth/me` — Etkin oturumun kullanıcı bilgisini döndürür.
- `GET /api/v1/advisors/me/students` — Danışmanın öğrencilerini ve kayıtlı form alanlarını döndürür.
- `GET/POST /api/v1/advisors/me/students/:studentNo/notes` — Öğrenci notlarını listeler veya yeni not ekler.
- `PATCH/DELETE /api/v1/advisors/me/students/:studentNo/notes/:noteId` — Notu günceller veya siler.
- `GET /api/v1/students/me` — Giriş yapan öğrencinin akademik kaydını ve formunu döndürür.
- `PUT /api/v1/students/me/form` — Öğrencinin düzenlenebilir form alanlarını kaydeder.
- `GET /api/v1/students/:ogrenci_no` — Öğrenci kaydını ve form alanlarını döndürür.

Form ve not verileri için üniversite Test API'sinde yazma işlemi yapılmaz.
