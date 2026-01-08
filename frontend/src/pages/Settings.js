import React, { useState, useEffect, useCallback } from 'react';
import { settingsApi, dataApi } from '../lib/api';
import { toast } from 'sonner';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Settings as SettingsIcon, Globe, Gauge, Download, Upload, MessageSquare, Info, Shield } from 'lucide-react';

export default function Settings() {
  const { language, setLanguage, t } = useLanguage();
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const fetchSettings = useCallback(async () => {
    try {
      const response = await settingsApi.getAll();
      setSettings(response.data);
    } catch (error) {
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSetting = async (key, value) => {
    try {
      await settingsApi.update(key, value);
      setSettings({ ...settings, [key]: value });
      toast.success('Ayar kaydedildi');
    } catch (error) {
      toast.error(t('errorOccurred'));
    }
  };

  const handleExport = async () => {
    try {
      const response = await dataApi.exportAll();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `plategate_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Veriler indirildi');
    } catch (error) {
      toast.error('Export hatasi');
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await dataApi.importPlates(file);
      toast.success('Veriler yuklendi');
      e.target.value = '';
    } catch (error) {
      toast.error('Import hatasi');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="settings-page">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
          Ayarlar
        </h1>
        <p className="text-sm text-zinc-500 mt-1">Sistem yapilandirmasi</p>
      </div>

      <div className="space-y-6">
        {/* Language Settings */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <Globe size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Dil</h3>
              <p className="text-xs text-zinc-500">Arayuz dilini secin</p>
            </div>
          </div>
          <div className="max-w-xs">
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="language-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-800 border-zinc-700">
                <SelectItem value="tr">Turkce</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Quota Settings */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <Gauge size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Kota Sistemi</h3>
              <p className="text-xs text-zinc-500">Daire basina arac limiti</p>
            </div>
          </div>
          <div className="space-y-4 max-w-md">
            <div className="flex items-center justify-between">
              <Label htmlFor="quota_enabled" className="text-sm text-zinc-400">
                Kota Sistemi Aktif
              </Label>
              <Switch
                id="quota_enabled"
                checked={settings.quota_enabled === 'true'}
                onCheckedChange={(checked) => updateSetting('quota_enabled', checked ? 'true' : 'false')}
                data-testid="quota-enabled-switch"
              />
            </div>
            <p className="text-xs text-zinc-500">
              Aktif edildiginde, her daire icin belirlenen arac kotasi uygulanir. 
              Kota doluysa yeni arac giremez. Giris/Cikis kamera tanimlama ozellistirmesi aktif olur.
            </p>
            {settings.quota_enabled === 'true' && (
              <div className="space-y-2 pt-2 border-t border-zinc-800">
                <Label htmlFor="default_quota">Varsayilan Kota (daire basina)</Label>
                <Input
                  id="default_quota"
                  type="number"
                  min="1"
                  max="20"
                  value={settings.default_quota || '4'}
                  onChange={(e) => updateSetting('default_quota', e.target.value)}
                  className="bg-zinc-800 border-zinc-700 w-24"
                  data-testid="default-quota-input"
                />
              </div>
            )}
          </div>
        </div>

        {/* Messages Settings */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
              <MessageSquare size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">LCD Ekran Mesajlari</h3>
              <p className="text-xs text-zinc-500">Giris/cikis ekraninda gosterilecek mesajlar</p>
            </div>
          </div>
          <div className="space-y-4 max-w-md">
            <div className="space-y-2">
              <Label htmlFor="site_name">Site Adi</Label>
              <Input
                id="site_name"
                value={settings.site_name || 'PlateGate'}
                onChange={(e) => updateSetting('site_name', e.target.value)}
                placeholder="PlateGate"
                className="bg-zinc-800 border-zinc-700"
                data-testid="site-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="welcome_message">Hosgeldiniz Mesaji</Label>
              <Input
                id="welcome_message"
                value={settings.welcome_message || 'Hosgeldiniz'}
                onChange={(e) => updateSetting('welcome_message', e.target.value)}
                placeholder="Hosgeldiniz"
                className="bg-zinc-800 border-zinc-700"
                data-testid="welcome-message-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="goodbye_message">Gule Gule Mesaji</Label>
              <Input
                id="goodbye_message"
                value={settings.goodbye_message || 'Gule Gule'}
                onChange={(e) => updateSetting('goodbye_message', e.target.value)}
                placeholder="Gule Gule"
                className="bg-zinc-800 border-zinc-700"
                data-testid="goodbye-message-input"
              />
            </div>
            <p className="text-xs text-zinc-500">
              LCD Display sayfasinda (/lcd) bu mesajlar gosterilir
            </p>
          </div>
        </div>

        {/* Export/Import */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <Download size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Veri Aktar / Yukle</h3>
              <p className="text-xs text-zinc-500">Excel/CSV ile toplu veri islemleri</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <Button onClick={handleExport} variant="outline" className="border-zinc-700" data-testid="export-btn">
              <Download size={16} className="mr-2" />
              Tum Verileri Indir (CSV)
            </Button>
            <div className="relative">
              <input
                type="file"
                accept=".csv"
                onChange={handleImport}
                className="absolute inset-0 opacity-0 cursor-pointer"
                data-testid="import-input"
              />
              <Button variant="outline" className="border-zinc-700">
                <Upload size={16} className="mr-2" />
                Plaka Yukle (CSV)
              </Button>
            </div>
          </div>
          <p className="text-xs text-zinc-500 mt-3">
            CSV formatinda: plate_number, owner_name, owner_surname, apartment_id, status
          </p>
        </div>

        {/* System Info */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-zinc-500/10 text-zinc-400">
              <Info size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Sistem Bilgisi</h3>
              <p className="text-xs text-zinc-500">Uygulama ve versiyon bilgileri</p>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-500">Uygulama</span>
              <span className="text-white font-mono">PlateGate LPR v2.0</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-500">OCR Motoru</span>
              <span className="text-white font-mono">EasyOCR (Python)</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-500">Veritabani</span>
              <span className="text-white font-mono">SQLite</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-500">LCD Display</span>
              <a href="/lcd" target="_blank" className="text-blue-500 hover:underline font-mono">/lcd</a>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-zinc-500">Lisans</span>
              <span className="text-emerald-500 font-mono">Ticari Lisans</span>
            </div>
          </div>
        </div>

        {/* About */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <Shield size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">Hakkinda</h3>
            </div>
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed">
            PlateGate, Turkiye plakalari icin optimize edilmis ticari seviye bir plaka tanima sistemidir.
            EasyOCR tabanli OCR motoru ile yuksek dogruluk orani sunar. CPU ve GPU modlarinda calisabilir.
            RTSP akisi ve webcam destegi ile 1-4 kamera yonetimi yapabilirsiniz.
          </p>
          <div className="mt-4 pt-4 border-t border-zinc-800">
            <p className="text-xs text-zinc-600">
              2024 PlateGate. Tum haklari saklidir.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
