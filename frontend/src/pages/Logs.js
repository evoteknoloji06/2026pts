import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { logsApi } from '../lib/api';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import PlateBadge from '../components/PlateBadge';
import { Search, Filter, FileText, CheckCircle, XCircle, Users, Calendar, Download, Image, LogIn, LogOut, User } from 'lucide-react';

export default function Logs() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterDirection, setFilterDirection] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const params = { limit: 200 };
      if (filterStatus !== 'all') params.status = filterStatus;
      if (filterDirection !== 'all') params.direction = filterDirection;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      
      const response = await logsApi.getAll(params);
      setLogs(response.data);
    } catch (error) {
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t, filterStatus, filterDirection, dateFrom, dateTo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'allowed':
        return <CheckCircle size={16} className="text-emerald-500" />;
      case 'denied':
        return <XCircle size={16} className="text-red-500" />;
      case 'guest':
        return <Users size={16} className="text-amber-500" />;
      default:
        return <Users size={16} className="text-zinc-500" />;
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      allowed: { class: 'badge-success', text: 'Izinli' },
      denied: { class: 'badge-danger', text: 'Yasakli' },
      guest: { class: 'badge-warning', text: 'Misafir' },
      unknown: { class: 'badge-neutral', text: 'Bilinmeyen' },
    };
    return badges[status] || badges.unknown;
  };

  const formatDateTime = (timestamp) => {
    const date = new Date(timestamp);
    return {
      date: date.toLocaleDateString('tr-TR'),
      time: date.toLocaleTimeString('tr-TR'),
    };
  };

  const filteredLogs = logs.filter((log) =>
    log.plate_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (log.owner_name && log.owner_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (log.owner_surname && log.owner_surname.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleExport = () => {
    const csvContent = [
      ['Tarih', 'Saat', 'Plaka', 'Durum', 'Yon', 'Ad', 'Soyad', 'Blok', 'Daire', 'Kamera', 'Dogruluk'].join(','),
      ...filteredLogs.map((log) => {
        const { date, time } = formatDateTime(log.created_at);
        return [
          date, 
          time, 
          log.plate_number, 
          log.status,
          log.direction === 'entry' ? 'Giris' : 'Cikis',
          log.owner_name || '-', 
          log.owner_surname || '-',
          log.block_name || '-',
          log.apartment_number || '-',
          log.camera_name || '-', 
          log.confidence || '-'
        ].join(',');
      }),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `plategate_logs_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="logs-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
            Log Kayitlari
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {filteredLogs.length} kayit
          </p>
        </div>
        <Button onClick={handleExport} variant="outline" className="border-zinc-700" data-testid="export-logs-btn">
          <Download size={18} className="mr-2" />
          CSV Indir
        </Button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-4 mb-6">
        <div className="relative md:col-span-2">
          <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-zinc-500" />
          <Input
            placeholder="Plaka veya isim ara..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-zinc-900 border-zinc-800"
            data-testid="search-logs-input"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={18} className="text-zinc-500" />
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="bg-zinc-900 border-zinc-800" data-testid="filter-status-select">
              <SelectValue placeholder="Durum" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-800 border-zinc-700">
              <SelectItem value="all">Tum Durumlar</SelectItem>
              <SelectItem value="allowed">Izinli</SelectItem>
              <SelectItem value="denied">Yasakli</SelectItem>
              <SelectItem value="guest">Misafir</SelectItem>
              <SelectItem value="unknown">Bilinmeyen</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Select value={filterDirection} onValueChange={setFilterDirection}>
            <SelectTrigger className="bg-zinc-900 border-zinc-800" data-testid="filter-direction-select">
              <SelectValue placeholder="Yon" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-800 border-zinc-700">
              <SelectItem value="all">Tum Yonler</SelectItem>
              <SelectItem value="entry">Giris</SelectItem>
              <SelectItem value="exit">Cikis</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Calendar size={18} className="text-zinc-500" />
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="bg-zinc-900 border-zinc-800"
            data-testid="date-from-input"
          />
        </div>
        <div>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="bg-zinc-900 border-zinc-800"
            data-testid="date-to-input"
          />
        </div>
      </div>

      {/* Logs Table */}
      {filteredLogs.length > 0 ? (
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-zinc-800">
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Tarih / Saat
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Plaka
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Sahip
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Konum
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Durum
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Yon
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Dogruluk
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const { date, time } = formatDateTime(log.created_at);
                  const statusBadge = getStatusBadge(log.status);
                  return (
                    <tr key={log.id} className="border-b border-zinc-800/50 table-row-hover" data-testid={`log-row-${log.id}`}>
                      <td className="px-4 py-3">
                        <div className="text-sm text-white font-mono">{date}</div>
                        <div className="text-xs text-zinc-500 font-mono">{time}</div>
                      </td>
                      <td className="px-4 py-3">
                        <PlateBadge plateNumber={log.plate_number} size="sm" />
                      </td>
                      <td className="px-4 py-3">
                        {log.owner_name || log.owner_surname ? (
                          <div className="flex items-center gap-2">
                            <User size={14} className="text-zinc-500" />
                            <span className="text-sm text-zinc-300">
                              {log.owner_name} {log.owner_surname}
                            </span>
                          </div>
                        ) : (
                          <span className="text-zinc-600">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-zinc-400">
                        {log.block_name && log.apartment_number ? (
                          <span>{log.block_name} / D:{log.apartment_number}</span>
                        ) : (
                          <span className="text-zinc-600">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(log.status)}
                          <span className={`text-xs px-2 py-1 rounded ${statusBadge.class}`}>
                            {statusBadge.text}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`flex items-center gap-1 text-xs ${
                          log.direction === 'entry' ? 'text-emerald-400' : 'text-amber-400'
                        }`}>
                          {log.direction === 'entry' ? <LogIn size={12} /> : <LogOut size={12} />}
                          {log.direction === 'entry' ? 'Giris' : 'Cikis'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {log.confidence ? (
                          <div className="flex items-center gap-2">
                            <div className="w-12 h-2 bg-zinc-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${log.confidence >= 0.9 ? 'bg-emerald-500' : log.confidence >= 0.7 ? 'bg-amber-500' : 'bg-red-500'}`}
                                style={{ width: `${log.confidence * 100}%` }}
                              />
                            </div>
                            <span className="text-xs text-zinc-400 font-mono">
                              {(log.confidence * 100).toFixed(0)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-zinc-600">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 bg-zinc-900/30 border border-zinc-800 rounded-xl">
          <FileText size={64} className="text-zinc-700 mb-4" />
          <h3 className="text-lg font-medium text-zinc-400 mb-2">Log Bulunamadi</h3>
          <p className="text-sm text-zinc-500">Henuz kayitli gecis bulunmuyor</p>
        </div>
      )}
    </div>
  );
}
