/**
 * @fileoverview Categorized Virtual Rooms directory with Join by Code,
 * pre-generated room codes, real Date + Time pickers, and Round Office /
 * Classroom / Empty Studio templates.
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  Hash,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Users,
  X,
} from 'lucide-react';
import {
  formatScheduleLabel,
  generateRoomCode,
  isRoomScheduledLive,
  ROOM_SIZE_PRESETS,
} from '../core/roomEngine.ts';
import type { RoomCategory, RoomSizePreset, RoomTemplate, VirtualRoom } from '../core/types.ts';

interface VirtualRoomsDirectoryProps {
  rooms: VirtualRoom[];
  onEnterRoom: (roomId: string) => void;
  onJoinByCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onCreateRoom: (payload: {
    name: string;
    code: string;
    category: RoomCategory;
    template: RoomTemplate;
    sizePreset: RoomSizePreset;
    description: string;
    scheduledDate: string;
    scheduledTime: string;
    scheduleLabel: string;
  }) => Promise<void>;
  onShareRoom: (room: VirtualRoom) => void;
}

const CATEGORIES: Array<'All' | RoomCategory> = [
  'All',
  'University Rooms',
  'Work Related',
  'Friend Group',
];

const TEMPLATE_OPTIONS: Array<{ id: RoomTemplate; title: string; detail: string }> = [
  { id: 'round-office', title: 'Round Office', detail: 'Circular table & ring seats' },
  { id: 'classroom', title: 'Classroom Pod', detail: 'Host hub & desk rows' },
  { id: 'empty', title: 'Empty Studio', detail: 'Blank floorplan to customize' },
];

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const VirtualRoomsDirectory: React.FC<VirtualRoomsDirectoryProps> = ({
  rooms,
  onEnterRoom,
  onJoinByCode,
  onCreateRoom,
  onShareRoom,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | RoomCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinFeedback, setJoinFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [joining, setJoining] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<RoomCategory>('Work Related');
  const [newCode, setNewCode] = useState(() => generateRoomCode('Work Related'));
  const [newTemplate, setNewTemplate] = useState<RoomTemplate>('round-office');
  const [newSizePreset, setNewSizePreset] = useState<RoomSizePreset>('studio');
  const [newDesc, setNewDesc] = useState('');
  const [useScheduledTime, setUseScheduledTime] = useState(true);
  const [newDate, setNewDate] = useState(getTodayDateString);
  const [newTime, setNewTime] = useState('14:00');

  const openCreateModal = () => {
    setNewCode(generateRoomCode(newCategory));
    setShowCreate(true);
  };

  const handleCategoryChange = (cat: RoomCategory) => {
    setNewCategory(cat);
    setNewCode(generateRoomCode(cat));
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = joinCodeInput.trim().toUpperCase();
    if (!trimmed) return;
    setJoining(true);
    try {
      const res = await onJoinByCode(trimmed);
      setJoinFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setJoinCodeInput('');
      }
    } finally {
      setJoining(false);
    }
  };

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((room) => {
      if (selectedCategory !== 'All' && room.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        room.name.toLowerCase().includes(q) ||
        room.code.toLowerCase().includes(q) ||
        room.description.toLowerCase().includes(q) ||
        room.hostName.toLowerCase().includes(q)
      );
    });
  }, [rooms, selectedCategory, searchQuery]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const scheduleLabel = useScheduledTime
      ? formatScheduleLabel(newDate, newTime)
      : 'Open Session';
    await onCreateRoom({
      name: newName,
      code: newCode,
      category: newCategory,
      template: newTemplate,
      sizePreset: newSizePreset,
      description: newDesc,
      scheduledDate: useScheduledTime ? newDate : '',
      scheduledTime: useScheduledTime ? newTime : '',
      scheduleLabel,
    });
    setNewName('');
    setNewDesc('');
    setNewSizePreset('studio');
    setShowCreate(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
            Spaces &amp; Invite Codes
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Virtual Rooms
          </h1>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[48px] px-5 rounded-2xl vr-accent-gradient text-white font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          New Virtual Room
        </button>
      </div>

      {/* Join by Room Code & Search Filter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <form onSubmit={handleJoinSubmit} className="lg:col-span-5 flex items-center gap-2">
          <div className="relative flex-1">
            <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => {
                setJoinCodeInput(e.target.value.toUpperCase());
                setJoinFeedback(null);
              }}
              placeholder="Room code (e.g. VRM-DEMO)"
              aria-label="Join room by code"
              className="w-full min-h-[48px] pl-10 pr-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm sm:text-base font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <button
            type="submit"
            disabled={joining || !joinCodeInput.trim()}
            className="min-h-[48px] px-4 rounded-2xl bg-[#232C55] dark:bg-sky-500 hover:brightness-110 disabled:opacity-50 text-white text-sm font-bold whitespace-nowrap cursor-pointer"
          >
            {joining ? 'Joining...' : 'Join Code'}
          </button>
        </form>

        <div className="lg:col-span-7 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search rooms by code, name, or host..."
            aria-label="Search rooms"
            className="w-full min-h-[48px] pl-10 pr-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm sm:text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {joinFeedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-2xl border text-sm font-medium ${
            joinFeedback.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
          }`}
        >
          {joinFeedback.text}
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[44px] px-4 rounded-2xl text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#232C55] dark:bg-sky-500 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Room Cards */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <Users className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            No matching rooms found
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1">
            Clear your search filter, join using code VRM-DEMO, or create a new room.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRooms.map((room) => {
            const isRound =
              room.template === 'round-office' ||
              room.desks.some((d) => d.kind === 'round-seat');
            const isEmpty = room.desks.length === 0;

            return (
              <article
                key={room.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="h-32 vr-hero-gradient p-4 relative flex items-center justify-center overflow-hidden">
                    <svg
                      viewBox="0 0 240 96"
                      className="w-full h-full opacity-90"
                      aria-hidden="true"
                    >
                      <rect
                        x="8"
                        y="8"
                        width="224"
                        height="80"
                        rx="10"
                        fill="#0F172A"
                        fillOpacity="0.45"
                        stroke="#FFFFFF"
                        strokeOpacity="0.22"
                      />
                      {isEmpty ? (
                        <text
                          x="120"
                          y="52"
                          textAnchor="middle"
                          fill="#CBD5E1"
                          fontSize="11"
                          fontFamily="monospace"
                        >
                          OPEN BLANK FLOORPLAN
                        </text>
                      ) : isRound ? (
                        <g>
                          <circle cx="120" cy="48" r="18" fill="#4DB8FF" fillOpacity="0.85" />
                          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                            const rad = (deg * Math.PI) / 180;
                            const cx = 120 + Math.cos(rad) * 32;
                            const cy = 48 + Math.sin(rad) * 26;
                            return (
                              <circle
                                key={deg}
                                cx={cx}
                                cy={cy}
                                r="6"
                                fill="#E5BA8C"
                                fillOpacity="0.9"
                              />
                            );
                          })}
                        </g>
                      ) : (
                        <g>
                          <rect x="96" y="14" width="48" height="14" rx="4" fill="#4DB8FF" fillOpacity="0.85" />
                          {room.desks.slice(1, 7).map((desk, i) => {
                            const col = i % 3;
                            const row = Math.floor(i / 3);
                            return (
                              <rect
                                key={desk.id}
                                x={34 + col * 64}
                                y={40 + row * 22}
                                width="44"
                                height="13"
                                rx="3"
                                fill="#D99B66"
                                fillOpacity="0.85"
                              />
                            );
                          })}
                        </g>
                      )}
                    </svg>
                    <div className="absolute top-3 left-4 text-xs font-mono font-semibold text-sky-200 tracking-wider">
                      {room.code}
                    </div>
                    {isRoomScheduledLive(room) && (
                      <div className="absolute top-3 right-4 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 text-xs font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        Live
                      </div>
                    )}
                    <div className="absolute bottom-3 right-4 text-xs font-medium text-white/90">
                      {room.gridCols}x{room.gridRows} · {isEmpty ? 'Customizable' : `${room.desks.length} Stations`}
                    </div>
                  </div>

                  <div className="p-5">
                    <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-1">
                      {room.isPublicDemo ? `${room.category} · Public Room` : room.category}
                    </p>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {room.name}
                    </h2>
                    <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
                      {room.description}
                    </p>
                    <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-3">
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4 text-sky-500" />
                        {room.scheduleLabel}
                      </span>
                      <span>·</span>
                      <span>Host: {room.hostName}</span>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onEnterRoom(room.id)}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#232C55] dark:bg-sky-500 hover:brightness-110 text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    {isEmpty ? 'Open & Edit Room' : 'Enter Room'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareRoom(room)}
                    aria-label={`Share ${room.name}`}
                    className="min-h-[46px] min-w-[46px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fresh Workspace Tip when User only has the Shared Public Room */}
      {rooms.length <= 1 && (
        <div className="rounded-2xl bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-600 dark:text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>
            You are starting with a clean workspace. Join any friend&apos;s room using a Room Code above or create your own space.
          </span>
          <button
            type="button"
            onClick={openCreateModal}
            className="text-sm font-bold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer text-left"
          >
            Create first room
          </button>
        </div>
      )}

      {/* Create Room Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-room-title"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 id="create-room-title" className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                Create Virtual Room
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Room Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Study Circle"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Room Code (Auto)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    aria-label="Pre-generated room code"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-mono text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setNewCode(generateRoomCode(newCategory))}
                    aria-label="Regenerate room code"
                    className="min-h-[46px] min-w-[46px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Room Layout Template
              </label>
              <div className="grid grid-cols-3 gap-2">
                {TEMPLATE_OPTIONS.map((tpl) => {
                  const selected = newTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setNewTemplate(tpl.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/50'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60'
                      }`}
                    >
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {tpl.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {tpl.detail}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Room Size
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['cozy', 'studio', 'hall'] as RoomSizePreset[]).map((presetId) => {
                  const preset = ROOM_SIZE_PRESETS[presetId];
                  const selected = newSizePreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => setNewSizePreset(presetId)}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/50'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60'
                      }`}
                    >
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {preset.label}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {preset.detail}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => handleCategoryChange(e.target.value as RoomCategory)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              >
                <option value="Work Related">Work Related</option>
                <option value="University Rooms">University Rooms</option>
                <option value="Friend Group">Friend Group</option>
              </select>
            </div>

            {/* Real Date & Time Schedule Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-sky-500" />
                  Schedule Date &amp; Time
                </label>
                <button
                  type="button"
                  onClick={() => setUseScheduledTime((prev) => !prev)}
                  className="text-xs sm:text-sm font-semibold text-sky-600 dark:text-sky-400 cursor-pointer"
                >
                  {useScheduledTime ? 'Set Open 24/7 instead' : 'Set specific date & time'}
                </button>
              </div>

              {useScheduledTime ? (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    aria-label="Room schedule date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
                  />
                  <input
                    type="time"
                    aria-label="Room schedule time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
                  />
                </div>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-600 dark:text-slate-300">
                  Open Session: accessible anytime without a fixed start slot
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Open study session, design critique, or team standup."
                className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl vr-accent-gradient text-white font-display font-bold text-base cursor-pointer"
            >
              Launch Virtual Room
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
