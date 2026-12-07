/**
 * @fileoverview Pure spatial grid engine for Virtual Room movement, desk seat
 * occupancy detection, layout template generation, room code generation, and
 * schedule formatting.
 */

import type {
  GridPoint,
  RoomCategory,
  RoomDesk,
  RoomParticipant,
  RoomSizePreset,
  RoomTemplate,
  SyncState,
  VirtualRoom,
} from './types.ts';

/** Cardinal movement directions triggered via D-pad or keyboard WASD/Arrows. */
export type MoveDirection = 'up' | 'down' | 'left' | 'right';

/** Minimum and maximum interactive camera zoom scale bounds. */
export const ZOOM_BOUNDS = { min: 0.45, max: 1.75, step: 0.15 } as const;

/** Spacious floorplan dimension presets for newly created Virtual Rooms. */
export const ROOM_SIZE_PRESETS: Record<
  RoomSizePreset,
  { id: RoomSizePreset; label: string; cols: number; rows: number; detail: string }
> = {
  cozy: { id: 'cozy', label: 'Cozy Pod', cols: 9, rows: 7, detail: '9 x 7 tiles' },
  studio: { id: 'studio', label: 'Studio Floor', cols: 12, rows: 8, detail: '12 x 8 tiles' },
  hall: { id: 'hall', label: 'Grand Hall', cols: 16, rows: 10, detail: '16 x 10 tiles' },
};

/** Default grid size for newly created rooms. */
export const DEFAULT_ROOM_DIMENSIONS = { cols: 12, rows: 8 } as const;

/** Color state for the single reactive Wi-Fi connection indicator. */
export type NetworkWifiTone = 'green' | 'orange' | 'red';

/** Maps connection state and ping latency into green, orange, or red status. */
export function getNetworkWifiTone(
  isOnline: boolean,
  pingMs: number | null,
  syncState: SyncState
): NetworkWifiTone {
  if (!isOnline || syncState === 'error' || (pingMs !== null && pingMs >= 300)) {
    return 'red';
  }
  if (syncState === 'syncing' || (pingMs !== null && pingMs >= 120)) {
    return 'orange';
  }
  return 'green';
}

/** Standard emote palette available inside Virtual Rooms. */
export const ROOM_EMOTES = [
  { id: 'wave', symbol: '👋', label: 'Wave' },
  { id: 'idea', symbol: '💡', label: 'Idea' },
  { id: 'focus', symbol: '🎧', label: 'Focus' },
  { id: 'celebrate', symbol: '✨', label: 'Great!' },
  { id: 'coffee', symbol: '☕', label: 'Break' },
  { id: 'check', symbol: '✅', label: 'Ready' },
] as const;

/** Pre-generates a readable, distinct room invite code based on category. */
export function generateRoomCode(category: RoomCategory = 'Work Related'): string {
  const prefix =
    category === 'University Rooms'
      ? 'STD'
      : category === 'Friend Group'
        ? 'CLB'
        : 'OFC';
  const digits = Math.floor(100 + Math.random() * 900);
  const suffix = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `${prefix}-${digits}${suffix}`;
}

/** Formats ISO date (`YYYY-MM-DD`) and time (`HH:MM`) into a crisp schedule label. */
export function formatScheduleLabel(
  dateStr?: string,
  timeStr?: string,
  fallback = 'Open Session'
): string {
  if (!dateStr && !timeStr) return fallback;

  let datePart = '';
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    datePart = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  let timePart = '';
  if (timeStr && /^\d{2}:\d{2}$/.test(timeStr)) {
    const [hh, mm] = timeStr.split(':').map(Number);
    const ampm = hh >= 12 ? 'PM' : 'AM';
    const hour12 = hh % 12 === 0 ? 12 : hh % 12;
    timePart = `${hour12}:${String(mm).padStart(2, '0')} ${ampm}`;
  }

  if (datePart && timePart) return `${datePart} · ${timePart}`;
  return datePart || timePart || fallback;
}

/**
 * Returns true when a room is currently active according to its schedule:
 * either an Open 24/7 / Open Session room or within its scheduled session window
 * (from 5 minutes before start through 2 hours after start).
 */
export function isRoomScheduledLive(
  room: Pick<VirtualRoom, 'scheduledDate' | 'scheduledTime' | 'scheduleLabel' | 'isPublicDemo'>,
  now: Date = new Date()
): boolean {
  const dateStr = room.scheduledDate?.trim();
  const timeStr = room.scheduledTime?.trim();

  if (
    dateStr &&
    timeStr &&
    /^\d{4}-\d{2}-\d{2}$/.test(dateStr) &&
    /^\d{2}:\d{2}$/.test(timeStr)
  ) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const [hh, mm] = timeStr.split(':').map(Number);
    const startMs = new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
    const nowMs = now.getTime();
    return nowMs >= startMs - 5 * 60_000 && nowMs <= startMs + 120 * 60_000;
  }

  const label = (room.scheduleLabel ?? '').toLowerCase();
  return (
    Boolean(room.isPublicDemo) ||
    label.includes('open 24/7') ||
    label.includes('open session')
  );
}

