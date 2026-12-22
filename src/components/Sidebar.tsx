import React, { useState } from 'react';
import {
  BarChart3, Upload, MessageSquareText, Sparkles, Wand2, FileText, History,
  Settings, LayoutDashboard, Sun, Moon, LogOut, Menu, X,
} from 'lucide-react';
import { useApp, displayName } from '../lib/appContext';

export type Page =
  | { name: 'dashboard' }
  | { name: 'upload' }
  | { name: 'dataset'; id: string; tab?: 'analysis' | 'chat' | 'charts' | 'insights' | 'clean' | 'report' }
  | { name: 'history' }
  | { name: 'settings' };

const navItems: { key: string; label: string; icon: React.ElementType; page: Page }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, page: { name: 'dashboard' } },
  { key: 'upload', label: 'Upload Data', icon: Upload, page: { name: 'upload' } },
  { key: 'chat', label: 'AI Analyst', icon: MessageSquareText, page: { name: 'dashboard' } },
  { key: 'insights', label: 'AI Insights', icon: Sparkles, page: { name: 'dashboard' } },
  { key: 'clean', label: 'Data Cleaning', icon: Wand2, page: { name: 'dashboard' } },
  { key: 'reports', label: 'Reports', icon: FileText, page: { name: 'dashboard' } },
  { key: 'history', label: 'History', icon: History, page: { name: 'history' } },
  { key: 'settings', label: 'Settings', icon: Settings, page: { name: 'settings' } },
];

export default function Sidebar({ page, navigate }: { page: Page; navigate: (p: Page) => void }) {
  const { user, theme, toggleTheme, signOut, datasets } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeKey = (() => {
    if (page.name === 'upload') return 'upload';
    if (page.name === 'history') return 'history';
    if (page.name === 'settings') return 'settings';
    if (page.name === 'dataset') return 'dashboard';
    return 'dashboard';
  })();

  const handleNav = (item: (typeof navItems)[number]) => {
    setMobileOpen(false);
    if (['chat', 'insights', 'clean', 'reports'].includes(item.key)) {
      if (page.name === 'dataset') {
        navigate({ name: 'dataset', id: page.id, tab: item.key === 'chat' ? 'chat' : item.key === 'insights' ? 'insights' : item.key === 'clean' ? 'clean' : 'report' });
      } else if (datasets.length === 1) {
        navigate({ name: 'dataset', id: datasets[0].id, tab: item.key === 'chat' ? 'chat' : item.key === 'insights' ? 'insights' : item.key === 'clean' ? 'clean' : 'report' });
      } else {
        navigate({ name: 'upload' });
      }
      return;
    }
    navigate(item.page);
  };

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-500 to-accent-600 text-white shadow-lg shadow-navy-500/30">
          <BarChart3 className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold leading-tight text-slate-900 dark:text-white">DataGenius AI</p>
          <p className="text-[11px] text-slate-400">Analytics Platform</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.key === activeKey && ['dashboard', 'upload', 'history', 'settings'].includes(item.key);
          return (
            <button
              key={item.key}
              onClick={() => handleNav(item)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-gradient-to-r from-navy-600 to-accent-600 text-white shadow-md shadow-navy-500/25'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy-700 dark:text-slate-300 dark:hover:bg-navy-800/70 dark:hover:text-white'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-slate-100 p-3 dark:border-navy-800">
        <button onClick={toggleTheme} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800/70">
          {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
          {theme === 'light' ? 'Dark mode' : 'Light mode'}
        </button>
        <div className="flex items-center gap-3 rounded-xl px-3.5 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-navy-500 to-accent-600 text-xs font-bold text-white">
            {(user?.email ?? '?').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{displayName(user)}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
          <button onClick={() => void signOut()} title="Sign out" className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-40 rounded-xl border border-slate-200 bg-white p-2.5 shadow-md lg:hidden dark:border-navy-700 dark:bg-navy-900"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5 text-slate-700 dark:text-slate-200" />
      </button>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="h-full w-72 animate-slide-up bg-white shadow-2xl dark:bg-navy-900" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {content}
          </div>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-100 bg-white lg:block dark:border-navy-800 dark:bg-navy-900">
        {content}
      </aside>
    </>
  );
}
