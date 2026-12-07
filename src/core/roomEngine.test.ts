import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampZoom,
  computeFitZoom,
  computeNextPosition,
  createTemplateDesks,
  DEFAULT_ROOM_DIMENSIONS,
  findDeskAtPosition,
  findNearestOpenDesk,
  formatScheduleLabel,
  generateRoomCode,
  getDeskOccupancyMap,
  getNearbyParticipants,
  getNetworkWifiTone,
  isRoomScheduledLive,
  ROOM_SIZE_PRESETS,
  ZOOM_BOUNDS,
} from './roomEngine.ts';
import { DEFAULT_AVATAR } from './avatarConfig.ts';
import type { RoomDesk, RoomParticipant, VirtualRoom } from './types.ts';

const sampleDesks: RoomDesk[] = [
  { id: 'podium-1', label: 'Host Desk', x: 3, y: 0, orientation: 'south', kind: 'podium' },
  { id: 'desk-1', label: 'Seat A1', x: 1, y: 2, orientation: 'north', kind: 'desk' },
  { id: 'desk-2', label: 'Seat A2', x: 3, y: 2, orientation: 'north', kind: 'desk' },
];

const sampleRoom: Pick<VirtualRoom, 'gridCols' | 'gridRows' | 'desks'> = {
  gridCols: 6,
  gridRows: 5,
  desks: sampleDesks,
};

test('computeNextPosition clamps to grid bounds and blocks solid podium tiles', () => {
  assert.deepEqual(computeNextPosition({ x: 0, y: 0 }, 'left', sampleRoom), { x: 0, y: 0 });
  assert.deepEqual(computeNextPosition({ x: 5, y: 4 }, 'right', sampleRoom), { x: 5, y: 4 });
  assert.deepEqual(computeNextPosition({ x: 3, y: 1 }, 'up', sampleRoom), { x: 3, y: 1 });
  assert.deepEqual(computeNextPosition({ x: 1, y: 1 }, 'down', sampleRoom), { x: 1, y: 2 });
});

test('createTemplateDesks generates expanded 12x8 round-office, classroom, and empty canvas', () => {
  assert.deepEqual(DEFAULT_ROOM_DIMENSIONS, { cols: 12, rows: 8 });
  assert.deepEqual(ROOM_SIZE_PRESETS.cozy, { id: 'cozy', label: 'Cozy Pod', cols: 9, rows: 7, detail: '9 x 7 tiles' });
  assert.deepEqual(ROOM_SIZE_PRESETS.hall, { id: 'hall', label: 'Grand Hall', cols: 16, rows: 10, detail: '16 x 10 tiles' });

  const round = createTemplateDesks('round-office', 'r');
  assert.ok(round.some((d) => d.kind === 'round-seat'));
  assert.ok(round.some((d) => d.kind === 'podium'));
  assert.ok(round.length >= 16);
  assert.ok(round.every((d) => d.x >= 0 && d.x < 12 && d.y >= 0 && d.y < 8));

  const empty = createTemplateDesks('empty', 'e');
  assert.equal(empty.length, 0);

  const classroom = createTemplateDesks('classroom', 'c');
  assert.equal(classroom.length, 11);
  assert.ok(classroom.every((d) => d.x >= 0 && d.x < 12 && d.y >= 0 && d.y < 8));

  const hallClassroom = createTemplateDesks('classroom', 'hc', 16, 10);
  assert.ok(hallClassroom.length >= 15);
});

test('generateRoomCode and formatScheduleLabel produce valid codes and readable date/time', () => {
  assert.match(generateRoomCode('University Rooms'), /^STD-\d{3}[A-Z]$/);
  assert.match(generateRoomCode('Work Related'), /^OFC-\d{3}[A-Z]$/);
  assert.match(generateRoomCode('Friend Group'), /^CLB-\d{3}[A-Z]$/);

  const formatted = formatScheduleLabel('2026-12-08', '14:30');
  assert.ok(formatted.includes('Dec'));
  assert.ok(formatted.includes('2:30 PM'));
});

