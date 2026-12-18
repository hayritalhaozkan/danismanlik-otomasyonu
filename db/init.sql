CREATE TABLE IF NOT EXISTS ogrenci_formlari (
    ogrenci_id BIGINT PRIMARY KEY,
    ogrenci_no VARCHAR(32) UNIQUE,
    form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ogrenci_notlari (
    id SERIAL PRIMARY KEY,
    ogrenci_no VARCHAR(32) NOT NULL,
    not_turu VARCHAR(40) NOT NULL,
    icerik TEXT NOT NULL,
    yazan_danisman_sicil_no VARCHAR(150) NOT NULL,
    yazan_danisman_ad_soyad VARCHAR(150) NOT NULL,
    guncelleyen_danisman_sicil_no VARCHAR(150),
    guncelleyen_danisman_ad_soyad VARCHAR(150),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ogrenci_notlari_ogrenci
    ON ogrenci_notlari(ogrenci_no, olusturulma_tarihi DESC);

CREATE TABLE IF NOT EXISTS burs_kriterleri (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    kriterler JSONB NOT NULL DEFAULT '{}'::jsonb,
    guncelleyen_ad_soyad VARCHAR(150),
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS danisman_gorusme_saatleri (
    id SERIAL PRIMARY KEY,
    danisman_eposta VARCHAR(150) NOT NULL,
    danisman_ad_soyad VARCHAR(150) NOT NULL,
    gun VARCHAR(20) NOT NULL,
    baslangic_saati VARCHAR(5) NOT NULL,
    bitis_saati VARCHAR(5) NOT NULL,
    yer VARCHAR(150) NOT NULL DEFAULT '',
    aciklama VARCHAR(255) NOT NULL DEFAULT '',
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_danisman_gorusme_saatleri_eposta
    ON danisman_gorusme_saatleri(danisman_eposta, gun, baslangic_saati);

CREATE TABLE IF NOT EXISTS duyuru_turleri (
    id SMALLINT PRIMARY KEY,
    kod VARCHAR(30) NOT NULL UNIQUE,
    ad VARCHAR(80) NOT NULL
);

INSERT INTO duyuru_turleri (id, kod, ad) VALUES
    (1, 'NORMAL', 'Duyuru'),
    (2, 'BELGE', 'Belge Duyurusu')
ON CONFLICT (id) DO UPDATE SET
    kod = EXCLUDED.kod,
    ad = EXCLUDED.ad;

CREATE TABLE IF NOT EXISTS belge_duyurulari (
    id SERIAL PRIMARY KEY,
    duyuru_turu_id SMALLINT NOT NULL DEFAULT 2 REFERENCES duyuru_turleri(id),
    danisman_eposta VARCHAR(150) NOT NULL,
    danisman_ad_soyad VARCHAR(150) NOT NULL,
    baslik VARCHAR(180) NOT NULL,
    aciklama TEXT NOT NULL DEFAULT '',
    izinli_dosya_turleri JSONB NOT NULL DEFAULT '["PDF","IMAGE","WORD"]'::jsonb,
    hedef_ogrenciler JSONB DEFAULT NULL,
    baslangic_tarihi TIMESTAMP WITH TIME ZONE,
    bitis_tarihi TIMESTAMP WITH TIME ZONE,
    silindi_mi BOOLEAN NOT NULL DEFAULT FALSE,
    silinme_tarihi TIMESTAMP WITH TIME ZONE,
    silen_eposta VARCHAR(150),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_belge_duyurulari_danisman
    ON belge_duyurulari(danisman_eposta, duyuru_turu_id, olusturulma_tarihi DESC, id DESC);

CREATE TABLE IF NOT EXISTS duyuru_okumalari (
    duyuru_id INTEGER NOT NULL REFERENCES belge_duyurulari(id) ON DELETE CASCADE,
    ogrenci_no VARCHAR(32) NOT NULL,
    okunma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (duyuru_id, ogrenci_no)
);

CREATE INDEX IF NOT EXISTS idx_duyuru_okumalari_ogrenci
    ON duyuru_okumalari(ogrenci_no, okunma_tarihi DESC);

CREATE TABLE IF NOT EXISTS ogrenci_belgeleri (
    id SERIAL PRIMARY KEY,
    duyuru_id INTEGER REFERENCES belge_duyurulari(id) ON DELETE CASCADE,
    ogrenci_no VARCHAR(32) NOT NULL,
    ogrenci_ad_soyad VARCHAR(150) NOT NULL,
    danisman_eposta VARCHAR(150) NOT NULL,
    belge_turu VARCHAR(60) NOT NULL DEFAULT 'DIGER',
    aciklama VARCHAR(255) NOT NULL DEFAULT '',
    dosya_adi VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL,
    dosya_boyutu INTEGER NOT NULL,
    dosya_icerik BYTEA NOT NULL,
    silindi_mi BOOLEAN NOT NULL DEFAULT FALSE,
    silinme_tarihi TIMESTAMP WITH TIME ZONE,
    silen_eposta VARCHAR(150),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ogrenci_belgeleri_danisman
    ON ogrenci_belgeleri(danisman_eposta, olusturulma_tarihi DESC);

CREATE INDEX IF NOT EXISTS idx_ogrenci_belgeleri_ogrenci
    ON ogrenci_belgeleri(ogrenci_no, olusturulma_tarihi DESC);

CREATE TABLE IF NOT EXISTS ogrenci_kayitlari (
    ogrenci_no VARCHAR(32) PRIMARY KEY,
    ad_soyad VARCHAR(180) NOT NULL DEFAULT '',
    fakulte VARCHAR(180) NOT NULL DEFAULT '',
    bolum VARCHAR(180) NOT NULL DEFAULT '',
    birimkod VARCHAR(64) NOT NULL DEFAULT '',
    sinif SMALLINT,
    gano NUMERIC(4,2),
    ogrenim_durumu VARCHAR(80) NOT NULL DEFAULT '',
    danisman_eposta VARCHAR(150) NOT NULL DEFAULT '',
    danisman_ad_soyad VARCHAR(180) NOT NULL DEFAULT '',
    obs_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    arsivli BOOLEAN NOT NULL DEFAULT FALSE,
    arsiv_kaynagi VARCHAR(20),
    arsiv_nedeni VARCHAR(255) NOT NULL DEFAULT '',
    arsivleyen_eposta VARCHAR(150),
    arsivleyen_ad_soyad VARCHAR(180),
    arsivlenme_tarihi TIMESTAMP WITH TIME ZONE,
    arsivden_cikma_tarihi TIMESTAMP WITH TIME ZONE,
    son_gorulme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ogrenci_kayitlari_arsivli
    ON ogrenci_kayitlari(arsivli, arsivlenme_tarihi DESC);
CREATE INDEX IF NOT EXISTS idx_ogrenci_kayitlari_danisman
    ON ogrenci_kayitlari(danisman_eposta, arsivli);
CREATE INDEX IF NOT EXISTS idx_ogrenci_kayitlari_bolum
    ON ogrenci_kayitlari(bolum, arsivli);

CREATE TABLE IF NOT EXISTS sistem_ayarlari (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    university_data_api_url VARCHAR(500),
    guncelleyen_ad_soyad VARCHAR(150),
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ogrenci_belgeleri_duyuru
    ON ogrenci_belgeleri(duyuru_id, ogrenci_no);

CREATE TABLE IF NOT EXISTS sistem_loglari (
    id BIGSERIAL PRIMARY KEY,
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    seviye VARCHAR(16) NOT NULL DEFAULT 'INFO',
    kategori VARCHAR(40) NOT NULL,
    eylem VARCHAR(80) NOT NULL,
    durum VARCHAR(20) NOT NULL DEFAULT 'BASARILI',
    aktor_id VARCHAR(150) NOT NULL DEFAULT '',
    aktor_ad_soyad VARCHAR(180) NOT NULL DEFAULT '',
    aktor_rol VARCHAR(32) NOT NULL DEFAULT '',
    hedef_tipi VARCHAR(40) NOT NULL DEFAULT '',
    hedef_id VARCHAR(120) NOT NULL DEFAULT '',
    mesaj VARCHAR(500) NOT NULL DEFAULT '',
    istek_id VARCHAR(64) NOT NULL DEFAULT '',
    http_metot VARCHAR(10) NOT NULL DEFAULT '',
    http_yol VARCHAR(255) NOT NULL DEFAULT '',
    http_durum SMALLINT,
    ip_adresi VARCHAR(64) NOT NULL DEFAULT '',
    kullanici_ajani VARCHAR(255) NOT NULL DEFAULT '',
    detay JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_sistem_loglari_tarih
    ON sistem_loglari(olusturulma_tarihi DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_sistem_loglari_kategori_tarih
    ON sistem_loglari(kategori, olusturulma_tarihi DESC);
CREATE INDEX IF NOT EXISTS idx_sistem_loglari_eylem_tarih
    ON sistem_loglari(eylem, olusturulma_tarihi DESC);
CREATE INDEX IF NOT EXISTS idx_sistem_loglari_aktor
    ON sistem_loglari(aktor_id, olusturulma_tarihi DESC);
CREATE INDEX IF NOT EXISTS idx_sistem_loglari_hedef
    ON sistem_loglari(hedef_tipi, hedef_id, olusturulma_tarihi DESC);
CREATE INDEX IF NOT EXISTS idx_sistem_loglari_seviye
    ON sistem_loglari(seviye, olusturulma_tarihi DESC);

-- Öğrenci Bilgi Formu Alan Bazlı Değişiklik Geçmişi (KVKK sonrası güncellemeler)
CREATE TABLE IF NOT EXISTS ogrenci_form_degisiklikleri (
    id BIGSERIAL PRIMARY KEY,
    ogrenci_no VARCHAR(32) NOT NULL,
    alan_adi VARCHAR(100) NOT NULL,
    eski_deger JSONB,
    yeni_deger JSONB,
    degistiren_id VARCHAR(150),
    islem_id VARCHAR(64),
    degistirme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ogrenci_form_degisiklikleri_ogrenci
    ON ogrenci_form_degisiklikleri(ogrenci_no, degistirme_tarihi DESC, id DESC);
