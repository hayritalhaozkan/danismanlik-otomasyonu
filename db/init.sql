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

CREATE TABLE IF NOT EXISTS belge_duyurulari (
    id SERIAL PRIMARY KEY,
    danisman_eposta VARCHAR(150) NOT NULL,
    danisman_ad_soyad VARCHAR(150) NOT NULL,
    baslik VARCHAR(180) NOT NULL,
    aciklama TEXT NOT NULL DEFAULT '',
    izinli_dosya_turleri JSONB NOT NULL DEFAULT '["PDF","IMAGE","WORD"]'::jsonb,
    baslangic_tarihi TIMESTAMP WITH TIME ZONE NOT NULL,
    bitis_tarihi TIMESTAMP WITH TIME ZONE NOT NULL,
    silindi_mi BOOLEAN NOT NULL DEFAULT FALSE,
    silinme_tarihi TIMESTAMP WITH TIME ZONE,
    silen_eposta VARCHAR(150),
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_belge_duyurulari_danisman
    ON belge_duyurulari(danisman_eposta, baslangic_tarihi DESC, id DESC);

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

CREATE INDEX IF NOT EXISTS idx_ogrenci_belgeleri_duyuru
    ON ogrenci_belgeleri(duyuru_id, ogrenci_no);
