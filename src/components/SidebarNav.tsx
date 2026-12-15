import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Plus,
  PlusCircle,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { PageRoute } from '../types';
import { getUserInitials } from '../utils/supabaseMapper';

interface SidebarNavProps {
  activePage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  needsReviewCount: number;
  userDisplayName: string;
  userEmail: string;
  isDemoAccount: boolean;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export function SidebarNav({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  needsReviewCount,
  userDisplayName,
  userEmail,
  isDemoAccount,
  onLogout,
  isLoggingOut,
}: SidebarNavProps) {
  const { t } = useLanguage();
  const initials = getUserInitials(userDisplayName || userEmail);
  const isAccountActive = activePage === 'akun';

  const navItems: Array<{
    id: PageRoute;
    label: string;
    shortLabel: string;
    icon: typeof LayoutDashboard;
    desktopTour?: string;
    mobileTour?: string;
  }> = [
    {
      id: 'beranda',
      label: t.nav.beranda,
      shortLabel: t.nav.berandaShort,
      icon: LayoutDashboard,
    },
    {
      id: 'catat',
      label: t.nav.catat,
      shortLabel: t.nav.catatShort,
      icon: PlusCircle,
      desktopTour: 'nav-record',
      mobileTour: 'nav-record-mobile',
    },
    {
      id: 'riwayat',
      label: t.nav.riwayat,
      shortLabel: t.nav.riwayatShort,
      icon: ListOrdered,
    },
    {
      id: 'analitik',
      label: t.nav.analitik,
      shortLabel: t.nav.analitikShort,
      icon: BarChart3,
    },
  ];

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside
        aria-label={t.nav.mainAria}
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-md transition-[width] duration-200 dark:border-slate-800 dark:bg-slate-900/95 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-[256px]'
        }`}
      >
        {/* Brand Row */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200/70 px-4 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => onNavigate('beranda')}
            className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm dark:bg-blue-600">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            {!collapsed && (
              <span className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Spendly
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* 4 Core Navigation Links */}
        <nav className="flex-1 space-y-1.5 px-3 py-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const showReviewCount = item.id === 'riwayat' && needsReviewCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                data-tour={item.desktopTour}
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className={`group relative flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-sky-300'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-blue-600 dark:text-sky-400'
                      : 'text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-200'
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && showReviewCount && (
                  <span className="ml-auto font-mono text-xs font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                    {needsReviewCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Controls: User Profile (Entry to Account & Settings) + Logout */}
        <div className="space-y-2.5 border-t border-slate-200/70 p-3 dark:border-slate-800/80">
          <button
            type="button"
            data-tour="nav-profile"
            onClick={() => onNavigate('akun')}
            aria-current={isAccountActive ? 'page' : undefined}
            data-testid="sidebar-user-profile"
            className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
              isAccountActive
                ? 'border-blue-300 bg-blue-50/80 ring-1 ring-blue-200 dark:border-sky-500/60 dark:bg-blue-950/60 dark:ring-sky-500/30'
                : 'border-slate-200/80 bg-slate-50/80 hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700 dark:hover:bg-slate-800'
            } ${collapsed ? 'justify-center p-2' : ''}`}
            title={`${t.nav.accountSettings} (${userDisplayName} · ${userEmail})`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 font-mono text-xs font-bold text-white">
              {initials}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p
                  data-testid="sidebar-user-name"
                  className="truncate text-xs font-semibold text-slate-900 dark:text-white"
                >
                  {userDisplayName}
                </p>
                <p
                  data-testid="sidebar-user-email"
                  className="truncate text-[11px] text-slate-500 dark:text-slate-400"
                >
                  {isAccountActive ? t.nav.accountSettings : userEmail}
                </p>
                {isDemoAccount && (
                  <span
                    data-testid="demo-mode-pill"
                    className="mt-1 inline-flex items-center rounded-md bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/90 dark:text-sky-300"
                  >
                    {t.nav.demoAccount}
                  </span>
                )}
              </div>
            )}
          </button>

          <button
            type="button"
            data-testid="logout-btn"
            onClick={onLogout}
            disabled={isLoggingOut}
            aria-label={t.nav.mobileLogoutAria}
            title={t.common.logout}
            className={`flex min-h-[40px] w-full items-center gap-3 rounded-xl border border-rose-200/80 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-rose-600 dark:border-rose-900/50 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40 ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && (
              <span className="whitespace-nowrap">
                {isLoggingOut ? t.common.loggingOut : t.common.logout}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header (<= 56px) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        <button
          type="button"
          onClick={() => onNavigate('beranda')}
          className="flex min-w-0 items-center gap-2 focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-blue-600">
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap dark:text-white">
            Spendly
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {activePage !== 'catat' && activePage !== 'beranda' && (
            <button
              type="button"
              onClick={() => onNavigate('catat')}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.nav.mobileRecordBtn}</span>
            </button>
          )}

          <button
            type="button"
            data-tour="nav-profile-mobile"
            data-testid="mobile-user-profile"
            onClick={() => onNavigate('akun')}
            aria-current={isAccountActive ? 'page' : undefined}
            aria-label={t.nav.openAccountSettingsTitle}
            title={`${userDisplayName} · ${t.nav.accountSettings}`}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 font-mono text-[11px] font-bold text-white transition-all hover:bg-blue-700 ${
              isAccountActive
                ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-white dark:ring-sky-400 dark:ring-offset-slate-900'
                : ''
            }`}
          >
            {initials}
          </button>

          <button
            type="button"
            data-testid="mobile-logout-btn"
            onClick={onLogout}
            disabled={isLoggingOut}
            aria-label={t.nav.mobileLogoutAria}
            title={t.common.logout}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (4 Core Tabs) */}
      <nav
        aria-label={t.nav.mobileAria}
        className="fixed inset-x-0 bottom-0 z-30 grid h-[60px] grid-cols-4 border-t border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-tour={item.mobileTour}
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                isActive
                  ? 'text-blue-600 dark:text-sky-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
