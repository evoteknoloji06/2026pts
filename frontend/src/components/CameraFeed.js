import React, { useState } from 'react';
import { Video, Circle, DoorOpen } from 'lucide-react';
import { gatesApi } from '../lib/api';
import { toast } from 'sonner';
import { Button } from './ui/button';

export default function CameraFeed({ camera, onClick, placeholder = false, gates = [] }) {
  const [openingGate, setOpeningGate] = useState(false);
  
  const placeholderImages = [
    'https://images.pexels.com/photos/31001480/pexels-photo-31001480.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/430208/pexels-photo-430208.jpeg?auto=compress&cs=tinysrgb&w=800',
  ];

  const imageUrl = placeholder 
    ? placeholderImages[Math.floor(Math.random() * placeholderImages.length)]
    : `https://images.pexels.com/photos/31001480/pexels-photo-31001480.jpeg?auto=compress&cs=tinysrgb&w=800`;

  // Find the gate associated with this camera
  const associatedGate = gates.find(g => g.id === camera?.gate_id);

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
      <img
        src={imageUrl}
        alt={camera?.name || 'Camera Feed'}
        className="w-full h-full object-cover"
      />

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
      {camera?.is_active && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-xs">
          <Circle size={8} className="fill-red-500 text-red-500 rec-indicator" />
          <span className="text-red-500 font-medium">REC</span>
        </div>
      )}

      {/* Bottom - Timestamp and Gate Button */}
      <div className="absolute bottom-0 left-0 right-0 p-3 camera-overlay">
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300" style={{ fontFamily: 'var(--font-mono)' }}>
            {new Date().toLocaleString()}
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
            <span className={`text-xs px-2 py-0.5 rounded ${camera?.is_active ? 'badge-success' : 'badge-danger'}`}>
              {camera?.is_active ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>
      </div>

      {/* Stream type badge */}
      <div className="absolute bottom-12 left-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-[10px] bg-zinc-800 px-2 py-1 rounded text-zinc-400 uppercase">
          {camera?.stream_type || 'RTSP'}
        </span>
      </div>
    </div>
  );
}
