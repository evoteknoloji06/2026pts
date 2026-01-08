import React, { useState, useEffect, useCallback } from 'react';
import { logsApi, settingsApi } from '../lib/api';
import PlateBadge from '../components/PlateBadge';
import { CheckCircle, XCircle, Users, LogIn, LogOut } from 'lucide-react';

export default function LCDDisplay() {
  const [latestLog, setLatestLog] = useState(null);
  const [settings, setSettings] = useState({});
  const [showPlate, setShowPlate] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [logRes, settingsRes] = await Promise.all([
        logsApi.getLatest(),
        settingsApi.getAll(),
      ]);
      
      if (logRes.data && logRes.data.id !== latestLog?.id) {
        setLatestLog(logRes.data);
        setShowPlate(true);
        // Hide plate after 5 seconds
        setTimeout(() => setShowPlate(false), 5000);
      }
      setSettings(settingsRes.data);
    } catch (error) {
      console.error('LCD fetch error:', error);
    }
  }, [latestLog?.id]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'allowed': return 'text-emerald-500';
      case 'denied': return 'text-red-500';
      case 'guest': return 'text-amber-500';
      default: return 'text-zinc-400';
    }
  };

  const getStatusBg = (status) => {
    switch (status) {
      case 'allowed': return 'bg-emerald-500/10 border-emerald-500/30';
      case 'denied': return 'bg-red-500/10 border-red-500/30';
      case 'guest': return 'bg-amber-500/10 border-amber-500/30';
      default: return 'bg-zinc-800/50 border-zinc-700';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'allowed': return <CheckCircle size={64} className="text-emerald-500" />;
      case 'denied': return <XCircle size={64} className="text-red-500" />;
      case 'guest': return <Users size={64} className="text-amber-500" />;
      default: return null;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'allowed': return 'IZINLI';
      case 'denied': return 'YASAKLI';
      case 'guest': return 'MISAFIR';
      default: return 'BILINMEYEN';
    }
  };

  const getMessage = () => {
    if (!latestLog) return settings.welcome_message || 'Hosgeldiniz';
    if (latestLog.direction === 'exit') return settings.goodbye_message || 'Gule Gule';
    return settings.welcome_message || 'Hosgeldiniz';
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-8" data-testid="lcd-display">
      {/* Site Name */}
      <div className="text-center mb-8">
        <h1 
          className="text-4xl md:text-6xl font-bold text-white tracking-tight mb-2"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {settings.site_name || 'PlateGate'}
        </h1>
        <div className="h-1 w-32 mx-auto bg-blue-600 rounded" />
      </div>

      {/* Main Display Area */}
      <div className={`w-full max-w-2xl rounded-2xl border-2 p-8 transition-all duration-500 ${
        showPlate && latestLog ? getStatusBg(latestLog.status) : 'bg-zinc-900/30 border-zinc-800'
      }`}>
        {showPlate && latestLog ? (
          <div className="text-center animate-in fade-in zoom-in duration-300">
            {/* Direction indicator */}
            <div className="flex items-center justify-center gap-2 mb-4">
              {latestLog.direction === 'entry' ? (
                <LogIn size={24} className="text-emerald-500" />
              ) : (
                <LogOut size={24} className="text-amber-500" />
              )}
              <span className="text-lg text-zinc-400">
                {latestLog.direction === 'entry' ? 'GIRIS' : 'CIKIS'}
              </span>
            </div>

            {/* Plate */}
            <div className="flex justify-center mb-6 scale-150 transform">
              <PlateBadge plateNumber={latestLog.plate_number} size="lg" pulse />
            </div>

            {/* Status */}
            <div className="flex items-center justify-center gap-4 mb-4">
              {getStatusIcon(latestLog.status)}
              <span className={`text-4xl font-bold ${getStatusColor(latestLog.status)}`}>
                {getStatusText(latestLog.status)}
              </span>
            </div>

            {/* Owner info */}
            {(latestLog.owner_name || latestLog.owner_surname) && (
              <div className="text-xl text-zinc-300 mb-2">
                {latestLog.owner_name} {latestLog.owner_surname}
              </div>
            )}

            {/* Location */}
            {latestLog.block_name && latestLog.apartment_number && (
              <div className="text-lg text-zinc-500">
                {latestLog.block_name} - Daire {latestLog.apartment_number}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="text-6xl md:text-8xl font-bold text-white mb-4" style={{ fontFamily: 'var(--font-heading)' }}>
              {getMessage()}
            </div>
            <div className="text-xl text-zinc-500">
              Plaka bekleniyor...
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-8 text-center">
        <div className="text-sm text-zinc-600 font-mono">
          {new Date().toLocaleString('tr-TR')}
        </div>
        <div className="text-xs text-zinc-700 mt-2">
          PlateGate LPR System v2.0
        </div>
      </div>

      {/* CSS for animations */}
      <style>{`
        @keyframes pulse-plate {
          0%, 100% { transform: scale(1.5); }
          50% { transform: scale(1.55); }
        }
        .animate-in {
          animation: fadeInZoom 0.3s ease-out;
        }
        @keyframes fadeInZoom {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}
