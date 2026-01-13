import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { camerasApi, logsApi, systemApi, gatesApi, checkPlateApi } from '../lib/api';
import StatCard from '../components/StatCard';
import CameraFeed from '../components/CameraFeed';
import ActivityLog from '../components/ActivityLog';
import PlateBadge from '../components/PlateBadge';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  Camera,
  Activity,
  Cpu,
  HardDrive,
  Zap,
  Clock,
  RefreshCw,
  DoorOpen,
  CheckCircle,
  XCircle,
  Users,
} from 'lucide-react';

export default function Dashboard() {
  const { t } = useLanguage();
  const [cameras, setCameras] = useState([]);
  const [gates, setGates] = useState([]);
  const [logs, setLogs] = useState([]);
  const [systemStatus, setSystemStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gateDialogOpen, setGateDialogOpen] = useState(false);
  const [selectedGateId, setSelectedGateId] = useState('none');
  const [openingGate, setOpeningGate] = useState(false);
  
  // Plate detection display
  const [detectedPlate, setDetectedPlate] = useState(null);
  const [showPlateAnimation, setShowPlateAnimation] = useState(false);

  // Simulated plate detection
  const [testPlateDialogOpen, setTestPlateDialogOpen] = useState(false);
  const [testPlate, setTestPlate] = useState('');
  const [testCameraId, setTestCameraId] = useState('none');

  const fetchData = useCallback(async () => {
    try {
      const [camerasRes, logsRes, statusRes, gatesRes] = await Promise.all([
        camerasApi.getAll(),
        logsApi.getAll({ limit: 20 }),
        systemApi.getStatus(),
        gatesApi.getAll(),
      ]);
      setCameras(camerasRes.data);
      setLogs(logsRes.data);
      setSystemStatus(statusRes.data);
      setGates(gatesRes.data);
      
      // Check for new plate detection
      if (logsRes.data.length > 0) {
        const latestLog = logsRes.data[0];
        if (detectedPlate?.id !== latestLog.id) {
          showPlateDetection(latestLog);
        }
      }
    } catch (error) {
      console.error('Dashboard data fetch error:', error);
    } finally {
      setLoading(false);
    }
  }, [detectedPlate?.id]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const showPlateDetection = (log) => {
    setDetectedPlate(log);
    setShowPlateAnimation(true);
    setTimeout(() => setShowPlateAnimation(false), 4000);
  };

  const handleManualGateOpen = async () => {
    if (selectedGateId === 'none') {
      toast.error('Lutfen kapi secin');
      return;
    }
    setOpeningGate(true);
    try {
      const response = await gatesApi.trigger(selectedGateId, 'open');
      if (response.data.success) {
        toast.success('Kapi acildi');
      } else {
        toast.error(response.data.error || 'Kapi acilamadi');
      }
    } catch (error) {
      toast.error('Baglanti hatasi');
    } finally {
      setOpeningGate(false);
      setGateDialogOpen(false);
    }
  };

  const handleTestPlate = async () => {
    if (!testPlate.trim()) {
      toast.error('Plaka giriniz');
      return;
    }
    try {
      const response = await checkPlateApi.check(
        testPlate,
        testCameraId === 'none' ? null : testCameraId,
        0.95,
        null
      );
      showPlateDetection({
        id: Date.now(),
        plate_number: response.data.plate_number,
        status: response.data.status,
        owner_name: response.data.owner_name,
        owner_surname: response.data.owner_surname,
        block_name: response.data.block_name,
        apartment_number: response.data.apartment_number,
        direction: response.data.direction,
        created_at: new Date().toISOString(),
      });
      
      // Trigger gate if allowed
      if (response.data.status === 'allowed' && response.data.gate_id) {
        await gatesApi.trigger(response.data.gate_id, 'open');
        toast.success('Kapi acildi');
      }
      
      setTestPlateDialogOpen(false);
      setTestPlate('');
      fetchData();
    } catch (error) {
      toast.error('Plaka kontrol hatasi');
    }
  };

  const getCameraGridClass = () => {
    const count = cameras.length || 1;
    if (count === 1) return 'grid-cols-1';
    if (count === 2) return 'grid-cols-1 md:grid-cols-2';
    return 'grid-cols-1 md:grid-cols-2';
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'allowed': return <CheckCircle className="text-emerald-500" size={24} />;
      case 'denied': return <XCircle className="text-red-500" size={24} />;
      case 'guest': return <Users className="text-amber-500" size={24} />;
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

  const getStatusColor = (status) => {
    switch (status) {
      case 'allowed': return 'border-emerald-500 bg-emerald-500/10';
      case 'denied': return 'border-red-500 bg-red-500/10';
      case 'guest': return 'border-amber-500 bg-amber-500/10';
      default: return 'border-zinc-700 bg-zinc-800/50';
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
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Kontrol Paneli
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
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setTestPlateDialogOpen(true)}
            variant="outline"
            className="border-zinc-700"
            data-testid="test-plate-btn"
          >
            Test Plaka
          </Button>
          <button
            onClick={fetchData}
            className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors"
            data-testid="refresh-btn"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Bugunun Gecisleri"
          value={systemStatus?.today_logs || 0}
          icon={Activity}
          variant="default"
        />
        <StatCard
          title="Aktif Kameralar"
          value={`${systemStatus?.active_cameras || 0}/${systemStatus?.total_cameras || 0}`}
          icon={Camera}
          variant={systemStatus?.active_cameras > 0 ? 'success' : 'warning'}
        />
        <StatCard
          title="CPU Kullanimi"
          value={`${systemStatus?.cpu_percent?.toFixed(1) || 0}%`}
          subtitle={systemStatus?.gpu_available ? 'GPU Modu' : 'CPU Modu'}
          icon={Cpu}
          variant={systemStatus?.cpu_percent > 80 ? 'danger' : 'default'}
        />
        <StatCard
          title="Bellek Kullanimi"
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
                Canli Goruntu
              </h2>
              {systemStatus?.gpu_available && (
                <span className="flex items-center gap-1 text-xs text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">
                  <Zap size={12} />
                  GPU Aktif
                </span>
              )}
            </div>
            <div className={`grid ${getCameraGridClass()} gap-4`}>
              {cameras.length > 0 ? (
                cameras.map((camera) => (
                  <CameraFeed key={camera.id} camera={camera} gates={gates} />
                ))
              ) : (
                <div className="col-span-full aspect-video bg-zinc-900 rounded-lg border border-zinc-800 flex flex-col items-center justify-center text-zinc-500">
                  <Camera size={48} className="mb-3 opacity-50" />
                  <p className="text-sm">Kamera bulunamadi</p>
                  <p className="text-xs text-zinc-600 mt-1">Kamera eklemek icin Kameralar sayfasina gidin</p>
                </div>
              )}
            </div>

            {/* Manual Gate Open Button */}
            <div className="mt-4 pt-4 border-t border-zinc-800">
              <Button
                onClick={() => setGateDialogOpen(true)}
                className="w-full bg-amber-600 hover:bg-amber-500"
                data-testid="manual-gate-btn"
              >
                <DoorOpen size={18} className="mr-2" />
                Manuel Kapi Ac (Acil Durum)
              </Button>
            </div>

            {/* Detected Plate Display */}
            {showPlateAnimation && detectedPlate && (
              <div className={`mt-4 p-4 rounded-xl border-2 transition-all duration-300 ${getStatusColor(detectedPlate.status)}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {getStatusIcon(detectedPlate.status)}
                    <div>
                      <div className="flex items-center gap-3">
                        <PlateBadge plateNumber={detectedPlate.plate_number} size="lg" pulse />
                        <span className={`text-lg font-bold ${
                          detectedPlate.status === 'allowed' ? 'text-emerald-500' :
                          detectedPlate.status === 'denied' ? 'text-red-500' : 'text-amber-500'
                        }`}>
                          {getStatusText(detectedPlate.status)}
                        </span>
                      </div>
                      {(detectedPlate.owner_name || detectedPlate.owner_surname) && (
                        <p className="text-sm text-zinc-400 mt-1">
                          {detectedPlate.owner_name} {detectedPlate.owner_surname}
                          {detectedPlate.block_name && ` - ${detectedPlate.block_name}`}
                          {detectedPlate.apartment_number && ` D:${detectedPlate.apartment_number}`}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-zinc-500">
                    {detectedPlate.direction === 'entry' ? 'GIRIS' : 'CIKIS'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Activity Log */}
        <div className="lg:col-span-4">
          <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-4 h-full">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Clock size={18} className="text-blue-500" />
                Son Hareketler
              </h2>
              <span className="text-xs text-zinc-500" style={{ fontFamily: 'var(--font-mono)' }}>
                {logs.length} kayit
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
            Disk: {systemStatus?.disk_percent?.toFixed(1)}% kullanimi
          </div>
          <div style={{ fontFamily: 'var(--font-mono)' }}>
            Son guncelleme: {new Date().toLocaleTimeString('tr-TR')}
          </div>
        </div>
      </div>

      {/* Manual Gate Dialog */}
      <Dialog open={gateDialogOpen} onOpenChange={setGateDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DoorOpen className="text-amber-500" />
              Manuel Kapi Ac
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-zinc-400">
              Acil durumlarda kapiyi manuel olarak acabilirsiniz.
            </p>
            <div className="space-y-2">
              <label className="text-sm text-zinc-400">Kapi Secin</label>
              <Select value={selectedGateId} onValueChange={setSelectedGateId}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700">
                  <SelectValue placeholder="Kapi secin" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="none">Kapi Secin</SelectItem>
                  {gates.map((gate) => (
                    <SelectItem key={gate.id} value={gate.id}>
                      {gate.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGateDialogOpen(false)}>
              Iptal
            </Button>
            <Button
              onClick={handleManualGateOpen}
              disabled={openingGate || selectedGateId === 'none'}
              className="bg-amber-600 hover:bg-amber-500"
            >
              {openingGate ? 'Aciliyor...' : 'Kapiyi Ac'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test Plate Dialog */}
      <Dialog open={testPlateDialogOpen} onOpenChange={setTestPlateDialogOpen}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>Test Plaka Okuma</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-zinc-400">
              Plaka tanima sistemini test edin.
            </p>
            <div className="space-y-2">
              <label className="text-sm text-zinc-400">Plaka</label>
              <Input
                value={testPlate}
                onChange={(e) => setTestPlate(e.target.value.toUpperCase())}
                placeholder="34ABC123"
                className="bg-zinc-800 border-zinc-700 font-mono text-lg"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm text-zinc-400">Kamera (Opsiyonel)</label>
              <Select value={testCameraId} onValueChange={setTestCameraId}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700">
                  <SelectValue placeholder="Kamera secin" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="none">Kamera Secilmedi</SelectItem>
                  {cameras.map((cam) => (
                    <SelectItem key={cam.id} value={cam.id}>
                      {cam.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTestPlateDialogOpen(false)}>
              Iptal
            </Button>
            <Button onClick={handleTestPlate} className="bg-blue-600 hover:bg-blue-500">
              Plaka Kontrol Et
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
