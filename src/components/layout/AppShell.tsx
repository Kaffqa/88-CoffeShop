import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BadgePercent,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  Eye,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Package,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatHariTanggalSekarangWIB, ROLE_LABELS, type UserRole } from '../../lib/format';
import { ToastUndo, type ToastState } from '../ui/ToastUndo';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  barista: [
    { to: '/barista/fefo', label: 'Prioritas FEFO', shortLabel: 'FEFO', icon: CalendarDays },
    { to: '/barista/waste', label: 'Food Waste', shortLabel: 'Waste', icon: Trash2 },
    { to: '/barista/promo', label: 'Promo Aktif', shortLabel: 'Promo', icon: BadgePercent },
  ],
  supervisor: [
    { to: '/supervisor/dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard },
    { to: '/supervisor/inventaris', label: 'Data Bahan', shortLabel: 'Bahan', icon: Package },
    { to: '/supervisor/promo', label: 'Promo Kritis', shortLabel: 'Promo', icon: BadgePercent },
    { to: '/supervisor/audit', label: 'Audit & Akun', shortLabel: 'Audit', icon: ShieldCheck },
  ],
  owner: [
    { to: '/owner/dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: BarChart3 },
    { to: '/owner/monitoring', label: 'Monitoring', shortLabel: 'Pantau', icon: Eye },
    { to: '/owner/laporan', label: 'Laporan', shortLabel: 'Laporan', icon: FileSpreadsheet },
  ],
};

interface AppShellProps {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  toast?: ToastState | null;
  onDismissToast?: () => void;
}

export function AppShell({
  title,
  subtitle,
  headerRight,
  children,
  toast = null,
  onDismissToast = () => {},
}: AppShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const navItems = NAV_BY_ROLE[user.role];

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2B1D14] flex flex-col lg:flex-row">
      {/* Sidebar Desktop (>=1024px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#F5EFE6] border-r border-[#E8DDD0]">
        <div className="bg-[#4A2C17] text-white px-5 py-4 flex items-center gap-3">
          <img
            src="/logo-88.jpg"
            alt="Logo 88 Coffee"
            width={40}
            height={40}
            className="w-10 h-10 rounded-full object-cover bg-white shrink-0 border border-[#E8DDD0]"
          />
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight truncate">88 Coffee</p>
            <p className="text-xs text-[#E8DDD0] truncate">
              {user.name} · {ROLE_LABELS[user.role]}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5" aria-label="Menu utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'relative flex items-center gap-3 px-4 py-3 rounded-[4px] text-sm transition-all',
                    isActive
                      ? 'bg-white text-[#2B1D14] font-semibold border border-[#E8DDD0] border-l-[3px] border-l-[#4A2C17] shadow-[0_1px_4px_rgba(43,29,20,0.06)]'
                      : 'text-[#6E5D50] font-medium border border-transparent hover:bg-white/60 hover:text-[#2B1D14]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={[
                        'w-[18px] h-[18px] shrink-0 transition-colors',
                        isActive ? 'text-[#4A2C17]' : 'text-[#8C7B6E]',
                      ].join(' ')}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E8DDD0]">
          {user.role === 'owner' && (
            <div className="mb-2.5 px-3 py-2 rounded-lg bg-[#FAF6F0] border border-[#E8DDD0] flex items-center gap-2 text-xs text-[#6E5D50]">
              <ClipboardCheck className="w-3.5 h-3.5 text-[#4A2C17] shrink-0" />
              <span>Akses Read-Only (Pemantau)</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[4px] text-sm font-semibold text-[#B3261E] hover:bg-[#B3261E]/8 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Mobile & Tablet */}
        <div className="lg:hidden sticky top-0 z-30 bg-[#4A2C17] text-white px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo-88.jpg"
              alt="Logo 88 Coffee"
              width={32}
              height={32}
              className="w-8 h-8 rounded-full object-cover bg-white shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight truncate">88-FEFO</p>
              <p className="text-[11px] text-[#E8DDD0] truncate">
                {user.name} · {ROLE_LABELS[user.role]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-10">
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-[#2B1D14] tracking-tight">
                  {title}
                </h1>
                {user.role === 'owner' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E8DDD0] text-[#4A2C17]">
                    Read-Only
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#6E5D50] mt-0.5">
                {subtitle ?? formatHariTanggalSekarangWIB()}
              </p>
            </div>
            {headerRight && <div className="flex items-center gap-2 flex-wrap shrink-0">{headerRight}</div>}
          </header>

          {children}
        </main>
      </div>

      {/* Bottom Navigation Bar Mobile & Tablet (<1024px) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E8DDD0] shadow-[0_-2px_10px_rgba(43,29,20,0.06)] pb-safe"
        aria-label="Navigasi bawah"
      >
        <div
          className={[
            'grid h-16',
            navItems.length === 4 ? 'grid-cols-4' : 'grid-cols-3',
          ].join(' ')}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
                    isActive ? 'text-[#96591F]' : 'text-[#6E5D50]',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={[
                        'p-1.5 rounded-lg transition-colors',
                        isActive ? 'bg-[#FAF6F0]' : '',
                      ].join(' ')}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="truncate">{item.shortLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      <ToastUndo toast={toast} onDismiss={onDismissToast} />
    </div>
  );
}
