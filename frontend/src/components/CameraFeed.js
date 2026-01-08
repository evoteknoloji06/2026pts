import React from 'react';
import { Video, Circle } from 'lucide-react';

export default function CameraFeed({ camera, onClick, placeholder = false }) {
  const placeholderImages = [
    'https://images.pexels.com/photos/31001480/pexels-photo-31001480.jpeg?auto=compress&cs=tinysrgb&w=800',
    'https://images.pexels.com/photos/430208/pexels-photo-430208.jpeg?auto=compress&cs=tinysrgb&w=800',
  ];

  const imageUrl = placeholder 
    ? placeholderImages[Math.floor(Math.random() * placeholderImages.length)]
    : `https://images.pexels.com/photos/31001480/pexels-photo-31001480.jpeg?auto=compress&cs=tinysrgb&w=800`;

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
      </div>

      {/* Top right - REC indicator */}
      {camera?.is_active && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-xs">
          <Circle size={8} className="fill-red-500 text-red-500 rec-indicator" />
          <span className="text-red-500 font-medium">REC</span>
        </div>
      )}

      {/* Bottom - Timestamp */}
      <div className="absolute bottom-0 left-0 right-0 p-3 camera-overlay">
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300" style={{ fontFamily: 'var(--font-mono)' }}>
            {new Date().toLocaleString()}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded ${camera?.is_active ? 'badge-success' : 'badge-danger'}`}>
            {camera?.is_active ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
      </div>

      {/* Stream type badge */}
      <div className="absolute bottom-3 left-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-[10px] bg-zinc-800 px-2 py-1 rounded text-zinc-400 uppercase">
          {camera?.stream_type || 'RTSP'}
        </span>
      </div>
    </div>
  );
}
