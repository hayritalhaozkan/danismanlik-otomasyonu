CREATE TABLE IF NOT EXISTS ogrenci_formlari (
    ogrenci_id INT PRIMARY KEY,
    form_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    guncellenme_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS duyurular (
    id SERIAL PRIMARY KEY,
    danisman_id INT NOT NULL,
    danisman_ad_soyad VARCHAR(150),
    baslik VARCHAR(160) NOT NULL,
    icerik TEXT NOT NULL,
    olusturulma_tarihi TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS duyuru_alicilari (
    duyuru_id INT NOT NULL REFERENCES duyurular(id) ON DELETE CASCADE,
    ogrenci_id INT NOT NULL,
    PRIMARY KEY (duyuru_id, ogrenci_id)
);

CREATE INDEX IF NOT EXISTS idx_duyuru_alicilari_ogrenci
    ON duyuru_alicilari(ogrenci_id, duyuru_id);
CREATE INDEX IF NOT EXISTS idx_duyurular_danisman
    ON duyurular(danisman_id, olusturulma_tarihi DESC);

INSERT INTO ogrenci_formlari (ogrenci_id, form_data)
SELECT id,
       jsonb_build_object(
           'kan_grubu', 'A Rh+',
           'cep_tel_no', '+90 555 111 2233',
           'eposta', 'ogrenci' || id || '.demo@ogr.selcuk.edu.tr',
           'ikamet_turu', 'KYK Yurdu',
           'adres', 'Bosna Hersek Mah. Selçuklu / KONYA',
           'aile_adres_telefon', 'Konya - 0332 000 0000',
           'engel_durumu', 'YOK',
           'engel_orani', '',
           'engel_aciklama', '',
           'kronik_hastalik_durumu', 'YOK',
           'kronik_hastalik_aciklama', '',
           'sehit_gazi_cocugu', 'HAYIR',
           'yetistirme_yurdu', 'HAYIR',
           'anne_ad_soyad', 'Örnek Anne',
           'anne_tel', '+90 555 444 3322',
           'anne_meslek', 'Ev Hanımı',
           'anne_sosyal_guvence', 'VAR',
           'anne_isyeri', '-',
           'anne_aylik_gelir', 0,
           'anne_ogrenim_durumu', 'Lise',
           'anne_hayatta', 'SAĞ',
           'anne_vefat_yili', '',
           'baba_ad_soyad', 'Örnek Baba',
           'baba_tel', '+90 555 333 2211',
           'baba_meslek', 'Memur',
           'baba_sosyal_guvence', 'VAR',
           'baba_isyeri', 'Kamu Kurumu',
           'baba_aylik_gelir', 48000,
           'baba_ogrenim_durumu', 'Lisans',
           'baba_hayatta', 'SAĞ',
           'baba_vefat_yili', '',
           'anne_baba_birlikte_mi', 'BİRLİKTE',
           'ailede_engelli_birey', 'YOK',
           'ailede_engelli_aciklama', '',
           'aile_aylik_gelir', 48000,
           'aile_oturdugu_ev', 'KENDİ EVİ',
           'aile_mulkleri', 'Araba',
           'kardes_okul_oncesi_ilkogretim', 1,
           'kardes_lise', 0,
           'kardes_uni_kent_ici', 0,
           'kardes_uni_kent_disi', 1,
           'toplam_kardes_sayisi', 2,
           'burs_aliyor_mu', 'HAYIR',
           'burs_miktari', 0,
           'ogrenim_kredisi_aliyor_mu', 'EVET',
           'ogrenim_kredisi_miktari', 2000,
           'calisiyor_musunuz', 'HAYIR',
           'calisma_gelir_miktari', 0
       )
FROM generate_series(1, 6) AS id
ON CONFLICT (ogrenci_id) DO NOTHING;
