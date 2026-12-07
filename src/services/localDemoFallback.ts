/**
 * @fileoverview Client-side workspace fallback for offline mode and static
 * deployments (such as Vercel static hosting without a Node backend).
 * Keeps registered accounts persistent across refreshes while isolating guest
 * workspaces so they wipe cleanly upon logout.
 */

import { DEFAULT_AVATAR } from '../core/avatarConfig.ts';
import {
  createTemplateDesks,
  DEFAULT_ROOM_DIMENSIONS,
  formatScheduleLabel,
} from '../core/roomEngine.ts';
import type {
  InboxMessage,
  PrivacySettings,
  RoomChatMessage,
  UserProfile,
  VirtualRoom,
  WorkspaceSnapshot,
} from '../core/types.ts';

export const LOCAL_DEMO_TOKEN = 'local-offline-demo';
export const PUBLIC_DEMO_ROOM_ID = 'vrealm-demo-room';
export const PUBLIC_DEMO_ROOM_CODE = 'VRM-DEMO';

const LOCAL_ACCOUNTS_KEY = 'vrealm_static_accounts_v1';
const LOCAL_ACTIVE_USER_KEY = 'vrealm_static_active_user_v1';

interface StaticAccountRecord {
  passwordHash: string;
  snapshot: WorkspaceSnapshot;
}

export function isLocalDemoToken(token: string | null | undefined): boolean {
  return Boolean(token && token.startsWith('local-'));
}

export function createPublicDemoRoom(): VirtualRoom {
  const { cols, rows } = DEFAULT_ROOM_DIMENSIONS;
  return {
    id: PUBLIC_DEMO_ROOM_ID,
    code: PUBLIC_DEMO_ROOM_CODE,
    name: 'VRealm Public Lounge',
    category: 'Work Related',
    template: 'round-office',
    description: 'Open community round-table room available to every account for live voice and chat.',
    hostName: 'VRealm Host',
    scheduleLabel: 'Open 24/7',
    gridCols: cols,
    gridRows: rows,
    desks: createTemplateDesks('round-office', 'vrmdemo', cols, rows),
    themeAccent: '#4DB8FF',
    isBookmarked: true,
    isPublicDemo: true,
  };
}

export function createGuestSampleRooms(): VirtualRoom[] {
  const { cols, rows } = DEFAULT_ROOM_DIMENSIONS;
  return [
    createPublicDemoRoom(),
    {
      id: 'study-101',
      code: 'STD-101A',
      name: 'Study Room 101',
      category: 'University Rooms',
      template: 'classroom',
      description: 'Structured virtual study classroom for group notes and guided practice.',
      hostName: 'Study Host',
      scheduledDate: '2026-12-08',
      scheduledTime: '10:00',
      scheduleLabel: formatScheduleLabel('2026-12-08', '10:00'),
      gridCols: cols,
      gridRows: rows,
      desks: createTemplateDesks('classroom', 'study101', cols, rows),
      themeAccent: '#4DB8FF',
      isBookmarked: true,
    },
    {
      id: 'blank-pod',
      code: 'CLB-101E',
      name: 'Open Blank Studio',
      category: 'Friend Group',
      template: 'empty',
      description: 'Empty editable floorplan. Tap Edit Layout to place desks or round seats.',
      hostName: 'Host',
      scheduledDate: '2026-12-09',
      scheduledTime: '18:00',
      scheduleLabel: formatScheduleLabel('2026-12-09', '18:00'),
      gridCols: cols,
      gridRows: rows,
      desks: createTemplateDesks('empty', 'blankpod', cols, rows),
      themeAccent: '#10B981',
      isBookmarked: true,
    },
  ];
}

