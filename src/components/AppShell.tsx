/**
 * @fileoverview Responsive VRealm application shell combining a desktop sidebar,
 * compact mobile header + bottom tab navigation, live ping connection indicator,
 * and unified 5-theme selector.
 */

import React from 'react';
import {
  Building2,
  ChevronRight,
  Download,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Sparkles,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { getNetworkWifiTone } from '../core/roomEngine.ts';
import type { NavSection, SyncState, ThemeId, UserProfile } from '../core/types.ts';
import type { AppAlert } from '../services/notificationService.ts';
import { AvatarSvg } from './AvatarSvg.tsx';
import { ThemePicker } from './ThemePicker.tsx';
import { VRealmBrandMark } from './VRealmBrandMark.tsx';

interface AppShellProps {
  user: UserProfile;
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  unreadInboxCount: number;
  themeId: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  isOnline: boolean;
  wsConnected: boolean;
  pingMs: number | null;
  syncState: SyncState;
  pendingSyncCount: number;
  onManualSync: () => void;
  canPromptInstall: boolean;
  onInstallPWA: () => void;
  onOpenTutorial: () => void;
  onSignOut: () => void;
  alerts: AppAlert[];
  onDismissAlert: (id: string) => void;
  children: React.ReactNode;
}

const DESKTOP_NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'rooms', label: 'Virtual Rooms', icon: Building2 },
  { id: 'avatar', label: 'Avatar Studio', icon: Sparkles },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
];

const MOBILE_NAV_ITEMS: Array<{
  id: NavSection;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'rooms', mobileLabel: 'Rooms', icon: Building2 },
  { id: 'avatar', mobileLabel: 'Avatar', icon: Sparkles },
  { id: 'inbox', mobileLabel: 'Inbox', icon: Inbox },
  { id: 'profile', mobileLabel: 'Profile', icon: User },
];