test('isRoomScheduledLive accurately detects active sessions, upcoming slots, and open rooms', () => {
  const duringSlot = new Date(2026, 11, 7, 14, 30, 0);
  assert.equal(
    isRoomScheduledLive(
      { scheduledDate: '2026-12-07', scheduledTime: '14:00', scheduleLabel: 'Dec 7 · 2:00 PM' },
      duringSlot
    ),
    true
  );

  assert.equal(
    isRoomScheduledLive(
      { scheduledDate: '2026-12-08', scheduledTime: '10:00', scheduleLabel: 'Dec 8 · 10:00 AM' },
      duringSlot
    ),
    false
  );

  assert.equal(
    isRoomScheduledLive({ scheduleLabel: 'Open 24/7', isPublicDemo: true }, duringSlot),
    true
  );
});

test('getNetworkWifiTone maps ping latency and offline state to green, orange, or red', () => {
  assert.equal(getNetworkWifiTone(true, 28, 'synced'), 'green');
  assert.equal(getNetworkWifiTone(true, 180, 'synced'), 'orange');
  assert.equal(getNetworkWifiTone(true, 45, 'syncing'), 'orange');
  assert.equal(getNetworkWifiTone(true, 340, 'synced'), 'red');
  assert.equal(getNetworkWifiTone(false, null, 'offline'), 'red');
});

test('findDeskAtPosition and getDeskOccupancyMap identify seated participants', () => {
  const desk = findDeskAtPosition({ x: 1, y: 2 }, sampleDesks);
  assert.equal(desk?.id, 'desk-1');
  assert.equal(findDeskAtPosition({ x: 0, y: 0 }, sampleDesks), null);

  const participants: RoomParticipant[] = [
    {
      userId: 'u1',
      displayName: 'Alex',
      roleTitle: 'Engineer',
      avatar: DEFAULT_AVATAR,
      x: 1,
      y: 2,
      seatId: 'desk-1',
      status: 'ONLINE',
      lastActiveAt: 1000,
    },
  ];

  const occupancy = getDeskOccupancyMap(sampleDesks, participants);
  assert.equal(occupancy['desk-1']?.userId, 'u1');
  assert.equal(occupancy['desk-2'], null);
});

test('clampZoom and computeFitZoom stay within supported bounds', () => {
  assert.equal(clampZoom(0.2), ZOOM_BOUNDS.min);
  assert.equal(clampZoom(3.5), ZOOM_BOUNDS.max);
  assert.equal(clampZoom(1.15), 1.15);

  const mobileFit = computeFitZoom(12, 8, 360, 420);
  assert.ok(mobileFit >= ZOOM_BOUNDS.min && mobileFit <= 1.15);
  const desktopFit = computeFitZoom(12, 8, 960, 680);
  assert.ok(desktopFit >= 0.9 && desktopFit <= 1.15);
});

test('findNearestOpenDesk skips podiums and occupied desks', () => {
  const peers: RoomParticipant[] = [
    {
      userId: 'other-1',
      displayName: 'Peer',
      roleTitle: 'Student',
      avatar: DEFAULT_AVATAR,
      x: 1,
      y: 2,
      seatId: 'desk-1',
      status: 'ONLINE',
      lastActiveAt: 1000,
    },
  ];
  const nearest = findNearestOpenDesk({ x: 3, y: 1 }, sampleDesks, peers, 'self-1');
  assert.equal(nearest?.id, 'desk-2');
});

test('getNearbyParticipants returns peers within Manhattan distance radius', () => {
  const peers: RoomParticipant[] = [
    {
      userId: 'self',
      displayName: 'Self',
      roleTitle: 'Dev',
      avatar: DEFAULT_AVATAR,
      x: 2,
      y: 2,
      seatId: null,
      status: 'ONLINE',
      lastActiveAt: 1,
    },
    {
      userId: 'near',
      displayName: 'Near',
      roleTitle: 'Dev',
      avatar: DEFAULT_AVATAR,
      x: 3,
      y: 3,
      seatId: null,
      status: 'ONLINE',
      lastActiveAt: 1,
    },
    {
      userId: 'far',
      displayName: 'Far',
      roleTitle: 'Dev',
      avatar: DEFAULT_AVATAR,
      x: 5,
      y: 4,
      seatId: null,
      status: 'ONLINE',
      lastActiveAt: 1,
    },
  ];

  const nearby = getNearbyParticipants({ x: 2, y: 2 }, 'self', peers, 2);
  assert.deepEqual(
    nearby.map((p) => p.userId),
    ['near']
  );
});