export function createDemoStarterInbox(userId: string): InboxMessage[] {
  const now = Date.now();
  return [
    {
      id: `inbox_${userId}_1`,
      from: 'Study Coordinator',
      fromHandle: '@study.lead',
      subject: 'Study Room 101 Open',
      preview: 'Morning session starts at 10:00 AM. Grab Desk A1 or join Voice Lounge.',
      body: 'Morning review session opens at 10:00 AM in Study Room 101. Hop onto Desk A1 and test Open Mic, Push-to-Talk, or Spatial Voice anytime.',
      roomId: 'study-101',
      receivedAt: now - 1000 * 60 * 18,
      read: false,
    },
    {
      id: `inbox_${userId}_2`,
      from: 'VRealm Host',
      fromHandle: '@vrealm.host',
      subject: 'Temporary Guest Session Active',
      preview: 'Changes in Guest Space stay isolated and reset when you log out.',
      body: 'This temporary guest workspace lets you explore rooms, avatar styling, and voice chat. Logging out clears all guest session data automatically.',
      roomId: PUBLIC_DEMO_ROOM_ID,
      receivedAt: now - 1000 * 60 * 65,
      read: true,
    },
  ];
}

function createBasePrivacy(): PrivacySettings {
  return {
    twoFactorEnabled: false,
    visibility: 'PUBLIC',
    status: 'ONLINE',
    pushNotificationsEnabled: true,
    blockedUsers: [],
    mutedUsers: [],
  };
}

/** Creates an isolated guest workspace that is deleted on logout. */
export function createLocalDemoWorkspace(): WorkspaceSnapshot {
  const now = Date.now();
  const userId = `guest_local_${now.toString(36)}`;
  const user: UserProfile = {
    id: userId,
    username: 'guest',
    displayName: 'Guest Explorer',
    fullName: 'Guest Workspace Session',
    email: 'guest@local.vrealm',
    phoneNumber: '',
    roleTitle: 'Guest Workspace',
    avatar: { ...DEFAULT_AVATAR },
    privacy: createBasePrivacy(),
    stats: {
      roomsVisited: 1,
      messagesSent: 0,
      emotesTriggered: 0,
    },
    isGuest: true,
    updatedAt: now,
  };

  const roomChats: Record<string, RoomChatMessage[]> = {
    [PUBLIC_DEMO_ROOM_ID]: [
      {
        id: 'chat_public_seed_1',
        roomId: PUBLIC_DEMO_ROOM_ID,
        senderId: 'system_host',
        senderName: 'VRealm Host',
        text: 'Public Lounge is open. Take a seat around the hub, test Voice Lounge, or share a room code.',
        createdAt: now - 1000 * 60 * 15,
      },
    ],
  };

  return {
    user,
    rooms: createGuestSampleRooms(),
    inbox: createDemoStarterInbox(userId),
    roomChats,
    serverTime: now,
  };
}

