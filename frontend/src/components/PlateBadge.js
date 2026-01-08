import React from 'react';

export default function PlateBadge({ plateNumber, size = 'md', pulse = false }) {
  const sizeClasses = {
    sm: 'h-7 text-xs',
    md: 'h-9 text-sm',
    lg: 'h-11 text-base',
  };

  const stripSizes = {
    sm: 'w-5 text-[6px] pb-0.5',
    md: 'w-7 text-[8px] pb-1',
    lg: 'w-9 text-[10px] pb-1',
  };

  return (
    <div
      className={`inline-flex items-center bg-white rounded border-2 border-black overflow-hidden shadow-sm ${
        sizeClasses[size]
      } ${pulse ? 'plate-badge-pulse' : ''}`}
      data-testid="plate-badge"
    >
      {/* Blue TR strip */}
      <div
        className={`h-full bg-blue-700 flex flex-col justify-end items-center text-white font-bold ${stripSizes[size]}`}
      >
        <span>TR</span>
      </div>
      {/* Plate number */}
      <div
        className="px-2 text-black font-bold tracking-wider turkish-plate"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        {plateNumber}
      </div>
    </div>
  );
}
