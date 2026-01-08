import React, { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import {
  LayoutDashboard,
  Camera,
  CreditCard,
  DoorOpen,
  Building2,
  FileText,
  BarChart3,
  Settings,
  Menu,
  X,
  Shield,
  Cpu
} from 'lucide-react';

const navItems = [
  { path: '/', icon: LayoutDashboard, key: 'dashboard' },
  { path: '/cameras', icon: Camera, key: 'cameras' },
  { path: '/plates', icon: CreditCard, key: 'plates' },
  { path: '/gates', icon: DoorOpen, key: 'gates' },
  { path: '/sites', icon: Building2, key: 'sites' },
  { path: '/logs', icon: FileText, key: 'logs' },
  { path: '/reports', icon: BarChart3, key: 'reports' },
  { path: '/settings', icon: Settings, key: 'settings' },
];

export default function Layout() {
  const { t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen bg-zinc-950" data-testid="app-layout">
      {/* Mobile menu button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="fixed top-4 left-4 z-50 lg:hidden p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
        data-testid="mobile-menu-btn"
      >
        {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-zinc-950 border-r border-zinc-800 transform transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        data-testid="sidebar"
      >
        {/* Logo */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-zinc-800">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              PlateGate
            </h1>
            <p className="text-[10px] text-zinc-500 uppercase tracking-wider">LPR System</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                  isActive
                    ? 'bg-zinc-800/50 text-white border-l-2 border-blue-500'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800/30'
                }`}
                data-testid={`nav-${item.key}`}
              >
                <Icon size={20} />
                <span className="text-sm font-medium">{t(item.key)}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* System Info */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-zinc-800">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Cpu size={14} />
            <span>v1.0.0</span>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen" data-testid="main-content">
        <Outlet />
      </main>
    </div>
  );
}
