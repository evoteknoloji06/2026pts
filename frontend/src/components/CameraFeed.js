import React, { useState, useEffect, useRef } from 'react';
import { Video, Circle, DoorOpen, AlertTriangle, Loader2 } from 'lucide-react';
import { gatesApi, streamApi } from '../lib/api';
import { toast } from 'sonner';
import { Button } from './ui/button';

export default function CameraFeed({ camera, onClick, placeholder = false, gates = [] }) {
  const [openingGate, setOpeningGate] = useState(false);
  const [frameUrl, setFrameUrl] = useState(null);
  const [streamError, setStreamError] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const intervalRef = useRef(null);
  const startAttemptedRef = useRef(false);

  // Find the gate associated with this camera
  const associatedGate = gates.find(g => g.id === camera?.gate_id);

  // Auto-start stream when component mounts
  useEffect(() => {
    if (!camera?.id || placeholder || startAttemptedRef.current) return;

    const autoStartStream = async () => {
      startAttemptedRef.current = true;
      setIsStarting(true);
      
      try {
        // Start the stream
        await streamApi.start(camera.id);
        console.log(`Stream started for camera ${camera.id}`);
        
        // Wait a bit for stream to initialize
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        setIsStarting(false);
      } catch (error) {
        console.error('Auto-start stream error:', error);
        setIsStarting(false);
      }
    };

    autoStartStream();

    return () => {
      // Cleanup - stop stream when component unmounts
      if (camera?.id) {
        streamApi.stop(camera.id).catch(() => {});
      }
    };
  }, [camera?.id, placeholder]);

  // Fetch frames continuously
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
          // No frame yet but not an error
          if (!isStarting) {
            setStreamError(true);
          }
          setIsStreaming(false);
        }
      } catch (error) {
        if (!isStarting) {
          setStreamError(true);
        }
        setIsStreaming(false);
      }
    };

    // Start fetching frames after a short delay
    const startDelay = setTimeout(() => {
      fetchFrame();
      // Fetch frames every 100ms (10 FPS)
      intervalRef.current = setInterval(fetchFrame, 100);
    }, 500);

    return () => {
      clearTimeout(startDelay);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [camera?.id, placeholder, isStarting]);

  // Manual restart stream
  const handleRestartStream = async (e) => {
    e.stopPropagation();
    if (!camera?.id) return;
    
    setIsStarting(true);
    setStreamError(false);
    
    try {
      // Stop first
      await streamApi.stop(camera.id).catch(() => {});
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Start again
      await streamApi.start(camera.id);
      toast.success(`${camera.name} yeniden baslatildi`);
      
      await new Promise(resolve => setTimeout(resolve, 1000));
      setIsStarting(false);
    } catch (error) {
      toast.error('Stream baslatilamadi');
      setIsStarting(false);
      setStreamError(true);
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
          {isStarting ? (
            <>
              <Loader2 size={32} className="text-blue-500 mb-2 animate-spin" />
              <p className="text-sm text-zinc-400">Kamera baslatiliyor...</p>
              <p className="text-xs text-zinc-600 mt-1">{camera?.name}</p>
            </>
          ) : streamError ? (
            <>
              <AlertTriangle size={32} className="text-amber-500 mb-2" />
              <p className="text-sm text-zinc-400 mb-1">Kamera baglanti hatasi</p>
              <p className="text-xs text-zinc-600 mb-3">{camera?.name}</p>
              <Button 
                size="sm" 
                onClick={handleRestartStream}
                className="bg-blue-600 hover:bg-blue-500"
              >
                <Video size={14} className="mr-1" />
                Yeniden Baslat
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

      {/* Top right - LIVE indicator */}
      {isStreaming && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-red-600/80 backdrop-blur-sm px-2 py-1 rounded text-xs">
          <Circle size={8} className="fill-white text-white animate-pulse" />
          <span className="text-white font-medium">CANLI</span>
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
      {isStreaming && (
        <div className="absolute bottom-12 left-3">
          <span className="text-[10px] bg-zinc-800/80 px-2 py-1 rounded text-zinc-400 uppercase">
            {camera?.stream_type === 'webcam' ? 'WEBCAM' : 'RTSP'}
          </span>
        </div>
      )}
    </div>
  );
}
