import React, { useState, useEffect, useCallback, useRef } from 'react';
import { camerasApi, gatesApi, logsApi, systemApi, streamApi } from '../lib/api';
import { toast } from 'sonner';
import CameraFeed from '../components/CameraFeed';
import { Button } from '../components/ui/button';
import {
  Camera,
  Car,
  Cpu,
  HardDrive,
  Clock,
  X,
  AlertTriangle,
  CheckCircle,
  User,
  DoorOpen,
  ArrowRightLeft,
  Zap
} from 'lucide-react';

// Beep sound for denied plates
const playDeniedSound = () => {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'square';
    gainNode.gain.value = 0.3;
    
    oscillator.start();
    setTimeout(() => {
      oscillator.stop();
      audioContext.close();
    }, 300);
  } catch (e) {
    console.log('Audio not supported');
  }
};

// Live Ticker Component - Shows only the latest plate read
const LiveTicker = ({ logs }) => {
  const [currentLog, setCurrentLog] = useState(null);
  const [showAnimation, setShowAnimation] = useState(false);

  useEffect(() => {
    if (logs.length > 0) {
      const latestLog = logs[0];
      if (!currentLog || currentLog.id !== latestLog.id) {
        setShowAnimation(true);
        setCurrentLog(latestLog);
        // Reset animation after it plays
        setTimeout(() => setShowAnimation(false), 500);
      }
    }
  }, [logs, currentLog]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'allowed': return 'text-emerald-400 bg-emerald-500/20 border-emerald-500/50';
      case 'guest': return 'text-amber-400 bg-amber-500/20 border-amber-500/50';
      case 'denied': return 'text-red-400 bg-red-500/20 border-red-500/50';
      default: return 'text-zinc-400 bg-zinc-500/20 border-zinc-500/50';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'allowed': return 'İZİNLİ';
      case 'guest': return 'MİSAFİR';
      case 'denied': return 'YASAKLI';
      default: return 'BİLİNMİYOR';
    }
  };

  if (!currentLog) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 bg-zinc-950/95 border-t border-zinc-800 backdrop-blur lg:left-16 transition-all duration-300">
      <div className={`flex items-center h-14 transition-all duration-300 ${showAnimation ? 'bg-blue-500/10' : ''}`}>
        {/* Live indicator */}
        <div className="flex items-center gap-2 px-4 bg-red-600 h-full flex-shrink-0">
          <Zap size={14} className="text-white animate-pulse" />
          <span className="text-white text-xs font-bold uppercase tracking-wide">CANLI</span>
        </div>
        
        {/* Current plate info - single plate display */}
        <div className={`flex-1 flex items-center gap-4 px-6 transition-all duration-300 ${showAnimation ? 'scale-105' : 'scale-100'}`}>
          {/* Plate Number - Large */}
          <div className="flex items-center gap-3">
            <span className="font-mono font-bold text-white text-xl tracking-wider">
              {currentLog.plate_number}
            </span>
          </div>
          
          {/* Status Badge */}
          <span className={`text-sm px-3 py-1 rounded-full border font-medium ${getStatusColor(currentLog.status)}`}>
            {getStatusText(currentLog.status)}
          </span>
          
          {/* Owner Name */}
          {currentLog.owner_name && (
            <div className="flex items-center gap-2 text-zinc-300">
              <User size={14} className="text-zinc-500" />
              <span className="text-sm font-medium">
                {currentLog.owner_name} {currentLog.owner_surname}
              </span>
            </div>
          )}
          
          {/* Location Info */}
          {currentLog.site_name && (
            <div className="text-zinc-500 text-sm">
              {currentLog.site_name} {currentLog.block_name && `/ ${currentLog.block_name}`} {currentLog.apartment_number && `/ D:${currentLog.apartment_number}`}
            </div>
          )}
          
          {/* Spacer */}
          <div className="flex-1" />
          
          {/* Time */}
          <div className="flex items-center gap-2 text-zinc-500">
            <Clock size={14} />
            <span className="text-sm font-mono">
              {currentLog.created_at ? new Date(currentLog.created_at).toLocaleTimeString('tr-TR') : '-'}
            </span>
          </div>
          
          {/* Direction */}
          <span className={`text-xs px-2 py-1 rounded ${currentLog.direction === 'entry' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
            {currentLog.direction === 'entry' ? 'GİRİŞ' : 'ÇIKIŞ'}
          </span>
        </div>
      </div>
    </div>
  );
};

export default function Dashboard() {
  const [cameras, setCameras] = useState([]);
  const [gates, setGates] = useState([]);
  const [logs, setLogs] = useState([]);
  const [systemStatus, setSystemStatus] = useState({ cpu: 0, memory: 0 });
  const [selectedLog, setSelectedLog] = useState(null);
  const [deniedAlert, setDeniedAlert] = useState(null);
  const lastLogIdRef = useRef(null);
  const streamsStartedRef = useRef(new Set());

  // Start streams for all cameras
  const startAllStreams = useCallback(async (cameraList) => {
    for (const camera of cameraList) {
      if (!streamsStartedRef.current.has(camera.id)) {
        try {
          await streamApi.start(camera.id);
          streamsStartedRef.current.add(camera.id);
          console.log(`Stream started for camera: ${camera.name}`);
        } catch (e) {
          console.error(`Failed to start stream for ${camera.id}:`, e);
        }
      }
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [camerasRes, gatesRes, logsRes, statusRes] = await Promise.all([
        camerasApi.getAll(),
        gatesApi.getAll(),
        logsApi.getAll(20),
        systemApi.getStatus()
      ]);
      
      const cameraList = camerasRes.data || [];
      setCameras(cameraList);
      setGates(gatesRes.data || []);
      
      // Auto-start streams
      if (cameraList.length > 0) {
        startAllStreams(cameraList);
      }
      
      const newLogs = logsRes.data || [];
      
      // Check for new denied plate
      if (newLogs.length > 0 && lastLogIdRef.current) {
        const latestLog = newLogs[0];
        if (latestLog.id !== lastLogIdRef.current && latestLog.status === 'denied') {
          setDeniedAlert(latestLog);
          playDeniedSound();
          setTimeout(() => setDeniedAlert(null), 5000);
        }
      }
      if (newLogs.length > 0) {
        lastLogIdRef.current = newLogs[0].id;
      }
      
      setLogs(newLogs);
      setSystemStatus(statusRes.data || { cpu: 0, memory: 0 });
    } catch (error) {
      console.error('Dashboard fetch error:', error);
    }
  }, [startAllStreams]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'allowed': return 'bg-emerald-500';
      case 'guest': return 'bg-amber-500';
      case 'denied': return 'bg-red-500';
      default: return 'bg-zinc-500';
    }
  };

  const getStatusBg = (status) => {
    switch (status) {
      case 'allowed': return 'bg-emerald-500/10 border-emerald-500/30';
      case 'guest': return 'bg-amber-500/10 border-amber-500/30';
      case 'denied': return 'bg-red-500/10 border-red-500/30';
      default: return 'bg-zinc-500/10 border-zinc-500/30';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'allowed': return 'İZİNLİ';
      case 'guest': return 'MİSAFİR';
      case 'denied': return 'YASAKLI';
      default: return 'BİLİNMİYOR';
    }
  };

  const getCameraGridClass = () => {
    const count = cameras.length;
    if (count <= 1) return 'grid-cols-1';
    if (count <= 2) return 'grid-cols-1 md:grid-cols-2';
    return 'grid-cols-1 md:grid-cols-2';
  };

  const todayLogs = logs.filter(log => {
    const logDate = new Date(log.created_at);
    const today = new Date();
    return logDate.toDateString() === today.toDateString();
  });

  return (
    <div className="p-4 md:p-5 max-w-[1800px] mx-auto pb-20" data-testid="dashboard">
      {/* Denied Plate Alert */}
      {deniedAlert && (
        <div className="fixed top-4 right-4 z-50 animate-pulse">
          <div className="bg-red-600 border-2 border-red-400 rounded-xl p-4 shadow-2xl shadow-red-500/30 max-w-sm">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-8 h-8 text-white flex-shrink-0" />
              <div className="flex-1">
                <h3 className="text-white font-bold text-lg">YASAKLI PLAKA!</h3>
                <p className="text-red-100 text-2xl font-mono font-bold mt-1">
                  {deniedAlert.plate_number}
                </p>
                <p className="text-red-200 text-xs mt-2">
                  {deniedAlert.created_at ? new Date(deniedAlert.created_at).toLocaleString('tr-TR') : '-'}
                </p>
              </div>
              <button onClick={() => setDeniedAlert(null)} className="text-red-200 hover:text-white">
                <X size={20} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setSelectedLog(null)}>
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl max-w-md w-full overflow-hidden" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className={`p-4 ${getStatusBg(selectedLog.status)} border-b border-zinc-700`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${getStatusColor(selectedLog.status)}`} />
                  <span className="font-bold text-white">{getStatusText(selectedLog.status)}</span>
                </div>
                <button onClick={() => setSelectedLog(null)} className="text-zinc-400 hover:text-white">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Plate Image */}
            {selectedLog.image_path && (
              <div className="p-4 bg-black">
                <img 
                  src={`${process.env.REACT_APP_BACKEND_URL}${selectedLog.image_path}`}
                  alt="Plaka"
                  className="w-full h-40 object-contain rounded-lg"
                  onError={(e) => e.target.style.display = 'none'}
                />
              </div>
            )}

            {/* Details */}
            <div className="p-4 space-y-3">
              {/* Plate Number */}
              <div className="text-center py-3 bg-zinc-800 rounded-xl">
                <p className="text-3xl font-mono font-bold text-white tracking-wider">
                  {selectedLog.plate_number}
                </p>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-zinc-800/50 p-3 rounded-lg">
                  <p className="text-zinc-500 text-xs mb-1">Tarih/Saat</p>
                  <p className="text-white font-medium">
                    {selectedLog.created_at ? new Date(selectedLog.created_at).toLocaleString('tr-TR') : '-'}
                  </p>
                </div>
                <div className="bg-zinc-800/50 p-3 rounded-lg">
                  <p className="text-zinc-500 text-xs mb-1">İşlem</p>
                  <p className="text-white font-medium flex items-center gap-1">
                    <ArrowRightLeft size={14} />
                    {selectedLog.direction === 'entry' ? 'GİRİŞ' : 'ÇIKIŞ'}
                  </p>
                </div>
                {selectedLog.gate_name && (
                  <div className="bg-zinc-800/50 p-3 rounded-lg">
                    <p className="text-zinc-500 text-xs mb-1">Kapı</p>
                    <p className="text-white font-medium flex items-center gap-1">
                      <DoorOpen size={14} />
                      {selectedLog.gate_name}
                    </p>
                  </div>
                )}
                {selectedLog.owner_name && (
                  <div className="bg-zinc-800/50 p-3 rounded-lg">
                    <p className="text-zinc-500 text-xs mb-1">Kullanıcı</p>
                    <p className="text-white font-medium flex items-center gap-1">
                      <User size={14} />
                      {selectedLog.owner_name} {selectedLog.owner_surname}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-zinc-800">
              <Button onClick={() => setSelectedLog(null)} className="w-full bg-zinc-700 hover:bg-zinc-600">
                Kapat
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Stats Bar */}
      <div className="flex items-center gap-3 mb-4 overflow-x-auto pb-2">
        <div className="flex items-center gap-2 bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-sm whitespace-nowrap">
          <Car size={16} className="text-blue-400" />
          <span className="text-zinc-400">Bugün:</span>
          <span className="text-white font-bold">{todayLogs.length}</span>
        </div>
        <div className="flex items-center gap-2 bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-sm whitespace-nowrap">
          <Camera size={16} className="text-emerald-400" />
          <span className="text-zinc-400">Kamera:</span>
          <span className="text-white font-bold">{cameras.filter(c => c.is_active).length}/{cameras.length}</span>
        </div>
        <div className="flex items-center gap-2 bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-sm whitespace-nowrap">
          <Cpu size={16} className="text-amber-400" />
          <span className="text-zinc-400">CPU:</span>
          <span className="text-white font-bold">{systemStatus.cpu?.toFixed(0) || 0}%</span>
        </div>
        <div className="flex items-center gap-2 bg-zinc-900/50 border border-zinc-800 rounded-lg px-3 py-2 text-sm whitespace-nowrap">
          <HardDrive size={16} className="text-purple-400" />
          <span className="text-zinc-400">RAM:</span>
          <span className="text-white font-bold">{systemStatus.memory?.toFixed(0) || 0}%</span>
        </div>
      </div>

      {/* Main Content - Camera and Activity Log side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" style={{ height: 'calc(100vh - 200px)', minHeight: '400px' }}>
        {/* Camera Feeds - 2 columns */}
        <div className="lg:col-span-2 h-full">
          <div className={`grid ${getCameraGridClass()} gap-3 h-full`}>
            {cameras.length > 0 ? (
              cameras.map((camera) => (
                <CameraFeed key={camera.id} camera={camera} gates={gates} />
              ))
            ) : (
              <div className="col-span-full aspect-video bg-zinc-900/50 rounded-xl border border-zinc-800 flex flex-col items-center justify-center text-zinc-500">
                <Camera size={40} className="mb-3 opacity-40" />
                <p className="text-sm">Kamera bulunamadı</p>
                <p className="text-xs text-zinc-600 mt-1">Kameralar sayfasından ekleyin</p>
              </div>
            )}
          </div>
        </div>

        {/* Activity Log - 1 column, same height as cameras */}
        <div className="lg:col-span-1 h-full">
          <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl overflow-hidden h-full flex flex-col">
            <div className="p-3 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Clock size={16} className="text-blue-400" />
                Son Hareketler
              </h2>
              <span className="text-xs text-zinc-500">{logs.length} kayıt</span>
            </div>
            
            <div className="flex-1 overflow-y-auto">
              {logs.length > 0 ? (
                <div className="divide-y divide-zinc-800/50">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className={`p-3 cursor-pointer hover:bg-zinc-800/30 transition-colors border-l-2 ${
                        log.status === 'allowed' ? 'border-l-emerald-500 bg-emerald-500/5' :
                        log.status === 'guest' ? 'border-l-amber-500 bg-amber-500/5' :
                        log.status === 'denied' ? 'border-l-red-500 bg-red-500/5' : 'border-l-zinc-500'
                      }`}
                      data-testid={`log-item-${log.id}`}
                    >
                      <div className="flex items-start gap-3">
                        {/* Plate Thumbnail */}
                        <div className="w-16 h-10 rounded bg-zinc-800 flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {log.image_path ? (
                            <img 
                              src={`${process.env.REACT_APP_BACKEND_URL}${log.image_path}`}
                              alt=""
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.target.onerror = null;
                                e.target.parentElement.innerHTML = '<span class="text-zinc-600 text-[10px]">NO IMG</span>';
                              }}
                            />
                          ) : (
                            <Car size={16} className="text-zinc-600" />
                          )}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white text-sm truncate">
                              {log.plate_number}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                              log.status === 'allowed' ? 'bg-emerald-500/20 text-emerald-400' :
                              log.status === 'guest' ? 'bg-amber-500/20 text-amber-400' :
                              'bg-red-500/20 text-red-400'
                            }`}>
                              {getStatusText(log.status)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500">
                            <Clock size={10} />
                            <span>{log.created_at ? new Date(log.created_at).toLocaleTimeString('tr-TR') : '-'}</span>
                            {log.owner_name && (
                              <>
                                <span>•</span>
                                <span className="truncate">{log.owner_name}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Direction */}
                        <div className={`text-xs px-2 py-1 rounded ${
                          log.direction === 'entry' ? 'bg-blue-500/10 text-blue-400' : 'bg-orange-500/10 text-orange-400'
                        }`}>
                          {log.direction === 'entry' ? 'GİRİŞ' : 'ÇIKIŞ'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-zinc-500">
                  <Clock size={32} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm">Henüz hareket yok</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Ticker at bottom */}
      <LiveTicker logs={logs} />
    </div>
  );
}