/** Creates a fresh, clean registered account workspace with only the shared VRM-DEMO room. */
export function createFreshAccountSnapshot(params: {
  userId: string;
  username: string;
  displayName: string;
  email: string;
}): WorkspaceSnapshot {
  const now = Date.now();
  const user: UserProfile = {
    id: params.userId,
    username: params.username,
    displayName: params.displayName,
    fullName: params.displayName,
    email: params.email,
    phoneNumber: '',
    roleTitle: 'Workspace Member',
    avatar: { ...DEFAULT_AVATAR },
    privacy: createBasePrivacy(),
    stats: {
      roomsVisited: 0,
      messagesSent: 0,
      emotesTriggered: 0,
    },
    isGuest: false,
    updatedAt: now,
  };

  return {
    user,
    rooms: [createPublicDemoRoom()],
    inbox: [],
    roomChats: {
      [PUBLIC_DEMO_ROOM_ID]: [
        {
          id: 'chat_public_seed_1',
          roomId: PUBLIC_DEMO_ROOM_ID,
          senderId: 'system_host',
          senderName: 'VRealm Host',
          text: 'Public Lounge is open. Take a seat around the hub, test Voice Lounge, or share a room code.',
          createdAt: now - 1000 * 60 * 15,
        },
      ],
    },
    serverTime: now,
  };
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${salt}:${password}`;
}

function readLocalAccounts(): Record<string, StaticAccountRecord> {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StaticAccountRecord>) : {};
  } catch {
    return {};
  }
}

function writeLocalAccounts(map: Record<string, StaticAccountRecord>): void {
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export async function registerStaticAccount(payload: {
  username: string;
  password: string;
  displayName?: string;
  email?: string;
}): Promise<{ snapshot?: WorkspaceSnapshot; token?: string; error?: string }> {
  const username = payload.username.trim().replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32);
  if (username.length < 3) {
    return { error: 'Username must be at least 3 valid characters.' };
  }
  if (!payload.password || payload.password.length < 6) {
    return { error: 'Password must be at least 6 characters long.' };
  }

  const accounts = readLocalAccounts();
  const key = username.toLowerCase();
  if (accounts[key]) {
    return { error: 'An account with that username already exists.' };
  }

  const userId = `user_static_${Date.now().toString(36)}`;
  const email = (payload.email || `${username}@vrealm.app`).trim().toLowerCase();
  const snapshot = createFreshAccountSnapshot({
    userId,
    username,
    displayName: (payload.displayName || username).trim().slice(0, 40),
    email,
  });

  const salt = `${key}_${Date.now().toString(36)}`;
  const digest = await hashLocalPassword(payload.password, salt);
  accounts[key] = {
    passwordHash: `${salt}:${digest}`,
    snapshot,
  };
  writeLocalAccounts(accounts);
  window.localStorage.setItem(LOCAL_ACTIVE_USER_KEY, key);

  return { snapshot, token: `local-user-${key}` };
}

export async function authenticateStaticAccount(
  usernameOrEmail: string,
  password: string
): Promise<{ snapshot?: WorkspaceSnapshot; token?: string; error?: string }> {
  const normalized = usernameOrEmail.trim().toLowerCase();
  const accounts = readLocalAccounts();
  const entry = Object.entries(accounts).find(
    ([key, rec]) =>
      key === normalized || rec.snapshot.user.email.toLowerCase() === normalized
  );
  if (!entry) {
    return { error: 'Invalid username or password.' };
  }
  const [key, rec] = entry;
  const [salt, expectedDigest] = rec.passwordHash.split(':');
  const candidateDigest = await hashLocalPassword(password, salt || '');
  if (!expectedDigest || candidateDigest !== expectedDigest) {
    return { error: 'Invalid username or password.' };
  }
  window.localStorage.setItem(LOCAL_ACTIVE_USER_KEY, key);
  return { snapshot: rec.snapshot, token: `local-user-${key}` };
}

export function loadStaticActiveSession(): { token: string; snapshot: WorkspaceSnapshot } | null {
  try {
    const activeKey = window.localStorage.getItem(LOCAL_ACTIVE_USER_KEY);
    if (!activeKey) return null;
    const accounts = readLocalAccounts();
    const rec = accounts[activeKey];
    if (!rec) return null;
    return { token: `local-user-${activeKey}`, snapshot: rec.snapshot };
  } catch {
    return null;
  }
}

export function persistStaticAccountSnapshot(snapshot: WorkspaceSnapshot): void {
  if (snapshot.user.isGuest) return;
  const key = snapshot.user.username.toLowerCase();
  const accounts = readLocalAccounts();
  if (!accounts[key]) return;
  accounts[key] = {
    ...accounts[key],
    snapshot,
  };
  writeLocalAccounts(accounts);
}

export function clearStaticActiveSession(): void {
  try {
    window.localStorage.removeItem(LOCAL_ACTIVE_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function findStaticRoomByCode(code: string): VirtualRoom | null {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!clean) return null;
  if (clean === PUBLIC_DEMO_ROOM_CODE) {
    return createPublicDemoRoom();
  }
  const accounts = readLocalAccounts();
  for (const rec of Object.values(accounts)) {
    const match = rec.snapshot.rooms.find((r) => r.code.toUpperCase() === clean);
    if (match) return match;
  }
  return null;
}
