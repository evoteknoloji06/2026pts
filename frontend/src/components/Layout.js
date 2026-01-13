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
  ChevronLeft,
  ChevronRight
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const sidebarWidth = sidebarCollapsed ? 'w-16' : 'w-56';
  const mainMargin = sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-56';

  return (
    <div className="min-h-screen bg-zinc-950" data-testid="app-layout">
      {/* Mobile menu button */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="fixed top-4 left-4 z-50 lg:hidden p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
        data-testid="mobile-menu-btn"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar - Desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 ${sidebarWidth} bg-zinc-950 border-r border-zinc-800 
          transform transition-all duration-300 ease-in-out
          hidden lg:flex lg:flex-col`}
        data-testid="sidebar"
      >
        {/* Logo */}
        <div className={`h-14 flex items-center ${sidebarCollapsed ? 'justify-center' : 'px-4 gap-3'} border-b border-zinc-800`}>
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center flex-shrink-0">
            <Shield className="w-5 h-5 text-white" />
          </div>
          {!sidebarCollapsed && (
            <div className="overflow-hidden">
              <h1 className="text-base font-bold text-white tracking-tight">PlateGate</h1>
              <p className="text-[9px] text-zinc-500 uppercase tracking-wider">LPR System</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={sidebarCollapsed ? t(item.key) : ''}
                className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3 px-3'} py-2.5 rounded-lg transition-all ${
                  isActive
                    ? 'bg-blue-600/20 text-blue-400'
                    : 'text-zinc-500 hover:text-white hover:bg-zinc-800/50'
                }`}
                data-testid={`nav-${item.key}`}
              >
                <Icon size={18} className="flex-shrink-0" />
                {!sidebarCollapsed && (
                  <span className="text-sm font-medium truncate">{t(item.key)}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Toggle Button - matches live ticker border */}
        <div className="border-t border-zinc-800">
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="w-full h-14 flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-800/50 transition-colors"
            data-testid="sidebar-toggle"
          >
            {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      </aside>

      {/* Sidebar - Mobile */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-zinc-950 border-r border-zinc-800 
          transform transition-transform duration-300 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 flex items-center gap-3 px-4 border-b border-zinc-800">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">PlateGate</h1>
            <p className="text-[9px] text-zinc-500 uppercase tracking-wider">LPR System</p>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
                  isActive
                    ? 'bg-blue-600/20 text-blue-400'
                    : 'text-zinc-500 hover:text-white hover:bg-zinc-800/50'
                }`}
              >
                <Icon size={18} />
                <span className="text-sm font-medium">{t(item.key)}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className={`${mainMargin} min-h-screen transition-all duration-300`} data-testid="main-content">
        <Outlet />
      </main>
    </div>
  );
}
