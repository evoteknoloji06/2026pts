import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { camerasApi, logsApi, systemApi } from '../lib/api';
import StatCard from '../components/StatCard';
import CameraFeed from '../components/CameraFeed';
import ActivityLog from '../components/ActivityLog';
import { toast } from 'sonner';
import {
  Camera,
  Activity,
  Cpu,
  HardDrive,
  Zap,
  Clock,
  RefreshCw,
} from 'lucide-react';

export default function Dashboard() {
  const { t } = useLanguage();
  const [cameras, setCameras] = useState([]);
  const [logs, setLogs] = useState([]);
  const [systemStatus, setSystemStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [camerasRes, logsRes, statusRes] = await Promise.all([
        camerasApi.getAll(),
        logsApi.getAll({ limit: 20 }),
        systemApi.getStatus(),
      ]);
      setCameras(camerasRes.data);
      setLogs(logsRes.data);
      setSystemStatus(statusRes.data);
    } catch (error) {
      console.error('Dashboard data fetch error:', error);
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
    // Auto refresh every 5 seconds
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const getCameraGridClass = () => {
    const count = cameras.length || 1;
    if (count === 1) return 'grid-cols-1';
    if (count === 2) return 'grid-cols-1 md:grid-cols-2';
    return 'grid-cols-1 md:grid-cols-2';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('dashboard')}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {new Date().toLocaleDateString('tr-TR', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
        <button
          onClick={fetchData}
          className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors"
          data-testid="refresh-btn"
        >
          <RefreshCw size={18} />
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard
          title={t('todayEntries')}
          value={systemStatus?.today_logs || 0}
          icon={Activity}
          variant="default"
        />
        <StatCard
          title={t('activeCameras')}
          value={`${systemStatus?.active_cameras || 0}/${systemStatus?.total_cameras || 0}`}
          icon={Camera}
          variant={systemStatus?.active_cameras > 0 ? 'success' : 'warning'}
        />
        <StatCard
          title={t('cpuUsage')}
          value={`${systemStatus?.cpu_percent?.toFixed(1) || 0}%`}
          subtitle={systemStatus?.gpu_available ? t('gpuMode') : t('cpuMode')}
          icon={Cpu}
          variant={systemStatus?.cpu_percent > 80 ? 'danger' : 'default'}
        />
        <StatCard
          title={t('memoryUsage')}
          value={`${systemStatus?.memory_percent?.toFixed(1) || 0}%`}
          subtitle={`${systemStatus?.memory_used_gb || 0} / ${systemStatus?.memory_total_gb || 0} GB`}
          icon={HardDrive}
          variant={systemStatus?.memory_percent > 80 ? 'danger' : 'default'}
        />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Camera Feeds */}
        <div className="lg:col-span-8">
          <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Camera size={18} className="text-blue-500" />
                {t('liveFeed')}
              </h2>
              {systemStatus?.gpu_available && (
                <span className="flex items-center gap-1 text-xs text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">
                  <Zap size={12} />
                  GPU Active
                </span>
              )}
            </div>
            <div className={`grid ${getCameraGridClass()} gap-4`}>
              {cameras.length > 0 ? (
                cameras.map((camera) => (
                  <CameraFeed key={camera.id} camera={camera} />
                ))
              ) : (
                <div className="col-span-full aspect-video bg-zinc-900 rounded-lg border border-zinc-800 flex flex-col items-center justify-center text-zinc-500">
                  <Camera size={48} className="mb-3 opacity-50" />
                  <p className="text-sm">Kamera bulunamadı</p>
                  <p className="text-xs text-zinc-600 mt-1">Kamera eklemek için Kameralar sayfasına gidin</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Activity Log */}
        <div className="lg:col-span-4">
          <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-4 h-full">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Clock size={18} className="text-blue-500" />
                {t('recentActivity')}
              </h2>
              <span className="text-xs text-zinc-500" style={{ fontFamily: 'var(--font-mono)' }}>
                {logs.length} kayıt
              </span>
            </div>
            <div className="max-h-[500px] overflow-y-auto pr-2">
              <ActivityLog logs={logs} maxItems={15} />
            </div>
          </div>
        </div>
      </div>

      {/* System Status Bar */}
      <div className="mt-6 p-4 bg-zinc-900/30 border border-zinc-800 rounded-xl">
        <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${systemStatus?.cpu_percent < 80 ? 'bg-emerald-500' : 'bg-red-500'}`} />
            <span>Sistem Normal</span>
          </div>
          <div style={{ fontFamily: 'var(--font-mono)' }}>
            Disk: {systemStatus?.disk_percent?.toFixed(1)}% kullanımda
          </div>
          <div style={{ fontFamily: 'var(--font-mono)' }}>
            Son güncelleme: {new Date().toLocaleTimeString('tr-TR')}
          </div>
        </div>
      </div>
    </div>
  );
}
