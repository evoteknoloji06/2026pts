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
import { 
  Settings as SettingsIcon, 
  Globe, 
  Gauge, 
  Download, 
  Upload, 
  MessageSquare, 
  Info, 
  Shield,
  Database,
  Monitor,
  Save
} from 'lucide-react';

export default function Settings() {
  const { language, setLanguage, t } = useLanguage();
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('general');
  
  // Local state for LCD messages (to avoid saving on every keystroke)
  const [lcdMessages, setLcdMessages] = useState({
    site_name: '',
    welcome_message: '',
    goodbye_message: ''
  });
  const [lcdDirty, setLcdDirty] = useState(false);
  const [savingLcd, setSavingLcd] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      const response = await settingsApi.getAll();
      setSettings(response.data);
      // Initialize LCD local state
      setLcdMessages({
        site_name: response.data.site_name || 'PlateGate',
        welcome_message: response.data.welcome_message || 'Hosgeldiniz',
        goodbye_message: response.data.goodbye_message || 'Gule Gule'
      });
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

  // Handle LCD message changes (local only, no API call)
  const handleLcdChange = (key, value) => {
    setLcdMessages(prev => ({ ...prev, [key]: value }));
    setLcdDirty(true);
  };

  // Save all LCD messages at once
  const saveLcdMessages = async () => {
    setSavingLcd(true);
    try {
      await settingsApi.updateBulk(lcdMessages);
      setSettings({ ...settings, ...lcdMessages });
      setLcdDirty(false);
      toast.success('LCD mesajlari kaydedildi');
    } catch (error) {
      toast.error('Kayit hatasi');
    } finally {
      setSavingLcd(false);
    }
  };

  const handleExport = async () => {
    try {
      const response = await dataApi.exportExcel();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `plategate_export_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Excel dosyasi indirildi');
    } catch (error) {
      toast.error('Export hatasi');
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const response = await dataApi.importExcel(file);
      toast.success(response.data.message || 'Veriler yuklendi');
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

  const tabs = [
    { id: 'general', label: 'Genel', icon: SettingsIcon },
    { id: 'lcd', label: 'LCD Ekran', icon: Monitor },
    { id: 'data', label: 'Veri Yonetimi', icon: Database },
  ];

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="settings-page">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
          Ayarlar
        </h1>
        <p className="text-sm text-zinc-500 mt-1">Sistem yapilandirmasi</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-zinc-800 pb-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
              ${activeTab === tab.id 
                ? 'bg-blue-600 text-white' 
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'}`}
            data-testid={`tab-${tab.id}`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-6">
        {/* GENERAL TAB */}
        {activeTab === 'general' && (
          <>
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
                  Kota doluysa yeni arac giremez.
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
                  <span className="text-emerald-400 font-mono">OpenVINO + EasyOCR</span>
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
                OpenVINO + EasyOCR tabanli OCR motoru ile yuksek dogruluk ve hiz sunar. 
                CPU ve GPU modlarinda calisabilir. RTSP ve webcam destegi ile 1-4 kamera yonetilebilir.
              </p>
              <div className="mt-4 pt-4 border-t border-zinc-800">
                <p className="text-xs text-zinc-600">
                  2024 PlateGate. Tum haklari saklidir.
                </p>
              </div>
            </div>
          </>
        )}

        {/* LCD TAB */}
        {activeTab === 'lcd' && (
          <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
                <Monitor size={20} />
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
                  value={lcdMessages.site_name}
                  onChange={(e) => handleLcdChange('site_name', e.target.value)}
                  placeholder="PlateGate"
                  className="bg-zinc-800 border-zinc-700"
                  data-testid="site-name-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="welcome_message">Hosgeldiniz Mesaji</Label>
                <Input
                  id="welcome_message"
                  value={lcdMessages.welcome_message}
                  onChange={(e) => handleLcdChange('welcome_message', e.target.value)}
                  placeholder="Hosgeldiniz"
                  className="bg-zinc-800 border-zinc-700"
                  data-testid="welcome-message-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="goodbye_message">Gule Gule Mesaji</Label>
                <Input
                  id="goodbye_message"
                  value={lcdMessages.goodbye_message}
                  onChange={(e) => handleLcdChange('goodbye_message', e.target.value)}
                  placeholder="Gule Gule"
                  className="bg-zinc-800 border-zinc-700"
                  data-testid="goodbye-message-input"
                />
              </div>
              
              <div className="pt-4 border-t border-zinc-800">
                <Button 
                  onClick={saveLcdMessages}
                  disabled={!lcdDirty || savingLcd}
                  className={`${lcdDirty ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-zinc-700'}`}
                  data-testid="save-lcd-btn"
                >
                  <Save size={16} className="mr-2" />
                  {savingLcd ? 'Kaydediliyor...' : 'Kaydet'}
                </Button>
                {lcdDirty && (
                  <span className="ml-3 text-xs text-amber-500">Kaydedilmemis degisiklikler var</span>
                )}
              </div>
              
              <p className="text-xs text-zinc-500 mt-4">
                LCD Display sayfasinda (/lcd) bu mesajlar gosterilir. 
                <a href="/lcd" target="_blank" className="text-blue-500 hover:underline ml-1">Onizle</a>
              </p>
            </div>
          </div>
        )}

        {/* DATA MANAGEMENT TAB */}
        {activeTab === 'data' && (
          <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
                <Database size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-white">Veri Yonetimi</h3>
                <p className="text-xs text-zinc-500">Excel ile toplu veri islemleri</p>
              </div>
            </div>
            
            <div className="space-y-6">
              {/* Export Section */}
              <div className="p-4 bg-zinc-800/50 rounded-lg">
                <h4 className="text-sm font-medium text-white mb-2">Veri Disa Aktar (Excel)</h4>
                <p className="text-xs text-zinc-500 mb-3">
                  Tum site, blok, daire ve plaka verilerini Excel formatinda indirin. 
                  4 sayfa icerir: Siteler, Bloklar, Daireler, Plakalar.
                </p>
                <Button onClick={handleExport} variant="outline" className="border-zinc-700" data-testid="export-btn">
                  <Download size={16} className="mr-2" />
                  Excel Indir (.xlsx)
                </Button>
              </div>
              
              {/* Import Section */}
              <div className="p-4 bg-zinc-800/50 rounded-lg">
                <h4 className="text-sm font-medium text-white mb-2">Veri Yukle (Excel)</h4>
                <p className="text-xs text-zinc-500 mb-3">
                  Excel dosyasindan toplu veri yukleyin. Dosyanizda Siteler, Bloklar, Daireler, Plakalar 
                  sayfalarini olusturabilirsiniz.
                </p>
                <div className="relative inline-block">
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleImport}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    data-testid="import-input"
                  />
                  <Button variant="outline" className="border-zinc-700">
                    <Upload size={16} className="mr-2" />
                    Excel Yukle (.xlsx)
                  </Button>
                </div>
              </div>
              
              {/* Excel Format Info */}
              <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <h4 className="text-sm font-medium text-blue-400 mb-2">Excel Format Bilgisi</h4>
                <div className="text-xs text-zinc-400 space-y-2">
                  <p><strong>Siteler sayfasi:</strong> ID, Site Adi, Adres, Aciklama, Hosgeldiniz Mesaji, Gule Gule Mesaji</p>
                  <p><strong>Bloklar sayfasi:</strong> ID, Site ID, Site Adi, Blok Adi, Daire Sayisi</p>
                  <p><strong>Daireler sayfasi:</strong> ID, Blok ID, Blok Adi, Site Adi, Daire No, Kota</p>
                  <p><strong>Plakalar sayfasi:</strong> ID, Plaka No, Ad, Soyad, Daire ID, Blok, Site, Durum</p>
                  <p className="mt-2 text-zinc-500">Not: ID alanlari bos birakilirsa otomatik olusturulur.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
