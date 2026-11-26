-- ==============================================================================
-- Selçuk Üniversitesi Teknoloji Fakültesi Öğrenci Danışmanlık Otomasyonu
-- Öğrenci Bilgi Formu (TF-ÖİŞL-13) Uyumlu Veritabanı Şeması
-- ==============================================================================

DROP TABLE IF EXISTS kullanicilar CASCADE;
DROP TABLE IF EXISTS ogrenciler CASCADE;
DROP TABLE IF EXISTS danismanlar CASCADE;
DROP TABLE IF EXISTS bolumler CASCADE;
DROP TABLE IF EXISTS fakulteler CASCADE;

-- 1. FAKÜLTELER
CREATE TABLE fakulteler (
    id SERIAL PRIMARY KEY,
    ad VARCHAR(150) NOT NULL,
    kod VARCHAR(20) NOT NULL UNIQUE,
    dekan_ad VARCHAR(100),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. BÖLÜMLER
CREATE TABLE bolumler (
    id SERIAL PRIMARY KEY,
    fakulte_id INT NOT NULL,
    ad VARCHAR(150) NOT NULL,
    kod VARCHAR(20) NOT NULL UNIQUE,
    bolum_baskani VARCHAR(100),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bolumler_fakulte FOREIGN KEY (fakulte_id) 
        REFERENCES fakulteler(id) ON DELETE CASCADE
);

-- 3. DANIŞMANLAR
CREATE TABLE danismanlar (
    id SERIAL PRIMARY KEY,
    bolum_id INT NOT NULL,
    unvan VARCHAR(50) NOT NULL,
    ad_soyad VARCHAR(100) NOT NULL,
    eposta VARCHAR(100) NOT NULL UNIQUE,
    telefon VARCHAR(20),
    oda_no VARCHAR(20),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_danismanlar_bolum FOREIGN KEY (bolum_id) 
        REFERENCES bolumler(id) ON DELETE CASCADE
);

-- 4. ÖĞRENCİLER (TF-ÖİŞL-13 Formu Bilgileri)
CREATE TABLE ogrenciler (
    id SERIAL PRIMARY KEY,
    danisman_id INT NOT NULL,
    
    -- ÖBS'den Gelen Alanlar (Salt-Okunur / Sistem Kontrollü)
    ogrenci_no VARCHAR(20) NOT NULL UNIQUE,
    ad_soyad VARCHAR(100) NOT NULL,
    tc_kimlik VARCHAR(11) NOT NULL UNIQUE,
    sinif INT NOT NULL DEFAULT 1 CHECK (sinif >= 1 AND sinif <= 4),
    ogretim_turu VARCHAR(10) NOT NULL DEFAULT 'N.Ö.', -- 'N.Ö.', 'İ.Ö.'
    dogum_yeri_tarihi VARCHAR(100) DEFAULT 'Konya / 2002',
    uyruk VARCHAR(50) DEFAULT 'T.C.',
    onceki_mezun_okul VARCHAR(150) DEFAULT 'Konya Meram Fen Lisesi',
    durum VARCHAR(20) NOT NULL DEFAULT 'Aktif',
    kayit_tarihi DATE NOT NULL DEFAULT CURRENT_DATE,

    -- İletişim & Kişisel Bilgiler (Öğrenci Güncelleyebilir)
    kan_grubu VARCHAR(10) DEFAULT 'A Rh+',
    cep_tel_no VARCHAR(20) NOT NULL DEFAULT '+90 555 111 2233',
    eposta VARCHAR(100) NOT NULL UNIQUE,
    ikamet_turu VARCHAR(50) DEFAULT 'KYK Yurdu', -- 'Ev', 'KYK Yurdu', 'Özel Yurt', 'Diğer'
    adres TEXT DEFAULT 'Bosna Hersek Mah. Mesaj Cad. Selçuklu / KONYA',
    aile_adres_telefon TEXT DEFAULT 'İstasyon Mah. Gazi Cad. No:12 Ereğli / KONYA - 0332 713 0000',

    -- Özel & Sağlık Durumları (Öğrenci Güncelleyebilir)
    engel_durumu VARCHAR(10) DEFAULT 'YOK', -- 'YOK', 'VAR'
    engel_orani VARCHAR(20) DEFAULT '',
    engel_aciklama VARCHAR(255) DEFAULT '',
    kronik_hastalik_durumu VARCHAR(10) DEFAULT 'YOK', -- 'YOK', 'VAR'
    kronik_hastalik_aciklama VARCHAR(255) DEFAULT '',
    sehit_gazi_cocugu VARCHAR(10) DEFAULT 'HAYIR', -- 'EVET', 'HAYIR'
    yetistirme_yurdu VARCHAR(10) DEFAULT 'HAYIR', -- 'EVET', 'HAYIR'

    -- Anne Bilgileri (Öğrenci Güncelleyebilir)
    anne_ad_soyad VARCHAR(100) DEFAULT 'Fatma Kaya',
    anne_tel VARCHAR(20) DEFAULT '+90 555 444 3322',
    anne_meslek VARCHAR(100) DEFAULT 'Ev Hanımı',
    anne_sosyal_guvence VARCHAR(10) DEFAULT 'VAR', -- 'VAR', 'YOK'
    anne_isyeri VARCHAR(150) DEFAULT '-',
    anne_aylik_gelir NUMERIC(10, 2) DEFAULT 0,
    anne_ogrenim_durumu VARCHAR(50) DEFAULT 'Lise',
    anne_hayatta VARCHAR(10) DEFAULT 'SAĞ', -- 'SAĞ', 'VEFAT'
    anne_vefat_yili VARCHAR(10) DEFAULT '',

    -- Baba Bilgileri (Öğrenci Güncelleyebilir)
    baba_ad_soyad VARCHAR(100) DEFAULT 'Mehmet Kaya',
    baba_tel VARCHAR(20) DEFAULT '+90 555 333 2211',
    baba_meslek VARCHAR(100) DEFAULT 'Memur',
    baba_sosyal_guvence VARCHAR(10) DEFAULT 'VAR', -- 'VAR', 'YOK'
    baba_isyeri VARCHAR(150) DEFAULT 'Devlet Demiryolları',
    baba_aylik_gelir NUMERIC(10, 2) DEFAULT 48000,
    baba_ogrenim_durumu VARCHAR(50) DEFAULT 'Lisans',
    baba_hayatta VARCHAR(10) DEFAULT 'SAĞ', -- 'SAĞ', 'VEFAT'
    baba_vefat_yili VARCHAR(10) DEFAULT '',

    -- Aile Sosyo-Ekonomik Durumu (Öğrenci Güncelleyebilir)
    anne_baba_birlikte_mi VARCHAR(20) DEFAULT 'BİRLİKTE', -- 'BİRLİKTE', 'BOŞANMIŞ', 'AYRI'
    ailede_engelli_birey VARCHAR(20) DEFAULT 'YOK', -- 'YOK', 'ANNE', 'BABA', 'KARDEŞ'
    ailede_engelli_aciklama VARCHAR(255) DEFAULT '',
    aile_aylik_gelir NUMERIC(10, 2) DEFAULT 48000,
    aile_oturdugu_ev VARCHAR(100) DEFAULT 'KENDİ EVİ', -- 'KENDİ EVİ', 'LOJMAN', 'KİRA', 'KREDİ ÖDEMELİ KENDİ EVİ'
    aile_mulkleri TEXT DEFAULT 'Araba',

    -- Kardeş Sayıları (Öğrenci Güncelleyebilir)
    kardes_okul_oncesi_ilkogretim INT DEFAULT 1,
    kardes_lise INT DEFAULT 0,
    kardes_uni_kent_ici INT DEFAULT 0,
    kardes_uni_kent_disi INT DEFAULT 1,
    toplam_kardes_sayisi INT DEFAULT 2,

    -- Burs, Kredi & Çalışma Durumu (Öğrenci Güncelleyebilir)
    burs_aliyor_mu VARCHAR(10) DEFAULT 'HAYIR', -- 'EVET', 'HAYIR'
    burs_miktari NUMERIC(10, 2) DEFAULT 0,
    ogrenim_kredisi_aliyor_mu VARCHAR(10) DEFAULT 'EVET', -- 'EVET', 'HAYIR'
    ogrenim_kredisi_miktari NUMERIC(10, 2) DEFAULT 2000,
    calisiyor_musunuz VARCHAR(10) DEFAULT 'HAYIR', -- 'EVET', 'HAYIR'
    calisma_gelir_miktari NUMERIC(10, 2) DEFAULT 0,

    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ogrenciler_danisman FOREIGN KEY (danisman_id) 
        REFERENCES danismanlar(id) ON DELETE CASCADE
);

-- 5. KULLANICILAR (AUTH)
CREATE TABLE kullanicilar (
    id SERIAL PRIMARY KEY,
    kullanici_adi VARCHAR(100) NOT NULL UNIQUE,
    sifre VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('DANISMAN', 'OGRENCI')),
    referans_id INT NOT NULL,
    aktif BOOLEAN DEFAULT TRUE,
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- İndeksler
CREATE INDEX idx_bolumler_fakulte_id ON bolumler(fakulte_id);
CREATE INDEX idx_danismanlar_bolum_id ON danismanlar(bolum_id);
CREATE INDEX idx_ogrenciler_danisman_id ON ogrenciler(danisman_id);
CREATE INDEX idx_ogrenciler_ogrenci_no ON ogrenciler(ogrenci_no);
CREATE INDEX idx_kullanicilar_kullanici_adi ON kullanicilar(kullanici_adi);

-- ==============================================================================
-- SAHTE (MOCK) BAŞLANGIÇ VERİLERİ
-- ==============================================================================

INSERT INTO fakulteler (id, ad, kod, dekan_ad) 
VALUES
    (1, 'Teknoloji Fakültesi', 'TEKF', 'Prof. Dr. Şakir Taşdemir'),
    (2, 'Edebiyat Fakültesi', 'EDEB', 'Prof. Dr. Örnek Dekan');

INSERT INTO bolumler (id, fakulte_id, ad, kod, bolum_baskani) 
VALUES
    (1, 1, 'Bilgisayar Mühendisliği', 'CENG', 'Prof. Dr. Fatih Başçiftçi'),
    (2, 2, 'Türk Dili ve Edebiyatı', 'TDE', 'Prof. Dr. Örnek Bölüm Başkanı');

INSERT INTO danismanlar (id, bolum_id, unvan, ad_soyad, eposta, telefon, oda_no)
VALUES
    (1, 1, 'Dr. Öğr. Üyesi', 'Ahmet Yılmaz', 'ayilmaz@selcuk.edu.tr', '+90 332 223 3344', 'D-204'),
    (2, 2, 'Dr. Öğr. Üyesi', 'Zeynep Arslan', 'zeynep.arslan@selcuk.edu.tr', '+90 332 223 4400', 'E-108');

-- 3 Öğrenci Ekle (Form alanları doldurulmuş olarak)
INSERT INTO ogrenciler (
    id, danisman_id, ogrenci_no, ad_soyad, tc_kimlik, sinif, ogretim_turu, dogum_yeri_tarihi, uyruk, onceki_mezun_okul,
    kan_grubu, cep_tel_no, eposta, ikamet_turu, adres, aile_adres_telefon,
    engel_durumu, engel_orani, engel_aciklama, kronik_hastalik_durumu, kronik_hastalik_aciklama, sehit_gazi_cocugu, yetistirme_yurdu,
    anne_ad_soyad, anne_tel, anne_meslek, anne_sosyal_guvence, anne_isyeri, anne_aylik_gelir, anne_ogrenim_durumu, anne_hayatta, anne_vefat_yili,
    baba_ad_soyad, baba_tel, baba_meslek, baba_sosyal_guvence, baba_isyeri, baba_aylik_gelir, baba_ogrenim_durumu, baba_hayatta, baba_vefat_yili,
    anne_baba_birlikte_mi, ailede_engelli_birey, ailede_engelli_aciklama, aile_aylik_gelir, aile_oturdugu_ev, aile_mulkleri,
    kardes_okul_oncesi_ilkogretim, kardes_lise, kardes_uni_kent_ici, kardes_uni_kent_disi, toplam_kardes_sayisi,
    burs_aliyor_mu, burs_miktari, ogrenim_kredisi_aliyor_mu, ogrenim_kredisi_miktari, calisiyor_musunuz, calisma_gelir_miktari
) VALUES 
(
    1, 1, '213301001', 'Ali Kaya', '12345678901', 3, 'N.Ö.', 'Konya / 2002', 'T.C.', 'Konya Meram Fen Lisesi',
    'A Rh+', '+90 555 111 2233', 'ali.kaya@ogr.selcuk.edu.tr', 'KYK Yurdu', 'Bosna Hersek Mah. Mesaj Cad. Selçuklu / KONYA', 'İstasyon Mah. Gazi Cad. No:12 Ereğli / KONYA - 0332 713 0000',
    'YOK', '', '', 'YOK', '', 'HAYIR', 'HAYIR',
    'Fatma Kaya', '+90 555 444 3322', 'Ev Hanımı', 'VAR', '-', 0, 'Lise', 'SAĞ', '',
    'Mehmet Kaya', '+90 555 333 2211', 'Memur', 'VAR', 'Devlet Demiryolları', 48000, 'Lisans', 'SAĞ', '',
    'BİRLİKTE', 'YOK', '', 48000, 'KENDİ EVİ', 'Araba',
    1, 0, 0, 1, 2,
    'HAYIR', 0, 'EVET', 2000, 'HAYIR', 0
),
(
    2, 1, '213301002', 'Ayşe Demir', '23456789012', 2, 'N.Ö.', 'Ankara / 2003', 'T.C.', 'Ankara Atatürk Lisesi',
    '0 Rh+', '+90 555 222 3344', 'ayse.demir@ogr.selcuk.edu.tr', 'Ev', 'Yazır Mah. Beyhekim Cad. Selçuklu / KONYA', 'Çankaya Mah. Tunalı Hilmi Cad. ANKARA - 0312 444 0011',
    'YOK', '', '', 'VAR', 'Astım (Alerjik Bronşit)', 'HAYIR', 'HAYIR',
    'Zeynep Demir', '+90 555 666 7788', 'Öğretmen', 'VAR', 'MEB', 42000, 'Lisans', 'SAĞ', '',
    'Hasan Demir', '+90 555 777 8899', 'Mühendis', 'VAR', 'Özel Sektör', 65000, 'Yüksek Lisans', 'SAĞ', '',
    'BİRLİKTE', 'YOK', '', 107000, 'KREDİ ÖDEMELİ KENDİ EVİ', 'Yazlık Ev, Araba',
    0, 1, 1, 0, 2,
    'EVET', 3500, 'HAYIR', 0, 'HAYIR', 0
),
(
    3, 1, '213301003', 'Mehmet Çelik', '34567890123', 4, 'İ.Ö.', 'Antalya / 2001', 'T.C.', 'Antalya Anadolu Lisesi',
    'B Rh+', '+90 555 333 4455', 'mehmet.celik@ogr.selcuk.edu.tr', 'Özel Yurt', 'Akademi Mah. Kampüs İçi Özel Yurt Selçuklu / KONYA', 'Muratpaşa Mah. Lara Cad. ANTALYA - 0242 321 0022',
    'YOK', '', '', 'YOK', '', 'HAYIR', 'HAYIR',
    'Emine Çelik', '+90 555 888 9900', 'Emekli', 'VAR', 'SGK', 20000, 'Ortaokul', 'SAĞ', '',
    'Kemal Çelik', '+90 555 999 0011', 'Esnaf', 'VAR', 'Bağkur', 35000, 'Lise', 'SAĞ', '',
    'BİRLİKTE', 'YOK', '', 55000, 'KİRA', 'Dükkân',
    0, 0, 0, 0, 0,
    'HAYIR', 0, 'EVET', 2000, 'EVET', 12000
);

-- Farklı fakülte ve bölüm için örnek danışman öğrencileri
INSERT INTO ogrenciler (id, danisman_id, ogrenci_no, ad_soyad, tc_kimlik, sinif, eposta)
VALUES
    (4, 2, '223401001', 'Deniz Yıldız', '90000000001', 1, 'ogrenci4.demo@ogr.selcuk.edu.tr'),
    (5, 2, '223401002', 'Ece Aydın', '90000000002', 2, 'ogrenci5.demo@ogr.selcuk.edu.tr'),
    (6, 2, '223401003', 'Mert Şahin', '90000000003', 3, 'ogrenci6.demo@ogr.selcuk.edu.tr');

-- Mock Auth Hesapları
INSERT INTO kullanicilar (kullanici_adi, sifre, rol, referans_id)
VALUES 
('ayilmaz@selcuk.edu.tr', 'selcuk123', 'DANISMAN', 1),
('213301001', 'selcuk123', 'OGRENCI', 1),
('213301002', 'selcuk123', 'OGRENCI', 2),
('213301003', 'selcuk123', 'OGRENCI', 3),
('zeynep.arslan@selcuk.edu.tr', 'selcuk123', 'DANISMAN', 2),
('223401001', 'selcuk123', 'OGRENCI', 4),
('223401002', 'selcuk123', 'OGRENCI', 5),
('223401003', 'selcuk123', 'OGRENCI', 6);

-- Sequence Senkronizasyonu
SELECT setval('fakulteler_id_seq', (SELECT MAX(id) FROM fakulteler));
SELECT setval('bolumler_id_seq', (SELECT MAX(id) FROM bolumler));
SELECT setval('danismanlar_id_seq', (SELECT MAX(id) FROM danismanlar));
SELECT setval('ogrenciler_id_seq', (SELECT MAX(id) FROM ogrenciler));
SELECT setval('kullanicilar_id_seq', (SELECT MAX(id) FROM kullanicilar));
