import React, { useState, useEffect, useRef } from 'react';
import { Video, Circle, DoorOpen, AlertTriangle } from 'lucide-react';
import { gatesApi, streamApi } from '../lib/api';
import { toast } from 'sonner';
import { Button } from './ui/button';

const API_URL = process.env.REACT_APP_BACKEND_URL || '';

export default function CameraFeed({ camera, onClick, placeholder = false, gates = [] }) {
  const [openingGate, setOpeningGate] = useState(false);
  const [frameUrl, setFrameUrl] = useState(null);
  const [streamError, setStreamError] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const intervalRef = useRef(null);

  // Find the gate associated with this camera
  const associatedGate = gates.find(g => g.id === camera?.gate_id);

  // Start fetching frames when component mounts
  useEffect(() => {
    if (!camera?.id || placeholder) return;

    const fetchFrame = async () => {
      try {
        const response = await streamApi.getFrame64(camera.id);
        if (response.data?.frame) {
          setFrameUrl(`data:image/jpeg;base64,${response.data.frame}`);
          setStreamError(false);
          setIsStreaming(true);
        } else {
          setStreamError(true);
          setIsStreaming(false);
        }
      } catch (error) {
        // Stream not started yet or error
        setStreamError(true);
        setIsStreaming(false);
      }
    };

    // Initial fetch
    fetchFrame();

    // Fetch frames every 100ms (10 FPS)
    intervalRef.current = setInterval(fetchFrame, 200);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [camera?.id, placeholder]);

  // Start stream when camera is clicked
  const handleStartStream = async (e) => {
    e.stopPropagation();
    if (!camera?.id) return;
    
    try {
      await streamApi.start(camera.id);
      toast.success(`${camera.name} stream baslatildi`);
      setStreamError(false);
    } catch (error) {
      toast.error('Stream baslatilamadi');
    }
  };

  const handleOpenGate = async (e) => {
    e.stopPropagation();
    if (!camera?.gate_id) {
      toast.error('Bu kameraya kapi atanmamis');
      return;
    }
    
    setOpeningGate(true);
    try {
      const response = await gatesApi.trigger(camera.gate_id, 'open');
      if (response.data.success) {
        toast.success(`${associatedGate?.name || 'Kapi'} acildi`);
      } else {
        toast.error(response.data.error || 'Kapi acilamadi');
      }
    } catch (error) {
      toast.error('Baglanti hatasi');
    } finally {
      setOpeningGate(false);
    }
  };

  return (
    <div
      className="relative rounded-lg overflow-hidden bg-black aspect-video border border-zinc-800 group cursor-pointer"
      onClick={onClick}
      data-testid={`camera-feed-${camera?.id || 'placeholder'}`}
    >
      {/* Camera image/feed */}
      {frameUrl && isStreaming ? (
        <img
          src={frameUrl}
          alt={camera?.name || 'Camera Feed'}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-900">
          {streamError ? (
            <>
              <AlertTriangle size={32} className="text-amber-500 mb-2" />
              <p className="text-sm text-zinc-400 mb-3">Stream baslatilmadi</p>
              <Button 
                size="sm" 
                onClick={handleStartStream}
                className="bg-blue-600 hover:bg-blue-500"
              >
                <Video size={14} className="mr-1" />
                Stream Baslat
              </Button>
            </>
          ) : (
            <>
              <Video size={32} className="text-zinc-600 mb-2 animate-pulse" />
              <p className="text-xs text-zinc-500">Baglaniyor...</p>
            </>
          )}
        </div>
      )}

      {/* Overlays */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

      {/* Top left - Camera name */}
      <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-xs text-white">
        <Video size={12} />
        <span>{camera?.name || 'Camera'}</span>
        {camera?.camera_type && (
          <span className={`ml-1 px-1.5 py-0.5 rounded text-[10px] ${
            camera.camera_type === 'entry' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
          }`}>
            {camera.camera_type === 'entry' ? 'GIRIS' : 'CIKIS'}
          </span>
        )}
      </div>

      {/* Top right - REC indicator */}
      {isStreaming && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-xs">
          <Circle size={8} className="fill-red-500 text-red-500 animate-pulse" />
          <span className="text-red-500 font-medium">CANLI</span>
        </div>
      )}

      {/* Bottom - Timestamp and Gate Button */}
      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 to-transparent">
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300" style={{ fontFamily: 'var(--font-mono)' }}>
            {new Date().toLocaleString('tr-TR')}
          </span>
          <div className="flex items-center gap-2">
            {camera?.gate_id && associatedGate && (
              <Button
                size="sm"
                onClick={handleOpenGate}
                disabled={openingGate}
                className="h-7 px-2 bg-amber-600 hover:bg-amber-500 text-xs"
                data-testid={`gate-open-btn-${camera.id}`}
              >
                <DoorOpen size={14} className="mr-1" />
                {openingGate ? '...' : associatedGate.name}
              </Button>
            )}
            <span className={`text-xs px-2 py-0.5 rounded ${isStreaming ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-700 text-zinc-400'}`}>
              {isStreaming ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>
      </div>

      {/* Stream type badge */}
      <div className="absolute bottom-12 left-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-[10px] bg-zinc-800 px-2 py-1 rounded text-zinc-400 uppercase">
          {camera?.stream_type || 'WEBCAM'}
        </span>
      </div>
    </div>
  );
}
