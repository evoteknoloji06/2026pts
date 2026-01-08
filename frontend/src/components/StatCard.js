import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, trend, variant = 'default' }) {
  const variants = {
    default: 'border-zinc-800',
    success: 'border-emerald-500/20',
    warning: 'border-amber-500/20',
    danger: 'border-red-500/20',
  };

  const iconVariants = {
    default: 'text-zinc-400 bg-zinc-800/50',
    success: 'text-emerald-500 bg-emerald-500/10',
    warning: 'text-amber-500 bg-amber-500/10',
    danger: 'text-red-500 bg-red-500/10',
  };

  return (
    <div
      className={`p-5 bg-zinc-900/30 border rounded-xl stat-card ${variants[variant]}`}
      data-testid="stat-card"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-zinc-500 uppercase tracking-wider mb-1">{title}</p>
          <p className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-mono)' }}>
            {value}
          </p>
          {subtitle && <p className="text-xs text-zinc-500 mt-1">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-2 rounded-lg ${iconVariants[variant]}`}>
            <Icon size={20} />
          </div>
        )}
      </div>
      {trend !== undefined && (
        <div className="mt-3 flex items-center gap-1 text-xs">
          <span className={trend >= 0 ? 'text-emerald-500' : 'text-red-500'}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
          <span className="text-zinc-500">vs yesterday</span>
        </div>
      )}
    </div>
  );
}
