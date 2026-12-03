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
    yazan_danisman_sicil_no VARCHAR(10) NOT NULL,
    yazan_danisman_ad_soyad VARCHAR(150) NOT NULL,
    guncelleyen_danisman_sicil_no VARCHAR(10),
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
