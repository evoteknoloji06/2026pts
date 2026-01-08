import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Switch } from '../components/ui/switch';
import { Settings as SettingsIcon, Globe, Moon, Bell, Info, Shield } from 'lucide-react';

export default function Settings() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="settings-page">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
          {t('settings')}
        </h1>
        <p className="text-sm text-zinc-500 mt-1">Sistem ayarlarını yapılandırın</p>
      </div>

      <div className="space-y-6">
        {/* Language Settings */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <Globe size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">{t('language')}</h3>
              <p className="text-xs text-zinc-500">Arayüz dilini seçin</p>
            </div>
          </div>
          <div className="max-w-xs">
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="bg-zinc-800 border-zinc-700" data-testid="language-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-800 border-zinc-700">
                <SelectItem value="tr">{t('turkish')}</SelectItem>
                <SelectItem value="en">{t('english')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Theme Settings */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <Moon size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">{t('theme')}</h3>
              <p className="text-xs text-zinc-500">Görünüm tercihlerinizi ayarlayın</p>
            </div>
          </div>
          <div className="flex items-center justify-between max-w-xs">
            <Label htmlFor="dark-mode" className="text-sm text-zinc-400">
              {t('darkMode')}
            </Label>
            <Switch id="dark-mode" checked={true} disabled data-testid="dark-mode-switch" />
          </div>
          <p className="text-xs text-zinc-600 mt-2">24/7 izleme için karanlık mod önerilir</p>
        </div>

        {/* Notification Settings */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <Bell size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-white">{t('notifications')}</h3>
              <p className="text-xs text-zinc-500">Bildirim tercihlerinizi ayarlayın</p>
            </div>
          </div>
          <div className="space-y-4 max-w-xs">
            <div className="flex items-center justify-between">
              <Label htmlFor="notify-unknown" className="text-sm text-zinc-400">
                Bilinmeyen plakalar
              </Label>
              <Switch id="notify-unknown" defaultChecked data-testid="notify-unknown-switch" />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="notify-blacklist" className="text-sm text-zinc-400">
                Kara liste uyarıları
              </Label>
              <Switch id="notify-blacklist" defaultChecked data-testid="notify-blacklist-switch" />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="notify-system" className="text-sm text-zinc-400">
                Sistem uyarıları
              </Label>
              <Switch id="notify-system" defaultChecked data-testid="notify-system-switch" />
            </div>
          </div>
        </div>

        {/* System Info */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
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
              <span className="text-white font-mono">PlateGate LPR</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-500">Versiyon</span>
              <span className="text-white font-mono">1.0.0</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-500">OCR Motoru</span>
              <span className="text-white font-mono">EasyOCR (Python)</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-zinc-800">
              <span className="text-zinc-500">Veritabanı</span>
              <span className="text-white font-mono">SQLite</span>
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
              <h3 className="font-semibold text-white">Hakkında</h3>
            </div>
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed">
            PlateGate, Türkiye plakaları için optimize edilmiş ticari seviye bir plaka tanıma sistemidir. 
            EasyOCR tabanlı OCR motoru ile yüksek doğruluk oranı sunar. CPU ve GPU modlarında çalışabilir.
            RTSP akışı ve webcam desteği ile 1-4 kamera yönetimi yapabilirsiniz.
          </p>
          <div className="mt-4 pt-4 border-t border-zinc-800">
            <p className="text-xs text-zinc-600">
              © 2024 PlateGate. Tüm hakları saklıdır.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
