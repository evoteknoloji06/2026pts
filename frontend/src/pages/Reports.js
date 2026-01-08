import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { reportsApi } from '../lib/api';
import { toast } from 'sonner';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import PlateBadge from '../components/PlateBadge';
import { BarChart3, TrendingUp, Clock, Award } from 'lucide-react';

export default function Reports() {
  const { t } = useLanguage();
  const [dailyData, setDailyData] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [topPlates, setTopPlates] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [dailyRes, hourlyRes, platesRes] = await Promise.all([
        reportsApi.getDaily(7),
        reportsApi.getHourly(),
        reportsApi.getTopPlates(10),
      ]);
      setDailyData(dailyRes.data);
      setHourlyData(hourlyRes.data);
      setTopPlates(platesRes.data);
    } catch (error) {
      toast.error(t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  const totalStats = dailyData.reduce(
    (acc, day) => ({
      total: acc.total + (day.total || 0),
      allowed: acc.allowed + (day.allowed || 0),
      denied: acc.denied + (day.denied || 0),
    }),
    { total: 0, allowed: 0, denied: 0 }
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto" data-testid="reports-page">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
          {t('reports')}
        </h1>
        <p className="text-sm text-zinc-500 mt-1">Son 7 günlük istatistikler</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-zinc-500 uppercase tracking-wider">{t('totalEntries')}</span>
            <BarChart3 size={18} className="text-blue-500" />
          </div>
          <p className="text-3xl font-bold text-white" style={{ fontFamily: 'var(--font-mono)' }}>
            {totalStats.total}
          </p>
        </div>
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-zinc-500 uppercase tracking-wider">{t('allowedEntries')}</span>
            <TrendingUp size={18} className="text-emerald-500" />
          </div>
          <p className="text-3xl font-bold text-emerald-500" style={{ fontFamily: 'var(--font-mono)' }}>
            {totalStats.allowed}
          </p>
        </div>
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-zinc-500 uppercase tracking-wider">{t('deniedEntries')}</span>
            <TrendingUp size={18} className="text-red-500" />
          </div>
          <p className="text-3xl font-bold text-red-500" style={{ fontFamily: 'var(--font-mono)' }}>
            {totalStats.denied}
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Daily Chart */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <BarChart3 size={18} className="text-blue-500" />
            {t('dailyReport')}
          </h3>
          <div className="h-64">
            {dailyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="date" stroke="#71717a" fontSize={12} />
                  <YAxis stroke="#71717a" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181b',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="allowed" fill="#10b981" name={t('allowed')} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="denied" fill="#ef4444" name={t('denied')} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-zinc-500">
                Veri bulunamadı
              </div>
            )}
          </div>
        </div>

        {/* Hourly Chart */}
        <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Clock size={18} className="text-blue-500" />
            {t('hourlyReport')}
          </h3>
          <div className="h-64">
            {hourlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hourlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="hour" stroke="#71717a" fontSize={12} />
                  <YAxis stroke="#71717a" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181b',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ fill: '#3b82f6', strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-zinc-500">
                Bugün için veri bulunamadı
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Plates */}
      <div className="bg-zinc-900/30 border border-zinc-800 rounded-xl p-5">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Award size={18} className="text-blue-500" />
          {t('topPlates')}
        </h3>
        {topPlates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {topPlates.map((plate, index) => (
              <div
                key={plate.plate_number}
                className="bg-zinc-800/50 border border-zinc-700/50 rounded-lg p-4 text-center"
                data-testid={`top-plate-${index}`}
              >
                <div className="text-2xl font-bold text-blue-500 mb-2" style={{ fontFamily: 'var(--font-mono)' }}>
                  #{index + 1}
                </div>
                <div className="flex justify-center mb-2">
                  <PlateBadge plateNumber={plate.plate_number} size="sm" />
                </div>
                <div className="text-sm text-zinc-400">
                  {plate.count} geçiş
                </div>
                <div className={`text-xs mt-1 ${plate.last_status === 'allowed' ? 'text-emerald-500' : 'text-red-500'}`}>
                  Son: {plate.last_status === 'allowed' ? t('allowed') : t('denied')}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center text-zinc-500">
            Henüz yeterli veri bulunmuyor
          </div>
        )}
      </div>

      {/* Pie Chart for Status Distribution */}
      {totalStats.total > 0 && (
        <div className="mt-6 bg-zinc-900/30 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-lg font-semibold text-white mb-4">Durum Dağılımı</h3>
          <div className="flex items-center justify-center">
            <div className="w-64 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: t('allowed'), value: totalStats.allowed },
                      { name: t('denied'), value: totalStats.denied },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    <Cell fill="#10b981" />
                    <Cell fill="#ef4444" />
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181b',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="ml-8 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-emerald-500" />
                <span className="text-sm text-zinc-400">{t('allowed')}: {totalStats.allowed}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded bg-red-500" />
                <span className="text-sm text-zinc-400">{t('denied')}: {totalStats.denied}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
