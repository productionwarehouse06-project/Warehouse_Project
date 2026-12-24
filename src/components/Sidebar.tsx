import {
  LayoutDashboard,
  PlusCircle,
  Table2,
  FileText,
  Settings,
  LogOut,
  RefreshCw,
  X,
} from 'lucide-react';
import { AppView } from '../types';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  userEmail: string;
  userName: string;
  spreadsheetTitle: string;
  pendingCount: number;
  isLoading: boolean;
  onRefresh: () => void;
  onSignOut: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'input', label: 'Input Reject', icon: PlusCircle },
  { id: 'data', label: 'Data Retur', icon: Table2 },
  { id: 'surat-jalan', label: 'Surat Jalan', icon: FileText },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export function Sidebar({
  activeView,
  onSelectView,
  userEmail,
  userName,
  spreadsheetTitle,
  pendingCount,
  isLoading,
  onRefresh,
  onSignOut,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (view: AppView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="px-5 py-5 flex items-center justify-between border-b border-slate-100">
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Retur Blister
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.id === 'data' && pendingCount > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    isActive ? 'text-slate-300' : 'text-amber-700'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-slate-100 space-y-3">
        <div className="space-y-0.5">
          <p className="text-xs text-slate-500 truncate" title={spreadsheetTitle}>
            {spreadsheetTitle || 'Belum terhubung'}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-50 pt-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Menyinkronkan...' : 'Muat ulang data'}</span>
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-900 truncate">{userName || 'Admin'}</p>
            <p className="text-[11px] text-slate-500 truncate" title={userEmail}>
              {userEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0"
            title="Keluar akun Google"
            aria-label="Keluar akun Google"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:shrink-0 lg:sticky lg:top-0 lg:h-screen no-print">
        {navContent}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