/** Builds structured, spacious desk coordinates for Round Office, Classroom, or Empty rooms. */
export function createTemplateDesks(
  template: RoomTemplate,
  prefix: string,
  cols: number = DEFAULT_ROOM_DIMENSIONS.cols,
  rows: number = DEFAULT_ROOM_DIMENSIONS.rows
): RoomDesk[] {
  if (template === 'empty') {
    return [];
  }

  const safeCols = Math.max(7, cols);
  const safeRows = Math.max(6, rows);
  const cx = Math.floor(safeCols / 2);
  const cy = Math.floor(safeRows / 2);

  if (template === 'classroom') {
    const desks: RoomDesk[] = [
      { id: `${prefix}-podium`, label: 'Host Podium', x: cx, y: 1, orientation: 'south', kind: 'podium' },
    ];

    const leftCols = safeCols >= 11 ? [cx - 3, cx - 2] : [cx - 2, cx - 1];
    const rightCols = safeCols >= 11 ? [cx + 2, cx + 3] : [cx + 1, cx + 2];
    const deskCols = [...leftCols, ...rightCols];
    const deskRows = safeRows >= 9 ? [3, 5, 7] : [3, 5];

    const rowLetters = ['A', 'B', 'C'];
    deskRows.forEach((rowY, rIdx) => {
      if (rowY >= safeRows) return;
      deskCols.forEach((colX, cIdx) => {
        if (colX < 0 || colX >= safeCols) return;
        desks.push({
          id: `${prefix}-d${rIdx}_${cIdx}`,
          label: `Desk ${rowLetters[rIdx] || 'D'}${cIdx + 1}`,
          x: colX,
          y: rowY,
          orientation: 'north',
          kind: 'desk',
        });
      });
    });

    if (safeCols >= 11 && safeRows >= 8) {
      desks.push(
        { id: `${prefix}-lounge-l`, label: 'Quiet Nook', x: 1, y: safeRows - 2, orientation: 'east', kind: 'lounge' },
        { id: `${prefix}-lounge-r`, label: 'Study Pod', x: safeCols - 2, y: safeRows - 2, orientation: 'west', kind: 'lounge' }
      );
    }

    return desks;
  }

  // Spacious Round Office conference ring centered at (cx, cy) plus corner study zones
  const wingOffset = safeCols >= 11 ? 2 : 1;
  const desks: RoomDesk[] = [
    { id: `${prefix}-hub`, label: 'Hub', x: cx, y: cy, orientation: 'south', kind: 'podium' },
    { id: `${prefix}-r1`, label: 'North', x: cx, y: cy - 1, orientation: 'south', kind: 'round-seat' },
    { id: `${prefix}-r2`, label: 'NE', x: cx + 1, y: cy - 1, orientation: 'west', kind: 'round-seat' },
    { id: `${prefix}-r3`, label: 'East', x: cx + wingOffset, y: cy, orientation: 'west', kind: 'round-seat' },
    { id: `${prefix}-r4`, label: 'SE', x: cx + 1, y: cy + 1, orientation: 'west', kind: 'round-seat' },
    { id: `${prefix}-r5`, label: 'South', x: cx, y: cy + 1, orientation: 'north', kind: 'round-seat' },
    { id: `${prefix}-r6`, label: 'SW', x: cx - 1, y: cy + 1, orientation: 'east', kind: 'round-seat' },
    { id: `${prefix}-r7`, label: 'West', x: cx - wingOffset, y: cy, orientation: 'east', kind: 'round-seat' },
    { id: `${prefix}-r8`, label: 'NW', x: cx - 1, y: cy - 1, orientation: 'east', kind: 'round-seat' },
  ];

  if (safeCols >= 11 && safeRows >= 8) {
    desks.push(
      { id: `${prefix}-q1`, label: 'Q1', x: 1, y: 1, orientation: 'south', kind: 'desk' },
      { id: `${prefix}-q2`, label: 'Q2', x: 2, y: 1, orientation: 'south', kind: 'desk' },
      { id: `${prefix}-lounge-tr`, label: 'Focus', x: safeCols - 2, y: 1, orientation: 'west', kind: 'lounge' },
      { id: `${prefix}-lounge-tr2`, label: 'Read', x: safeCols - 2, y: 2, orientation: 'west', kind: 'lounge' },
      { id: `${prefix}-pair-1`, label: 'P1', x: safeCols - 3, y: safeRows - 2, orientation: 'north', kind: 'desk' },
      { id: `${prefix}-pair-2`, label: 'P2', x: safeCols - 2, y: safeRows - 2, orientation: 'north', kind: 'desk' },
      { id: `${prefix}-break`, label: 'Cafe', x: 3, y: safeRows - 2, orientation: 'east', kind: 'lounge' }
    );
  } else {
    desks.push({
      id: `${prefix}-lounge`,
      label: 'Focus',
      x: safeCols - 2,
      y: safeRows - 2,
      orientation: 'north',
      kind: 'lounge',
    });
  }

  return desks;
}

