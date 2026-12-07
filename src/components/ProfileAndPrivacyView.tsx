/**
 * @fileoverview User Profile Dashboard & Privacy Settings views featuring
 * editable profile fields, automatic connection & resync status, unified 5-theme
 * palette selector, PWA install button, push notifications, and privacy controls.
 */

import React, { useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Download,
  FileText,
  HelpCircle,
  Lock,
  LogOut,
  Palette,
  RefreshCw,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getNetworkWifiTone } from '../core/roomEngine.ts';
import { VREALM_THEMES } from '../core/themes.ts';
import type {
  OfflineMutation,
  PresenceStatus,
  PrivacySettings,
  ProfileVisibility,
  SyncState,
  ThemeId,
  UserProfile,
} from '../core/types.ts';
import type { NotificationPermissionState } from '../services/notificationService.ts';
import { AvatarSvg } from './AvatarSvg.tsx';

interface ProfileDashboardViewProps {
  user: UserProfile;
  themeId: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  isOnline: boolean;
  wsConnected: boolean;
  pingMs: number | null;
  syncState: SyncState;
  outbox: OfflineMutation[];
  onResyncNow: () => Promise<void>;
  notificationPermission: NotificationPermissionState;
  onRequestNotifications: () => Promise<void>;
  onTestNotification: () => Promise<void>;
  canPromptInstall: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallPWA: () => Promise<void>;
  onSaveProfile: (patch: {
    displayName: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    roleTitle: string;
  }) => Promise<void>;
  onShareProfile: () => void;
  onOpenAvatarStudio: () => void;
  onOpenPrivacy: () => void;
  onOpenTutorial: () => void;
  onOpenLegal: (tab?: 'terms' | 'privacy' | 'disclaimer') => void;
  onSignOut: () => void;
}