export const AppShell: React.FC<AppShellProps> = ({
  user,
  activeSection,
  onNavigate,
  unreadInboxCount,
  themeId,
  onSelectTheme,
  isOnline,
  wsConnected,
  pingMs,
  syncState,
  pendingSyncCount,
  onManualSync,
  canPromptInstall,
  onInstallPWA,
  onOpenTutorial,
  onSignOut,
  alerts,
  onDismissAlert,
  children,
}) => {
  const isNavActive = (id: NavSection) => {
    if (id === 'rooms' && activeSection === 'room-canvas') return true;
    if (id === 'profile' && activeSection === 'privacy') return true;
    return activeSection === id;
  };

  const isProfileActive = activeSection === 'profile' || activeSection === 'privacy';

  const wifiTone = getNetworkWifiTone(isOnline, pingMs, syncState);
  const wifiColorClass =
    wifiTone === 'green'
      ? 'text-emerald-500'
      : wifiTone === 'orange'
        ? 'text-amber-500'
        : 'text-rose-500';

  const activeNavTitle =
    activeSection === 'dashboard'
      ? 'Dashboard'
      : activeSection === 'rooms'
        ? 'Virtual Rooms'
        : activeSection === 'room-canvas'
          ? 'Live Room'
          : activeSection === 'avatar'
            ? 'Avatar Studio'
            : activeSection === 'inbox'
              ? 'Inbox'
              : activeSection === 'privacy'
                ? 'Privacy Settings'
                : 'Profile';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F4F7FC] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-68 lg:w-72 shrink-0 flex-col justify-between vr-sidebar text-white p-5 border-r border-white/10">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <VRealmBrandMark size={40} />
            <div className="font-display text-xl font-extrabold tracking-wide leading-tight">
              VREALM
            </div>
          </div>

          {/* Clickable User Profile Card */}
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label={`Open profile for ${user.displayName}`}
            className={`w-full p-3.5 rounded-2xl transition-all flex items-center gap-3 text-left cursor-pointer border ${
              isProfileActive
                ? 'vr-accent-gradient border-white/30 shadow-md'
                : 'bg-white/10 hover:bg-white/15 border-white/10'
            }`}
          >
            <AvatarSvg appearance={user.avatar} size={44} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-base font-bold truncate">{user.displayName}</p>
              <p className="text-xs sm:text-[13px] text-sky-100/90 truncate">
                @{user.username} · {isProfileActive ? 'Profile Active' : 'Profile'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-sky-200 shrink-0" />
          </button>

          <nav aria-label="Workspace navigation" className="space-y-1.5">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full min-h-[48px] px-3.5 rounded-xl flex items-center justify-between text-[15px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'vr-accent-gradient text-white shadow-md'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.id === 'inbox' && unreadInboxCount > 0 && (
                    <span className="text-xs font-mono font-bold text-sky-200">
                      {unreadInboxCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Guide + Log Out */}
        <div className="pt-4 border-t border-white/10">

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenTutorial}
              className="min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-sky-100 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              Guide
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/25 text-sm font-bold text-rose-100 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Log Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 h-[54px] md:h-16 px-3 sm:px-6 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Open user profile"
            className="flex items-center gap-2 md:hidden min-h-[44px] pr-1 cursor-pointer"
          >
            <AvatarSvg appearance={user.avatar} size={32} />
            <span className="font-display text-base font-extrabold tracking-wide text-[#232C55] dark:text-white truncate max-w-[120px]">
              {user.displayName}
            </span>
          </button>

          <div className="hidden md:flex items-center text-sm font-semibold text-slate-600 dark:text-slate-300">
            <span>{activeNavTitle}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Single Reactive Wi-Fi Connection Indicator */}
            <div
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-1.5 text-slate-700 dark:text-slate-200"
              aria-label="Network connection status"
              title={
                !isOnline
                  ? 'Offline'
                  : wsConnected
                    ? `Live${pingMs !== null ? ` · ${pingMs}ms` : ''}`
                    : pingMs !== null
                      ? `Ping ${pingMs}ms`
                      : 'Online'
              }
            >
              {isOnline ? (
                <Wifi className={`w-4 h-4 ${wifiColorClass}`} />
              ) : (
                <WifiOff className="w-4 h-4 text-rose-500" />
              )}
              <span className="font-mono tabular-nums">
                {isOnline ? (pingMs !== null ? `${pingMs}ms` : 'Online') : 'Offline'}
              </span>
              {isOnline && pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={onManualSync}
                  aria-label={`Sync ${pendingSyncCount} pending changes`}
                  className="ml-0.5 text-sky-600 dark:text-sky-400 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{pendingSyncCount}</span>
                </button>
              )}
            </div>

            {canPromptInstall && (
              <button
                type="button"
                onClick={onInstallPWA}
                aria-label="Install VRealm app"
                className="min-h-[44px] px-3 rounded-xl bg-emerald-600 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <ThemePicker themeId={themeId} onSelectTheme={onSelectTheme} />

            <button
              type="button"
              onClick={onSignOut}
              aria-label="Log out"
              title="Log out"
              className="md:hidden min-h-[44px] min-w-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900 flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Canvas */}
        <main
          className={`flex-1 w-full mx-auto ${
            activeSection === 'room-canvas'
              ? 'p-2 sm:p-4 lg:p-5 pb-20 md:pb-5 max-w-[1600px]'
              : 'p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl'
          }`}
        >
          {!isOnline && (
            <div
              role="status"
              className="mb-5 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 text-sm font-medium flex items-center justify-between gap-2"
            >
              <span>
                Connection lost. Changes queue locally in IndexedDB and auto-resync when reconnected.
              </span>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Fixed Bottom Tab Bar on Mobile */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center relative cursor-pointer ${
                active
                  ? 'text-[#232C55] dark:text-sky-400 font-bold'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold tracking-tight mt-0.5">
                {item.mobileLabel}
              </span>
              {item.id === 'inbox' && unreadInboxCount > 0 && (
                <span className="absolute top-1 right-3.5 text-[11px] font-mono font-bold text-sky-600 dark:text-sky-400">
                  {unreadInboxCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Accessible Notification & Sync Alert Stack */}
      {alerts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-16 right-4 z-50 w-[calc(100%-2rem)] max-w-sm space-y-2 pointer-events-none"
        >
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="pointer-events-auto rounded-2xl bg-slate-900 dark:bg-slate-800 text-white p-4 shadow-2xl border border-white/10 flex items-start justify-between gap-3"
            >
              <div>
                <p className="font-display text-base font-bold">{alert.title}</p>
                <p className="text-sm text-slate-200 mt-0.5">{alert.body}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => onDismissAlert(alert.id)}
                className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
