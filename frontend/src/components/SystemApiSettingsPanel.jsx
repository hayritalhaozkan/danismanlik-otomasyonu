import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Globe,
  RefreshCw,
  RotateCcw,
  Save,
  XCircle
} from 'lucide-react';
import { formatDateTime24 } from '../Time24Inputs.jsx';
import { useToast } from '../ToastContext.jsx';

export default function SystemApiSettingsPanel({ token, apiBaseUrl, onApiUrlChanged }) {
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/system-settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Sistem API ayarları alınamadı.');
      }
      setSettings(data.data);
      setUrlInput(data.data?.data_api_url || '');
    } catch (err) {
      toast.showError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, token, toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestFeedback(null);
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/system-settings/test-api`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ data_api_url: urlInput.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Bağlantı testi başarısız oldu.');
      }
      setTestFeedback({
        ok: true,
        message: `Bağlantı başarılı (${data.data.latencyMs} ms · ${data.data.departmentCount} bölüm doğrulandı).`
      });
    } catch (err) {
      setTestFeedback({
        ok: false,
        message: err.message
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setTestFeedback(null);
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/system-settings/data-api-url`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ data_api_url: urlInput.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Veri API adresi kaydedilemedi.');
      }
      setSettings(data.data);
      setUrlInput(data.data.data_api_url);
      setTestFeedback({
        ok: true,
        message: `Bağlantı doğrulandı (${data.test?.latencyMs ?? 0} ms) ve yeni Veri API adresi anında etkinleştirildi.`
      });
      toast.showSuccess('Veri API adresi başarıyla güncellendi.');
      onApiUrlChanged?.();
    } catch (err) {
      setTestFeedback({
        ok: false,
        message: err.message
      });
      toast.showError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setTestFeedback(null);
    try {
      const res = await fetch(`${apiBaseUrl}/department-head/system-settings/reset-data-api-url`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Varsayılan adrese dönülemedi.');
      }
      setSettings(data.data);
      setUrlInput(data.data.data_api_url);
      toast.showSuccess('Veri API adresi varsayılan (.env) değere sıfırlandı.');
      onApiUrlChanged?.();
    } catch (err) {
      toast.showError(err.message);
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#003366]" />
        <p className="text-xs text-slate-500">API ayarları yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="border-b border-slate-200 pb-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#003366] sm:text-lg">
          <Globe className="h-5 w-5" />
          Sistem Veri API Ayarları
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Öğrenci, danışman ve bölüm bilgilerinin çekildiği Veri API adresini buradan güncelleyebilirsiniz. Kayıt öncesinde otomatik bağlantı testi yapılır; ulaşılamayan adresler kaydedilmez.
        </p>
        {settings?.guncelleyen_ad_soyad && (
          <p className="mt-1 text-[11px] text-slate-500">
            Son güncelleme: {settings.guncelleyen_ad_soyad} · {formatDateTime24(settings.guncellenme_tarihi)}
          </p>
        )}
      </div>

      {/* Düzenlenebilir Veri API formu */}
      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="data-api-url-input" className="text-xs font-bold text-[#003366]">
            Aktif Veri API Adresi
          </label>
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
            settings?.is_custom
              ? 'bg-amber-100 text-amber-800'
              : 'bg-emerald-100 text-emerald-700'
          }`}>
            {settings?.is_custom ? 'Özel Adres Aktif' : 'Varsayılan Aktif'}
          </span>
        </div>

        <input
          id="data-api-url-input"
          type="text"
          required
          value={urlInput}
          onChange={(e) => {
            setUrlInput(e.target.value);
            setTestFeedback(null);
          }}
          placeholder="https://tf.selcuk.edu.tr/testapi"
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 outline-none transition-colors focus:border-[#003366] focus:bg-white focus:ring-2 focus:ring-[#003366]/15"
        />

        {testFeedback && (
          <div className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            testFeedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}>
            {testFeedback.ok
              ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />}
            <span>{testFeedback.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            disabled={testing || saving || resetting || !urlInput.trim()}
            onClick={handleTestConnection}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Test Ediliyor...' : 'Bağlantıyı Test Et'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {settings?.is_custom && (
              <button
                type="button"
                disabled={resetting || saving}
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {resetting ? 'Sıfırlanıyor...' : 'Varsayılana Sıfırla'}
              </button>
            )}

            <button
              type="submit"
              disabled={saving || testing || resetting || !urlInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#003366] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#002244] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Test Edilip Kaydediliyor...' : 'Test Et ve Kaydet'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
