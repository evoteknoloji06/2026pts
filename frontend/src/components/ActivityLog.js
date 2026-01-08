import React from 'react';
import PlateBadge from './PlateBadge';
import { CheckCircle, XCircle, AlertCircle, Clock } from 'lucide-react';

export default function ActivityLog({ logs = [], maxItems = 10 }) {
  const getStatusIcon = (status) => {
    switch (status) {
      case 'allowed':
        return <CheckCircle size={16} className="text-emerald-500" />;
      case 'denied':
        return <XCircle size={16} className="text-red-500" />;
      default:
        return <AlertCircle size={16} className="text-amber-500" />;
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      allowed: 'badge-success',
      denied: 'badge-danger',
      unknown: 'badge-warning',
    };
    return badges[status] || 'badge-neutral';
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-zinc-500">
        <Clock size={40} className="mb-3 opacity-50" />
        <p className="text-sm">Henüz hareket yok</p>
      </div>
    );
  }

  return (
    <div className="space-y-2" data-testid="activity-log">
      {logs.slice(0, maxItems).map((log) => (
        <div
          key={log.id}
          className="flex items-center gap-3 p-3 rounded-lg bg-zinc-900/30 border border-zinc-800/50 log-item"
          data-testid={`log-item-${log.id}`}
        >
          {/* Status icon */}
          <div className="flex-shrink-0">{getStatusIcon(log.status)}</div>

          {/* Plate */}
          <div className="flex-shrink-0">
            <PlateBadge plateNumber={log.plate_number} size="sm" />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2 py-0.5 rounded ${getStatusBadge(log.status)}`}>
                {log.status === 'allowed' ? 'İZİN' : log.status === 'denied' ? 'RED' : 'BİLİNMEYEN'}
              </span>
              {log.camera_name && (
                <span className="text-xs text-zinc-500 truncate">{log.camera_name}</span>
              )}
            </div>
          </div>

          {/* Time */}
          <div className="flex-shrink-0 text-xs text-zinc-500" style={{ fontFamily: 'var(--font-mono)' }}>
            {formatTime(log.created_at)}
          </div>

          {/* Image thumbnail */}
          {log.image_url && (
            <div className="flex-shrink-0 w-10 h-10 rounded overflow-hidden border border-zinc-700">
              <img src={log.image_url} alt="" className="w-full h-full object-cover" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