/** Computes an ideal fit-to-viewport zoom factor for any room grid dimensions. */
export function computeFitZoom(
  cols: number,
  rows: number,
  viewportWidth: number,
  viewportHeight: number,
  tileSize = 68
): number {
  const boardW = Math.max(1, cols * tileSize);
  const boardH = Math.max(1, rows * tileSize);
  const availW = Math.max(240, viewportWidth - 32);
  const availH = Math.max(220, viewportHeight - 32);
  const raw = Math.min(availW / boardW, availH / boardH, 1.15);
  return clampZoom(Math.round(raw * 20) / 20);
}

/** Finds the closest unoccupied non-podium station from the user's current grid point. */
export function findNearestOpenDesk(
  pos: GridPoint,
  desks: RoomDesk[],
  participants: RoomParticipant[],
  selfUserId: string
): RoomDesk | null {
  const candidates = desks.filter((desk) => {
    if (desk.kind === 'podium') return false;
    const occupied = participants.some(
      (p) =>
        p.userId !== selfUserId &&
        (p.seatId === desk.id || (p.x === desk.x && p.y === desk.y))
    );
    return !occupied;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const distA = Math.abs(a.x - pos.x) + Math.abs(a.y - pos.y);
    const distB = Math.abs(b.x - pos.x) + Math.abs(b.y - pos.y);
    // Prefer an unvisited desk (> 0) if already seated, else closest
    if (distA === 0 && distB > 0) return 1;
    if (distB === 0 && distA > 0) return -1;
    return distA - distB;
  });

  return candidates[0];
}

/**
 * Computes the next avatar grid coordinate after a directional step, clamping
 * safely inside the room's walkable grid bounds (`[0, cols - 1]`, `[0, rows - 1]`).
 * Avoids stepping directly onto a solid podium/central table hub.
 */
export function computeNextPosition(
  current: GridPoint,
  direction: MoveDirection,
  room: Pick<VirtualRoom, 'gridCols' | 'gridRows' | 'desks'>
): GridPoint {
  const delta: Record<MoveDirection, GridPoint> = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  const candidate: GridPoint = {
    x: Math.max(0, Math.min(room.gridCols - 1, current.x + delta[direction].x)),
    y: Math.max(0, Math.min(room.gridRows - 1, current.y + delta[direction].y)),
  };

  const blockedByPodium = room.desks.some(
    (desk) => desk.kind === 'podium' && desk.x === candidate.x && desk.y === candidate.y
  );

  return blockedByPodium ? current : candidate;
}

/**
 * Finds the desk/seat ID at a participant's grid position if occupied.
 */
export function findDeskAtPosition(pos: GridPoint, desks: RoomDesk[]): RoomDesk | null {
  return desks.find((d) => d.x === pos.x && d.y === pos.y) ?? null;
}

/**
 * Evaluates desk occupancy status across all active room participants.
 */
export function getDeskOccupancyMap(
  desks: RoomDesk[],
  participants: RoomParticipant[]
): Record<string, RoomParticipant | null> {
  const map: Record<string, RoomParticipant | null> = {};
  for (const desk of desks) {
    const occupant =
      participants.find(
        (p) => p.seatId === desk.id || (p.x === desk.x && p.y === desk.y)
      ) ?? null;
    map[desk.id] = occupant;
  }
  return map;
}

/** Clamps zoom level strictly within supported viewport bounds. */
export function clampZoom(zoom: number): number {
  const rounded = Math.round(zoom * 100) / 100;
  return Math.max(ZOOM_BOUNDS.min, Math.min(ZOOM_BOUNDS.max, rounded));
}

/** Computes Manhattan distance between two participants for spatial proximity. */
export function getNearbyParticipants(
  selfPos: GridPoint,
  selfUserId: string,
  participants: RoomParticipant[],
  radius = 2
): RoomParticipant[] {
  return participants.filter((p) => {
    if (p.userId === selfUserId) return false;
    const distance = Math.abs(p.x - selfPos.x) + Math.abs(p.y - selfPos.y);
    return distance <= radius;
  });
}