export const ProfileDashboardView: React.FC<ProfileDashboardViewProps> = ({
  user,
  themeId,
  onSelectTheme,
  isOnline,
  wsConnected,
  pingMs,
  syncState,
  outbox,
  onResyncNow,
  notificationPermission,
  onRequestNotifications,
  onTestNotification,
  canPromptInstall,
  isInstalled,
  isIOS,
  onInstallPWA,
  onSaveProfile,
  onShareProfile,
  onOpenAvatarStudio,
  onOpenPrivacy,
  onOpenTutorial,
  onOpenLegal,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber);
  const [roleTitle, setRoleTitle] = useState(user.roleTitle);
  const [savedNotice, setSavedNotice] = useState(false);
  const [resyncing, setResyncing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({ displayName, fullName, email, phoneNumber, roleTitle });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleResync = async () => {
    setResyncing(true);
    try {
      await onResyncNow();
    } finally {
      setResyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
            Account &amp; Workspace Preferences
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            User Profile Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onShareProfile}
            className="min-h-[46px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-sky-500" />
            Share Profile
          </button>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="min-h-[46px] px-4 rounded-xl vr-sidebar text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            Privacy Settings
          </button>
        </div>
      </div>

      {/* Hero Summary Card */}
      <section className="rounded-3xl vr-hero-gradient text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onOpenAvatarStudio}
            className="relative w-20 h-20 rounded-3xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 hover:scale-105 transition-transform cursor-pointer"
            aria-label="Edit avatar appearance"
          >
            <AvatarSvg appearance={user.avatar} size={68} />
          </button>
          <div>
            <h2 className="font-display text-2xl font-bold">{user.displayName}</h2>
            <p className="text-sm sm:text-base text-sky-200">@{user.username} · {user.roleTitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAvatarStudio}
          className="min-h-[46px] px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-sky-300" />
          Customize Avatar
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Personal Details
            </h2>
            {savedNotice && (
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-4 h-4" />
                {isOnline ? 'Saved to account' : 'Queued for auto-sync'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Role / Study Track
            </label>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-xl vr-accent-gradient text-white font-display font-bold text-base cursor-pointer hover:brightness-105"
          >
            {isOnline ? 'Save Profile Changes' : 'Queue Offline Profile Update'}
          </button>
        </form>

        {/* Connection Health, 5 Themes, Notifications & PWA */}
        <section className="lg:col-span-5 space-y-4">
          {/* Workspace Sync Card */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {isOnline ? (
                  <Wifi
                    className={`w-5 h-5 ${
                      getNetworkWifiTone(isOnline, pingMs, syncState) === 'green'
                        ? 'text-emerald-500'
                        : getNetworkWifiTone(isOnline, pingMs, syncState) === 'orange'
                          ? 'text-amber-500'
                          : 'text-rose-500'
                    }`}
                  />
                ) : (
                  <WifiOff className="w-5 h-5 text-rose-500" />
                )}
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Workspace Sync
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {!isOnline
                      ? 'Offline: changes saved locally'
                      : wsConnected
                        ? `Live${pingMs !== null ? ` · ${pingMs}ms` : ''}`
                        : pingMs !== null
                          ? `Online · ${pingMs}ms`
                          : 'Connected'}
                  </p>
                </div>
              </div>
              <span className="text-sm font-mono font-semibold text-slate-700 dark:text-slate-200">
                {outbox.length} queued
              </span>
            </div>

            <button
              type="button"
              disabled={!isOnline || resyncing}
              onClick={() => void handleResync()}
              className="w-full min-h-[46px] px-4 rounded-xl vr-sidebar disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${resyncing ? 'animate-spin' : ''}`} />
              {resyncing ? 'Syncing...' : 'Sync Now'}
            </button>
          </div>

          {/* 5 Workspace Themes */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-sky-500" />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Workspace Theme (5 Palettes)
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {VREALM_THEMES.map((themeItem) => {
                const selected = themeItem.id === themeId;
                return (
                  <button
                    key={themeItem.id}
                    type="button"
                    onClick={() => onSelectTheme(themeItem.id)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${themeItem.previewSidebar} 55%, ${themeItem.previewAccent} 55%)`,
                        }}
                      />
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {themeItem.label}
                      </span>
                    </div>
                    {selected && <Check className="w-4 h-4 text-sky-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Push Notifications Card */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <Bell className="w-5 h-5 text-sky-500" />
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Push Notifications
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Browser permission: {notificationPermission}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {notificationPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={onRequestNotifications}
                  className="flex-1 min-h-[46px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-bold cursor-pointer"
                >
                  Enable Permission
                </button>
              )}
              <button
                type="button"
                onClick={onTestNotification}
                className="flex-1 min-h-[46px] px-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-sm font-bold cursor-pointer"
              >
                Send Test Notification
              </button>
            </div>
          </div>

          {/* PWA Install, Guide, Terms & Log Out */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            {canPromptInstall && (
              <button
                type="button"
                onClick={onInstallPWA}
                className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Install VRealm Mobile App
              </button>
            )}

            {!isInstalled && !canPromptInstall && isIOS && (
              <p className="text-sm text-slate-600 dark:text-slate-300 px-1">
                iOS tip: tap Safari Share then &ldquo;Add to Home Screen&rdquo; for offline fullscreen mode.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenTutorial}
                className="min-h-[46px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-sky-500" />
                Replay Tour
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('disclaimer')}
                className="min-h-[46px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-sky-500" />
                Terms &amp; Notice
              </button>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[46px] px-4 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-sm font-bold flex items-center justify-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Log Out
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

interface PrivacySettingsViewProps {
  privacy: PrivacySettings;
  onUpdatePrivacy: (patch: Partial<PrivacySettings>) => Promise<void>;
  onBackToProfile: () => void;
}

export const PrivacySettingsView: React.FC<PrivacySettingsViewProps> = ({
  privacy,
  onUpdatePrivacy,
  onBackToProfile,
}) => {
  const [newHandle, setNewHandle] = useState('');
  const [targetList, setTargetList] = useState<'blockedUsers' | 'mutedUsers'>('mutedUsers');

  const handleAddRestriction = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newHandle.trim();
    if (!cleaned) return;
    const handle = cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
    const existing = privacy[targetList];
    if (!existing.includes(handle)) {
      await onUpdatePrivacy({ [targetList]: [...existing, handle] });
    }
    setNewHandle('');
  };

  const removeRestriction = async (list: 'blockedUsers' | 'mutedUsers', handle: string) => {
    await onUpdatePrivacy({
      [list]: privacy[list].filter((item) => item !== handle),
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
            Security &amp; Visibility
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Privacy Settings
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToProfile}
          className="min-h-[46px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
        >
          Back to Profile
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-sky-500" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Two-Factor Authentication
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Require secondary verification on unfamiliar devices
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={privacy.twoFactorEnabled}
            onClick={() => onUpdatePrivacy({ twoFactorEnabled: !privacy.twoFactorEnabled })}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-bold cursor-pointer transition-colors ${
              privacy.twoFactorEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {privacy.twoFactorEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Sliders className="w-5 h-5 text-indigo-500" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Profile Visibility
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Control who can locate your avatar across rooms
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['PUBLIC', 'PRIVATE'] as ProfileVisibility[]).map((vis) => (
              <button
                key={vis}
                type="button"
                onClick={() => onUpdatePrivacy({ visibility: vis })}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-bold cursor-pointer ${
                  privacy.visibility === vis
                    ? 'vr-sidebar text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {vis}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Presence Status
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Badge shown on your room desk
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['AUTO', 'ONLINE', 'AWAY'] as PresenceStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => onUpdatePrivacy({ status })}
                className={`min-h-[44px] px-3 rounded-xl text-sm font-bold cursor-pointer ${
                  privacy.status === status
                    ? 'vr-sidebar text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-amber-500" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Allow Push Alerts
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Notify on new inbox messages &amp; room mentions
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={privacy.pushNotificationsEnabled}
            onClick={() =>
              onUpdatePrivacy({
                pushNotificationsEnabled: !privacy.pushNotificationsEnabled,
              })
            }
            className={`min-h-[44px] px-4 rounded-xl text-sm font-bold cursor-pointer ${
              privacy.pushNotificationsEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {privacy.pushNotificationsEnabled ? 'Active' : 'Muted'}
          </button>
        </div>
      </section>

      {/* Manage Blocked & Muted Handles */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Manage Muted &amp; Blocked Users
        </h2>

        <form onSubmit={handleAddRestriction} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            placeholder="@username"
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
          />
          <select
            value={targetList}
            onChange={(e) => setTargetList(e.target.value as 'blockedUsers' | 'mutedUsers')}
            className="min-h-[48px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
          >
            <option value="mutedUsers">Mute Alerts</option>
            <option value="blockedUsers">Block User</option>
          </select>
          <button
            type="submit"
            className="min-h-[48px] px-5 rounded-xl vr-sidebar text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Muted ({privacy.mutedUsers.length})
            </p>
            {privacy.mutedUsers.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No muted handles.</p>
            ) : (
              <ul className="space-y-1.5">
                {privacy.mutedUsers.map((handle) => (
                  <li
                    key={handle}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    <span>{handle}</span>
                    <button
                      type="button"
                      onClick={() => removeRestriction('mutedUsers', handle)}
                      aria-label={`Unmute ${handle}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Blocked ({privacy.blockedUsers.length})
            </p>
            {privacy.blockedUsers.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No blocked handles.</p>
            ) : (
              <ul className="space-y-1.5">
                {privacy.blockedUsers.map((handle) => (
                  <li
                    key={handle}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    <span>{handle}</span>
                    <button
                      type="button"
                      onClick={() => removeRestriction('blockedUsers', handle)}
                      aria-label={`Unblock ${handle}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
