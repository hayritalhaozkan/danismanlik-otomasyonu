-- ==============================================================================
-- Selçuk Üniversitesi Teknoloji Fakültesi Öğrenci Danışmanlık Otomasyonu
-- Veritabanı Şeması ve Başlangıç (Mock) Verileri
-- ==============================================================================

-- Mevcut tabloları temizle
DROP TABLE IF EXISTS kullanicilar CASCADE;
DROP TABLE IF EXISTS ogrenciler CASCADE;
DROP TABLE IF EXISTS danismanlar CASCADE;
DROP TABLE IF EXISTS bolumler CASCADE;
DROP TABLE IF EXISTS fakulteler CASCADE;

-- 1. FAKÜLTELER TABLOSU
CREATE TABLE fakulteler (
    id SERIAL PRIMARY KEY,
    ad VARCHAR(150) NOT NULL,
    kod VARCHAR(20) NOT NULL UNIQUE,
    dekan_ad VARCHAR(100),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. BÖLÜMLER TABLOSU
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

-- 3. DANIŞMANLAR TABLOSU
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

-- 4. ÖĞRENCİLER TABLOSU
CREATE TABLE ogrenciler (
    id SERIAL PRIMARY KEY,
    danisman_id INT NOT NULL,
    ogrenci_no VARCHAR(20) NOT NULL UNIQUE,
    ad_soyad VARCHAR(100) NOT NULL,
    sinif INT NOT NULL CHECK (sinif >= 1 AND sinif <= 4),
    gno NUMERIC(3, 2) NOT NULL CHECK (gno >= 0.00 AND gno <= 4.00),
    tc_kimlik VARCHAR(11) NOT NULL UNIQUE,
    eposta VARCHAR(100) NOT NULL UNIQUE,
    telefon VARCHAR(20) NOT NULL,
    durum VARCHAR(20) NOT NULL DEFAULT 'Aktif',
    kayit_tarihi DATE NOT NULL DEFAULT CURRENT_DATE,
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ogrenciler_danisman FOREIGN KEY (danisman_id) 
        REFERENCES danismanlar(id) ON DELETE CASCADE
);

-- 5. KULLANICILAR (AUTH / OTURUM YÖNETİMİ) TABLOSU
CREATE TABLE kullanicilar (
    id SERIAL PRIMARY KEY,
    kullanici_adi VARCHAR(100) NOT NULL UNIQUE,
    sifre VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('DANISMAN', 'OGRENCI')),
    referans_id INT NOT NULL, -- danismanlar(id) veya ogrenciler(id)
    aktif BOOLEAN DEFAULT TRUE,
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- İndeksler (Sorgu performansı ve API-First hız optimizasyonu için)
CREATE INDEX idx_bolumler_fakulte_id ON bolumler(fakulte_id);
CREATE INDEX idx_danismanlar_bolum_id ON danismanlar(bolum_id);
CREATE INDEX idx_ogrenciler_danisman_id ON ogrenciler(danisman_id);
CREATE INDEX idx_ogrenciler_ogrenci_no ON ogrenciler(ogrenci_no);
CREATE INDEX idx_kullanicilar_kullanici_adi ON kullanicilar(kullanici_adi);

-- ==============================================================================
-- SAHTE (MOCK / SEED) VERİLERİN EKLENMESİ
-- ==============================================================================

-- 1 Fakülte Ekle (Teknoloji Fakültesi)
INSERT INTO fakulteler (id, ad, kod, dekan_ad) 
VALUES (1, 'Teknoloji Fakültesi', 'TEKF', 'Prof. Dr. Şakir Taşdemir');

-- 1 Bölüm Ekle (Bilgisayar Mühendisliği)
INSERT INTO bolumler (id, fakulte_id, ad, kod, bolum_baskani) 
VALUES (1, 1, 'Bilgisayar Mühendisliği', 'CENG', 'Prof. Dr. Fatih Başçiftçi');

-- 1 Danışman Ekle (Dr. Öğr. Üyesi Ahmet Yılmaz)
INSERT INTO danismanlar (id, bolum_id, unvan, ad_soyad, eposta, telefon, oda_no) 
VALUES (1, 1, 'Dr. Öğr. Üyesi', 'Ahmet Yılmaz', 'ayilmaz@selcuk.edu.tr', '+90 332 223 3344', 'D-204');

-- 3 Aktif Öğrenci Ekle
INSERT INTO ogrenciler (id, danisman_id, ogrenci_no, ad_soyad, sinif, gno, tc_kimlik, eposta, telefon, durum, kayit_tarihi)
VALUES 
(
    1,
    1, 
    '213301001', 
    'Ali Kaya', 
    3, 
    3.42, 
    '12345678901', 
    'ali.kaya@ogr.selcuk.edu.tr', 
    '+90 555 111 2233', 
    'Aktif', 
    '2021-09-15'
),
(
    2,
    1, 
    '213301002', 
    'Ayşe Demir', 
    2, 
    3.85, 
    '23456789012', 
    'ayse.demir@ogr.selcuk.edu.tr', 
    '+90 555 222 3344', 
    'Aktif', 
    '2022-09-20'
),
(
    3,
    1, 
    '213301003', 
    'Mehmet Çelik', 
    4, 
    2.91, 
    '34567890123', 
    'mehmet.celik@ogr.selcuk.edu.tr', 
    '+90 555 333 4455', 
    'Aktif', 
    '2020-09-10'
);

-- Mock Kullanıcıları Ekle (Demo Şifre: selcuk123)
INSERT INTO kullanicilar (kullanici_adi, sifre, rol, referans_id)
VALUES 
('ayilmaz@selcuk.edu.tr', 'selcuk123', 'DANISMAN', 1),
('213301001', 'selcuk123', 'OGRENCI', 1),
('213301002', 'selcuk123', 'OGRENCI', 2),
('213301003', 'selcuk123', 'OGRENCI', 3);

-- Otomatik ID Sequence Senkronizasyonu
SELECT setval('fakulteler_id_seq', (SELECT MAX(id) FROM fakulteler));
SELECT setval('bolumler_id_seq', (SELECT MAX(id) FROM bolumler));
SELECT setval('danismanlar_id_seq', (SELECT MAX(id) FROM danismanlar));
SELECT setval('ogrenciler_id_seq', (SELECT MAX(id) FROM ogrenciler));
SELECT setval('kullanicilar_id_seq', (SELECT MAX(id) FROM kullanicilar));
