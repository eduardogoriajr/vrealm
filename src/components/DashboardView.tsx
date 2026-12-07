/**
 * @fileoverview VRealm Dashboard view presenting active rooms, live connection
 * status, avatar presets, and push notification test with enlarged readable type.
 */

import React from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  Clock,
  HelpCircle,
  Share2,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { AVATAR_CATALOG } from '../core/avatarConfig.ts';
import { isRoomScheduledLive } from '../core/roomEngine.ts';
import type { NavSection, UserProfile, VirtualRoom } from '../core/types.ts';
import { AvatarSvg } from './AvatarSvg.tsx';

interface DashboardViewProps {
  user: UserProfile;
  rooms: VirtualRoom[];
  unreadInboxCount: number;
  onEnterRoom: (roomId: string) => void;
  onNavigate: (section: NavSection) => void;
  onShareRoom: (room: VirtualRoom) => void;
  onTriggerTestPush: () => void;
  onOpenTutorial: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  rooms,
  unreadInboxCount,
  onEnterRoom,
  onNavigate,
  onShareRoom,
  onTriggerTestPush,
  onOpenTutorial,
}) => {
  const bookmarked = rooms.filter((r) => r.isBookmarked);
  const featuredRooms = (bookmarked.length >= 3 ? bookmarked : rooms).slice(0, 3);
  const highlightedAvatars = AVATAR_CATALOG.filter(
    (item) =>
      item.id === 'cloud-mascot' ||
      item.id === 'bunny-mascot' ||
      item.id === 'bear-mascot'
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl vr-hero-gradient text-white p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <AvatarSvg appearance={user.avatar} size={70} label={`${user.displayName} avatar`} />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
                {user.displayName}
              </h1>
              <p className="text-sm sm:text-base text-slate-100/90 mt-1">
                {user.roleTitle} · {unreadInboxCount} unread{' '}
                {unreadInboxCount === 1 ? 'message' : 'messages'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenTutorial}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-sm sm:text-base font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-sky-300" />
              Guide
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-sm sm:text-base font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-sky-300" />
              Profile
            </button>
          </div>
        </div>
      </section>

      {/* Workspace Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex items-center justify-between">
          <div>
            <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Activity
            </p>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
              {user.stats.roomsVisited} Rooms · {user.stats.messagesSent} Chats
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {user.stats.emotesTriggered} room emotes sent
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <button
          type="button"
          onClick={onTriggerTestPush}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 flex items-center justify-between text-left hover:border-sky-400 dark:hover:border-sky-600 transition-[border-color] cursor-pointer"
        >
          <div>
            <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Notifications
            </p>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Send Test Alert
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {user.privacy.pushNotificationsEnabled
                ? 'Push notifications active'
                : 'Muted in privacy settings'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
        </button>
      </section>

      {/* Active Virtual Rooms */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Available Rooms
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className="text-sm sm:text-base font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer min-h-[44px]"
          >
            All Rooms ({rooms.length})
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {featuredRooms.map((room) => {
            const isLive = isRoomScheduledLive(room);
            return (
              <div
                key={room.id}
                className="relative rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600 hover:shadow-md transition-all"
              >
                <button
                  type="button"
                  onClick={() => onEnterRoom(room.id)}
                  aria-label={`Enter ${room.name}`}
                  className="w-full h-full p-5 text-left flex flex-col justify-between cursor-pointer rounded-2xl"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mb-2">
                      <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                        {room.code}
                      </span>
                      {isLive ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          Live
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                          {room.category}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      {room.name}
                    </h3>
                    <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
                      {room.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 pr-12 flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5 truncate">
                      <Clock className="w-3.5 h-3.5 shrink-0 text-sky-500" />
                      {room.scheduleLabel}
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0">
                      Open
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  aria-label={`Share ${room.name}`}
                  onClick={() => onShareRoom(room)}
                  className="absolute bottom-3.5 right-3.5 min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Avatar Showcase Banner */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Avatar Styles
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-0.5">
              Switch between mascot visors, dot-eye styles, outfits, and accessories.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('avatar')}
            className="min-h-[46px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-sky-500" />
            Customize Avatar
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {highlightedAvatars.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate('avatar')}
              className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 p-4 flex items-center gap-4 text-left hover:border-sky-400 transition-colors cursor-pointer"
            >
              <AvatarSvg
                appearance={{
                  ...user.avatar,
                  faceId: item.id,
                }}
                size={60}
              />
              <div>
                <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {item.name}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{item.tagline}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
