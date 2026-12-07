/**
 * @fileoverview Persistent SQLite data store for VRealm (.data/vrealm.db).
 * Manages registered user accounts (scrypt-hashed passwords), persistent
 * sessions across page refreshes, ephemeral guest workspaces (deleted on
 * logout), the shared public VRealm room, room memberships, inbox threads,
 * room chat logs, and idempotent offline sync deduplication.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_AVATAR, sanitizeAvatarAppearance } from '../src/core/avatarConfig.ts';
import {
  createTemplateDesks,
  DEFAULT_ROOM_DIMENSIONS,
  formatScheduleLabel,
  generateRoomCode,
  ROOM_SIZE_PRESETS,
} from '../src/core/roomEngine.ts';
import type {
  AvatarAppearance,
  InboxMessage,
  OfflineMutation,
  PrivacySettings,
  RoomCategory,
  RoomChatMessage,
  RoomDesk,
  RoomSizePreset,
  RoomTemplate,
  UserProfile,
  VirtualRoom,
  WorkspaceSnapshot,
} from '../src/core/types.ts';

export const PUBLIC_DEMO_ROOM_ID = 'vrealm-demo-room';
export const PUBLIC_DEMO_ROOM_CODE = 'VRM-DEMO';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'vrealm.db');

/** Server-side HMAC key for session tokens; falls back to ephemeral random secret. */
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

/** Hashes a user password using scrypt with a unique random 16-byte salt. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/** Verifies a plaintext password against a stored `salt:hash` string. */
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Issues an HMAC-SHA256 signed session token bound to a user ID. */
export function signSessionToken(userId: string): string {
  const nonce = crypto.randomBytes(8).toString('hex');
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      jti: nonce,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

/** Validates an HMAC token signature and expiration. */
export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

interface UserRow {
  id: string;
  username: string;
  display_name: string;
  full_name: string;
  email: string;
  phone_number: string;
  role_title: string;
  password_hash: string;
  avatar_json: string;
  privacy_json: string;
  stats_json: string;
  is_guest: number;
  updated_at: number;
}

interface RoomRow {
  id: string;
  code: string;
  name: string;
  category: string;
  template: string;
  description: string;
  host_name: string;
  scheduled_date: string;
  scheduled_time: string;
  schedule_label: string;
  grid_cols: number;
  grid_rows: number;
  desks_json: string;
  theme_accent: string;
  is_bookmarked: number;
  is_public_demo: number;
  owner_user_id: string | null;
  guest_session_id: string | null;
  created_at: number;
}

interface InboxRow {
  id: string;
  user_id: string;
  client_mutation_id: string | null;
  from_name: string;
  from_handle: string;
  subject: string;
  preview: string;
  body: string;
  room_id: string | null;
  received_at: number;
  read: number;
}

interface RoomChatRow {
  id: string;
  room_id: string;
  client_mutation_id: string | null;
  sender_id: string;
  sender_name: string;
  text: string;
  created_at: number;
}

function rowToUser(row: UserRow): UserProfile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    fullName: row.full_name,
    email: row.email,
    phoneNumber: row.phone_number,
    roleTitle: row.role_title,
    avatar: JSON.parse(row.avatar_json) as AvatarAppearance,
    privacy: JSON.parse(row.privacy_json) as PrivacySettings,
    stats: JSON.parse(row.stats_json) as UserProfile['stats'],
    isGuest: row.is_guest === 1,
    updatedAt: row.updated_at,
  };
}

function rowToRoom(row: RoomRow): VirtualRoom {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: row.category as RoomCategory,
    template: row.template as RoomTemplate,
    description: row.description,
    hostName: row.host_name,
    scheduledDate: row.scheduled_date || undefined,
    scheduledTime: row.scheduled_time || undefined,
    scheduleLabel: row.schedule_label,
    gridCols: row.grid_cols,
    gridRows: row.grid_rows,
    desks: JSON.parse(row.desks_json) as RoomDesk[],
    themeAccent: row.theme_accent,
    isBookmarked: row.is_bookmarked === 1,
    isPublicDemo: row.is_public_demo === 1,
  };
}

function rowToInbox(row: InboxRow): InboxMessage {
  return {
    id: row.id,
    clientMutationId: row.client_mutation_id || undefined,
    from: row.from_name,
    fromHandle: row.from_handle,
    subject: row.subject,
    preview: row.preview,
    body: row.body,
    roomId: row.room_id || undefined,
    receivedAt: row.received_at,
    read: row.read === 1,
  };
}

function rowToChat(row: RoomChatRow): RoomChatMessage {
  return {
    id: row.id,
    clientMutationId: row.client_mutation_id || undefined,
    roomId: row.room_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    text: row.text,
    createdAt: row.created_at,
  };
}

class VRealmSqliteStore {
  private db: DatabaseSync;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    this.db = new DatabaseSync(DB_FILE);
    this.initSchema();
    this.ensurePublicDemoRoom();
    this.cleanupExpiredSessions();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone_number TEXT NOT NULL DEFAULT '',
        role_title TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        avatar_json TEXT NOT NULL,
        privacy_json TEXT NOT NULL,
        stats_json TEXT NOT NULL,
        is_guest INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        is_guest INTEGER NOT NULL DEFAULT 0,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        template TEXT NOT NULL,
        description TEXT NOT NULL,
        host_name TEXT NOT NULL,
        scheduled_date TEXT NOT NULL DEFAULT '',
        scheduled_time TEXT NOT NULL DEFAULT '',
        schedule_label TEXT NOT NULL,
        grid_cols INTEGER NOT NULL,
        grid_rows INTEGER NOT NULL,
        desks_json TEXT NOT NULL,
        theme_accent TEXT NOT NULL,
        is_bookmarked INTEGER NOT NULL DEFAULT 0,
        is_public_demo INTEGER NOT NULL DEFAULT 0,
        owner_user_id TEXT,
        guest_session_id TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS room_memberships (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        joined_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, room_id)
      );

      CREATE TABLE IF NOT EXISTS inbox_messages (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        client_mutation_id TEXT,
        from_name TEXT NOT NULL,
        from_handle TEXT NOT NULL,
        subject TEXT NOT NULL,
        preview TEXT NOT NULL,
        body TEXT NOT NULL,
        room_id TEXT,
        received_at INTEGER NOT NULL,
        read INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS room_chats (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        client_mutation_id TEXT,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS processed_mutations (
        client_mutation_id TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL
      );
    `);
  }

  private ensurePublicDemoRoom(): void {
    const { cols, rows } = DEFAULT_ROOM_DIMENSIONS;
    const existing = this.db
      .prepare('SELECT id, grid_cols, desks_json FROM rooms WHERE id = ?')
      .get(PUBLIC_DEMO_ROOM_ID) as { id: string; grid_cols: number; desks_json: string } | undefined;

    if (!existing) {
      const now = Date.now();
      const desks = createTemplateDesks('round-office', 'vrmdemo', cols, rows);
      this.db
        .prepare(
          `INSERT INTO rooms (
            id, code, name, category, template, description, host_name,
            scheduled_date, scheduled_time, schedule_label,
            grid_cols, grid_rows, desks_json, theme_accent,
            is_bookmarked, is_public_demo, owner_user_id, guest_session_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`
        )
        .run(
          PUBLIC_DEMO_ROOM_ID,
          PUBLIC_DEMO_ROOM_CODE,
          'VRealm Public Lounge',
          'Work Related',
          'round-office',
          'Open community round-table room available to every account for live voice and chat.',
          'VRealm Host',
          '',
          '',
          'Open 24/7',
          cols,
          rows,
          JSON.stringify(desks),
          '#4DB8FF',
          1,
          1,
          now
        );

      this.db
        .prepare(
          `INSERT INTO room_chats (id, room_id, client_mutation_id, sender_id, sender_name, text, created_at)
           VALUES (?, ?, NULL, ?, ?, ?, ?)`
        )
        .run(
          'chat_public_seed_1',
          PUBLIC_DEMO_ROOM_ID,
          'system_host',
          'VRealm Host',
          'Public Lounge is open. Take a seat around the hub, test Voice Lounge, or share a room code.',
          now - 1000 * 60 * 12
        );
    } else if (
      existing.grid_cols < cols ||
      existing.desks_json.includes('Quiet Desk 1') ||
      existing.desks_json.includes('"label":"Coffee"')
    ) {
      const upgradedDesks = createTemplateDesks('round-office', 'vrmdemo', cols, rows);
      this.db
        .prepare('UPDATE rooms SET grid_cols = ?, grid_rows = ?, desks_json = ? WHERE id = ?')
        .run(cols, rows, JSON.stringify(upgradedDesks), PUBLIC_DEMO_ROOM_ID);
    }
  }

  private cleanupExpiredSessions(): void {
    const now = Date.now();
    // Clean expired guest accounts and their temporary rooms before pruning sessions
    const expiredGuests = this.db
      .prepare('SELECT DISTINCT user_id FROM sessions WHERE is_guest = 1 AND expires_at < ?')
      .all(now) as Array<{ user_id: string }>;

    for (const g of expiredGuests) {
      this.purgeGuestWorkspaceData(g.user_id);
    }

    this.db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  }

  private purgeGuestWorkspaceData(guestUserId: string): void {
    this.db.prepare('DELETE FROM room_chats WHERE sender_id = ?').run(guestUserId);
    this.db.prepare('DELETE FROM rooms WHERE guest_session_id = ?').run(guestUserId);
    this.db.prepare('DELETE FROM users WHERE id = ? AND is_guest = 1').run(guestUserId);
  }

  createSession(userId: string, isGuest: boolean): string {
    const token = signSessionToken(userId);
    const now = Date.now();
    const expiresAt = now + (isGuest ? 1000 * 60 * 60 * 12 : 1000 * 60 * 60 * 24 * 7);
    this.db
      .prepare(
        'INSERT INTO sessions (token_hash, user_id, is_guest, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(hashToken(token), userId, isGuest ? 1 : 0, expiresAt, now);
    return token;
  }

  resolveSessionToken(token: string | undefined | null): UserProfile | null {
    const tokenUserId = verifySessionToken(token);
    if (!tokenUserId || !token) return null;

    const sessionRow = this.db
      .prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?')
      .get(hashToken(token)) as { user_id: string; expires_at: number } | undefined;

    if (!sessionRow || sessionRow.user_id !== tokenUserId || sessionRow.expires_at < Date.now()) {
      return null;
    }
    return this.getUserById(sessionRow.user_id);
  }

  logoutSession(token: string | undefined | null): { purgedGuest: boolean } {
    if (!token) return { purgedGuest: false };
    const hashed = hashToken(token);
    const sessionRow = this.db
      .prepare('SELECT user_id, is_guest FROM sessions WHERE token_hash = ?')
      .get(hashed) as { user_id: string; is_guest: number } | undefined;

    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashed);

    if (sessionRow && sessionRow.is_guest === 1) {
      this.purgeGuestWorkspaceData(sessionRow.user_id);
      return { purgedGuest: true };
    }
    return { purgedGuest: false };
  }

  getUserById(userId: string): UserProfile | null {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
      | UserRow
      | undefined;
    return row ? rowToUser(row) : null;
  }

  /**
   * Provisions an ephemeral guest user with sample rooms and starter inbox threads.
   * All data tied to this guest user is deleted automatically upon logout.
   */
  createGuestWorkspaceSession(): { user: UserProfile; token: string } {
    const now = Date.now();
    const suffix = crypto.randomBytes(4).toString('hex');
    const guestId = `guest_${suffix}`;
    const guestPrivacy: PrivacySettings = {
      twoFactorEnabled: false,
      visibility: 'PUBLIC',
      status: 'ONLINE',
      pushNotificationsEnabled: true,
      blockedUsers: [],
      mutedUsers: [],
    };
    const guestStats = {
      roomsVisited: 3,
      messagesSent: 0,
      emotesTriggered: 0,
    };

    const guestProfile: UserProfile = {
      id: guestId,
      username: `guest_${suffix.slice(0, 5)}`,
      displayName: 'Guest Explorer',
      fullName: 'Guest Workspace Session',
      email: `guest_${suffix.slice(0, 5)}@local.vrealm`,
      phoneNumber: '',
      roleTitle: 'Guest Workspace',
      avatar: { ...DEFAULT_AVATAR },
      privacy: guestPrivacy,
      stats: guestStats,
      isGuest: true,
      updatedAt: now,
    };

    this.db
      .prepare(
        `INSERT INTO users (
          id, username, display_name, full_name, email, phone_number, role_title,
          password_hash, avatar_json, privacy_json, stats_json, is_guest, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(
        guestProfile.id,
        guestProfile.username,
        guestProfile.displayName,
        guestProfile.fullName,
        guestProfile.email,
        '',
        guestProfile.roleTitle,
        hashPassword(crypto.randomBytes(16).toString('hex')),
        JSON.stringify(guestProfile.avatar),
        JSON.stringify(guestProfile.privacy),
        JSON.stringify(guestProfile.stats),
        now
      );

    // Join public VRealm room plus two temporary sample rooms scoped strictly to this guest session
    this.db
      .prepare('INSERT OR IGNORE INTO room_memberships (user_id, room_id, joined_at) VALUES (?, ?, ?)')
      .run(guestId, PUBLIC_DEMO_ROOM_ID, now);

    const sampleStudyId = `guest_study_${suffix}`;
    const sampleBlankId = `guest_blank_${suffix}`;

    const { cols, rows } = DEFAULT_ROOM_DIMENSIONS;
    const guestRooms: Array<{
      id: string;
      code: string;
      name: string;
      category: RoomCategory;
      template: RoomTemplate;
      description: string;
      hostName: string;
      scheduledDate: string;
      scheduledTime: string;
      scheduleLabel: string;
      desks: RoomDesk[];
      accent: string;
    }> = [
      {
        id: sampleStudyId,
        code: `STD-${suffix.slice(0, 3).toUpperCase()}A`,
        name: 'Study Room 101',
        category: 'University Rooms',
        template: 'classroom',
        description: 'Structured classroom floorplan for group study and live voice notes.',
        hostName: 'Study Host',
        scheduledDate: '2026-12-08',
        scheduledTime: '10:00',
        scheduleLabel: formatScheduleLabel('2026-12-08', '10:00'),
        desks: createTemplateDesks('classroom', `gs_${suffix}`, cols, rows),
        accent: '#4DB8FF',
      },
      {
        id: sampleBlankId,
        code: `CLB-${suffix.slice(0, 3).toUpperCase()}B`,
        name: 'Open Blank Studio',
        category: 'Friend Group',
        template: 'empty',
        description: 'Editable floorplan canvas. Tap Edit Layout to place desks or round seats.',
        hostName: 'Guest Explorer',
        scheduledDate: '2026-12-09',
        scheduledTime: '18:00',
        scheduleLabel: formatScheduleLabel('2026-12-09', '18:00'),
        desks: [],
        accent: '#10B981',
      },
    ];

    for (const r of guestRooms) {
      this.db
        .prepare(
          `INSERT INTO rooms (
            id, code, name, category, template, description, host_name,
            scheduled_date, scheduled_time, schedule_label,
            grid_cols, grid_rows, desks_json, theme_accent,
            is_bookmarked, is_public_demo, owner_user_id, guest_session_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)`
        )
        .run(
          r.id,
          r.code,
          r.name,
          r.category,
          r.template,
          r.description,
          r.hostName,
          r.scheduledDate,
          r.scheduledTime,
          r.scheduleLabel,
          cols,
          rows,
          JSON.stringify(r.desks),
          r.accent,
          guestId,
          guestId,
          now
        );

      this.db
        .prepare('INSERT OR IGNORE INTO room_memberships (user_id, room_id, joined_at) VALUES (?, ?, ?)')
        .run(guestId, r.id, now);
    }

    // Starter sample inbox strictly for guest workspace
    const guestInbox = [
      {
        id: `inb_${suffix}_1`,
        from: 'Study Coordinator',
        fromHandle: '@study.lead',
        subject: 'Study Room 101 Open',
        preview: 'Morning session starts at 10:00 AM. Pick any desk or join Voice Lounge.',
        body: 'Morning review session opens at 10:00 AM in Study Room 101. Take Desk A1 and test Open Mic, Push-to-Talk, or Spatial audio.',
        roomId: sampleStudyId,
        receivedAt: now - 1000 * 60 * 15,
        read: 0,
      },
      {
        id: `inb_${suffix}_2`,
        from: 'VRealm Host',
        fromHandle: '@vrealm.host',
        subject: 'Temporary Guest Session Active',
        preview: 'Changes made in Guest Space stay isolated and reset when you log out.',
        body: 'Your temporary guest workspace includes sample rooms and messages. Logging out clears all guest session data automatically.',
        roomId: PUBLIC_DEMO_ROOM_ID,
        receivedAt: now - 1000 * 60 * 60,
        read: 1,
      },
    ];

    for (const item of guestInbox) {
      this.db
        .prepare(
          `INSERT INTO inbox_messages (
            id, user_id, client_mutation_id, from_name, from_handle,
            subject, preview, body, room_id, received_at, read
          ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          item.id,
          guestId,
          item.from,
          item.fromHandle,
          item.subject,
          item.preview,
          item.body,
          item.roomId,
          item.receivedAt,
          item.read
        );
    }

    const token = this.createSession(guestId, true);
    return { user: guestProfile, token };
  }

  authenticateUser(usernameOrEmail: string, password: string): UserProfile | null {
    const normalized = usernameOrEmail.trim().toLowerCase();
    const row = this.db
      .prepare(
        'SELECT * FROM users WHERE is_guest = 0 AND (lower(username) = ? OR lower(email) = ?)'
      )
      .get(normalized, normalized) as UserRow | undefined;

    if (!row) return null;
    if (!verifyPassword(password, row.password_hash)) return null;
    return rowToUser(row);
  }

  registerUser(params: {
    username: string;
    password: string;
    displayName?: string;
    fullName?: string;
    email?: string;
  }): { user?: UserProfile; error?: string } {
    const username = params.username.trim().replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32);
    if (username.length < 3) {
      return { error: 'Username must be at least 3 valid characters.' };
    }
    if (!params.password || params.password.length < 6) {
      return { error: 'Password must be at least 6 characters long.' };
    }

    const email = (params.email || `${username}@vrealm.app`).trim().toLowerCase();
    const existing = this.db
      .prepare('SELECT id FROM users WHERE lower(username) = ? OR lower(email) = ?')
      .get(username.toLowerCase(), email) as { id: string } | undefined;

    if (existing) {
      return { error: 'An account with that username or email already exists.' };
    }

    const now = Date.now();
    const id = `user_${crypto.randomUUID().slice(0, 12)}`;
    const profile: UserProfile = {
      id,
      username,
      displayName: (params.displayName || username).trim().slice(0, 40),
      fullName: (params.fullName || params.displayName || username).trim().slice(0, 60),
      email,
      phoneNumber: '',
      roleTitle: 'Workspace Member',
      avatar: { ...DEFAULT_AVATAR },
      privacy: {
        twoFactorEnabled: false,
        visibility: 'PUBLIC',
        status: 'ONLINE',
        pushNotificationsEnabled: true,
        blockedUsers: [],
        mutedUsers: [],
      },
      stats: {
        roomsVisited: 0,
        messagesSent: 0,
        emotesTriggered: 0,
      },
      isGuest: false,
      updatedAt: now,
    };

    this.db
      .prepare(
        `INSERT INTO users (
          id, username, display_name, full_name, email, phone_number, role_title,
          password_hash, avatar_json, privacy_json, stats_json, is_guest, updated_at
        ) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, 0, ?)`
      )
      .run(
        profile.id,
        profile.username,
        profile.displayName,
        profile.fullName,
        profile.email,
        profile.roleTitle,
        hashPassword(params.password),
        JSON.stringify(profile.avatar),
        JSON.stringify(profile.privacy),
        JSON.stringify(profile.stats),
        now
      );

    // Fresh accounts start cleanly with only the shared public VRealm room
    this.ensurePublicDemoRoom();
    this.db
      .prepare('INSERT OR IGNORE INTO room_memberships (user_id, room_id, joined_at) VALUES (?, ?, ?)')
      .run(profile.id, PUBLIC_DEMO_ROOM_ID, now);

    return { user: profile };
  }

  getWorkspaceSnapshot(userId: string): WorkspaceSnapshot | null {
    const user = this.getUserById(userId);
    if (!user) return null;

    this.ensurePublicDemoRoom();

    // Return the public VRealm demo room + any rooms the user created or joined
    const roomRows = this.db
      .prepare(
        `SELECT DISTINCT r.*
         FROM rooms r
         LEFT JOIN room_memberships rm ON rm.room_id = r.id AND rm.user_id = ?
         WHERE r.is_public_demo = 1
            OR rm.user_id = ?
            OR r.owner_user_id = ?
         ORDER BY r.is_public_demo ASC, r.created_at DESC`
      )
      .all(userId, userId, userId) as unknown as RoomRow[];

    const rooms = roomRows.map(rowToRoom);
    const inboxRows = this.db
      .prepare('SELECT * FROM inbox_messages WHERE user_id = ? ORDER BY received_at DESC')
      .all(userId) as unknown as InboxRow[];

    const roomChats: Record<string, RoomChatMessage[]> = {};
    const chatStmt = this.db.prepare(
      'SELECT * FROM room_chats WHERE room_id = ? ORDER BY created_at ASC'
    );
    for (const room of rooms) {
      const chats = chatStmt.all(room.id) as unknown as RoomChatRow[];
      roomChats[room.id] = chats.map(rowToChat);
    }

    return {
      user,
      rooms,
      inbox: inboxRows.map(rowToInbox),
      roomChats,
      serverTime: Date.now(),
    };
  }

  updateProfile(
    userId: string,
    patch: Partial<
      Pick<UserProfile, 'displayName' | 'fullName' | 'email' | 'phoneNumber' | 'roleTitle'>
    >
  ): UserProfile | null {
    const user = this.getUserById(userId);
    if (!user) return null;

    const displayName =
      typeof patch.displayName === 'string' && patch.displayName.trim()
        ? patch.displayName.trim().slice(0, 40)
        : user.displayName;
    const fullName =
      typeof patch.fullName === 'string' ? patch.fullName.trim().slice(0, 60) : user.fullName;
    const email =
      typeof patch.email === 'string' && patch.email.includes('@')
        ? patch.email.trim().slice(0, 100)
        : user.email;
    const phoneNumber =
      typeof patch.phoneNumber === 'string'
        ? patch.phoneNumber.trim().slice(0, 32)
        : user.phoneNumber;
    const roleTitle =
      typeof patch.roleTitle === 'string' ? patch.roleTitle.trim().slice(0, 60) : user.roleTitle;

    const now = Date.now();
    this.db
      .prepare(
        `UPDATE users
         SET display_name = ?, full_name = ?, email = ?, phone_number = ?, role_title = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(displayName, fullName, email, phoneNumber, roleTitle, now, userId);

    return this.getUserById(userId);
  }

  updateAvatar(userId: string, avatarPatch: Partial<AvatarAppearance>): UserProfile | null {
    const user = this.getUserById(userId);
    if (!user) return null;

    const nextAvatar = sanitizeAvatarAppearance(avatarPatch, user.avatar);
    const now = Date.now();
    this.db
      .prepare('UPDATE users SET avatar_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(nextAvatar), now, userId);

    return this.getUserById(userId);
  }

  updatePrivacy(userId: string, patch: Partial<PrivacySettings>): UserProfile | null {
    const user = this.getUserById(userId);
    if (!user) return null;

    const current = user.privacy;
    const nextPrivacy: PrivacySettings = {
      twoFactorEnabled:
        typeof patch.twoFactorEnabled === 'boolean'
          ? patch.twoFactorEnabled
          : current.twoFactorEnabled,
      visibility:
        patch.visibility === 'PUBLIC' || patch.visibility === 'PRIVATE'
          ? patch.visibility
          : current.visibility,
      status:
        patch.status === 'AUTO' || patch.status === 'ONLINE' || patch.status === 'AWAY'
          ? patch.status
          : current.status,
      pushNotificationsEnabled:
        typeof patch.pushNotificationsEnabled === 'boolean'
          ? patch.pushNotificationsEnabled
          : current.pushNotificationsEnabled,
      blockedUsers: Array.isArray(patch.blockedUsers)
        ? patch.blockedUsers.filter((s): s is string => typeof s === 'string').slice(0, 50)
        : current.blockedUsers,
      mutedUsers: Array.isArray(patch.mutedUsers)
        ? patch.mutedUsers.filter((s): s is string => typeof s === 'string').slice(0, 50)
        : current.mutedUsers,
    };

    const now = Date.now();
    this.db
      .prepare('UPDATE users SET privacy_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(nextPrivacy), now, userId);

    return this.getUserById(userId);
  }

  incrementUserStat(
    userId: string,
    stat: 'roomsVisited' | 'messagesSent' | 'emotesTriggered'
  ): void {
    const user = this.getUserById(userId);
    if (!user) return;
    user.stats[stat] += 1;
    this.db
      .prepare('UPDATE users SET stats_json = ? WHERE id = ?')
      .run(JSON.stringify(user.stats), userId);
  }

  joinRoomByCode(userId: string, code: string): VirtualRoom | null {
    const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!normalized) return null;
    const row = this.db
      .prepare(
        `SELECT * FROM rooms
         WHERE upper(code) = ?
           AND (guest_session_id IS NULL OR guest_session_id = ?)`
      )
      .get(normalized, userId) as RoomRow | undefined;

    if (!row) return null;
    this.db
      .prepare('INSERT OR IGNORE INTO room_memberships (user_id, room_id, joined_at) VALUES (?, ?, ?)')
      .run(userId, row.id, Date.now());
    return rowToRoom(row);
  }

  createRoom(input: {
    userId: string;
    name: string;
    code?: string;
    category: RoomCategory;
    template?: RoomTemplate;
    sizePreset?: RoomSizePreset;
    description?: string;
    scheduledDate?: string;
    scheduledTime?: string;
    scheduleLabel?: string;
    hostName: string;
  }): VirtualRoom {
    const user = this.getUserById(input.userId);
    const isGuest = Boolean(user?.isGuest);
    const cleanName = input.name.trim().slice(0, 48) || 'Study Space';
    let cleanCode =
      (input.code?.trim()
        ? input.code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12)
        : '') || generateRoomCode(input.category);

    const existingCode = this.db
      .prepare('SELECT id FROM rooms WHERE upper(code) = ?')
      .get(cleanCode) as { id: string } | undefined;
    if (existingCode) {
      cleanCode = generateRoomCode(input.category);
    }

    const id = `${cleanCode.toLowerCase()}_${crypto.randomBytes(3).toString('hex')}`;
    const template: RoomTemplate =
      input.template === 'empty' ||
      input.template === 'classroom' ||
      input.template === 'round-office'
        ? input.template
        : input.category === 'University Rooms'
          ? 'classroom'
          : 'round-office';

    const dims =
      (input.sizePreset && ROOM_SIZE_PRESETS[input.sizePreset]) || ROOM_SIZE_PRESETS.studio;

    const description = (
      input.description ||
      (template === 'empty'
        ? 'Empty custom floorplan ready for desk placement.'
        : 'Shared virtual study and collaboration room.')
    )
      .trim()
      .slice(0, 140);

    const scheduleLabel = formatScheduleLabel(
      input.scheduledDate,
      input.scheduledTime,
      (input.scheduleLabel || 'Open Session').trim().slice(0, 40)
    );
    const desks = createTemplateDesks(template, id, dims.cols, dims.rows);
    const now = Date.now();

    this.db
      .prepare(
        `INSERT INTO rooms (
          id, code, name, category, template, description, host_name,
          scheduled_date, scheduled_time, schedule_label,
          grid_cols, grid_rows, desks_json, theme_accent,
          is_bookmarked, is_public_demo, owner_user_id, guest_session_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '#4DB8FF', 1, 0, ?, ?, ?)`
      )
      .run(
        id,
        cleanCode,
        cleanName,
        input.category,
        template,
        description,
        input.hostName,
        input.scheduledDate || '',
        input.scheduledTime || '',
        scheduleLabel,
        dims.cols,
        dims.rows,
        JSON.stringify(desks),
        input.userId,
        isGuest ? input.userId : null,
        now
      );

    this.db
      .prepare('INSERT OR IGNORE INTO room_memberships (user_id, room_id, joined_at) VALUES (?, ?, ?)')
      .run(input.userId, id, now);

    const created = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(id) as unknown as RoomRow;
    return rowToRoom(created);
  }

  updateRoomLayout(roomId: string, desks: RoomDesk[]): VirtualRoom | null {
    const roomRow = this.db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId) as
      | RoomRow
      | undefined;
    if (!roomRow) return null;

    const validKinds = new Set(['desk', 'podium', 'lounge', 'round-seat']);
    const maxStations = Math.max(42, roomRow.grid_cols * roomRow.grid_rows);
    const sanitizedDesks: RoomDesk[] = [];
    for (const d of desks.slice(0, maxStations)) {
      if (!d || typeof d.x !== 'number' || typeof d.y !== 'number') continue;
      const x = Math.max(0, Math.min(roomRow.grid_cols - 1, Math.round(d.x)));
      const y = Math.max(0, Math.min(roomRow.grid_rows - 1, Math.round(d.y)));
      const kind = validKinds.has(d.kind) ? d.kind : 'desk';
      sanitizedDesks.push({
        id: typeof d.id === 'string' && d.id ? d.id.slice(0, 40) : `seat_${x}_${y}`,
        label: typeof d.label === 'string' && d.label.trim() ? d.label.trim().slice(0, 20) : 'Desk',
        x,
        y,
        orientation:
          d.orientation === 'north' ||
          d.orientation === 'south' ||
          d.orientation === 'east' ||
          d.orientation === 'west'
            ? d.orientation
            : 'north',
        kind,
      });
    }

    this.db
      .prepare('UPDATE rooms SET desks_json = ? WHERE id = ?')
      .run(JSON.stringify(sanitizedDesks), roomId);

    const updated = this.db
      .prepare('SELECT * FROM rooms WHERE id = ?')
      .get(roomId) as unknown as RoomRow;
    return rowToRoom(updated);
  }

  appendRoomChat(
    roomId: string,
    senderId: string,
    senderName: string,
    text: string,
    clientMutationId?: string
  ): RoomChatMessage | null {
    const cleanText = text.trim().slice(0, 500);
    if (!cleanText) return null;
    const roomExists = this.db.prepare('SELECT id FROM rooms WHERE id = ?').get(roomId) as
      | { id: string }
      | undefined;
    if (!roomExists) return null;

    if (clientMutationId) {
      const existing = this.db
        .prepare('SELECT * FROM room_chats WHERE room_id = ? AND client_mutation_id = ?')
        .get(roomId, clientMutationId) as RoomChatRow | undefined;
      if (existing) return rowToChat(existing);
    }

    const msg: RoomChatMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 12)}`,
      clientMutationId,
      roomId,
      senderId,
      senderName,
      text: cleanText,
      createdAt: Date.now(),
    };

    this.db
      .prepare(
        `INSERT INTO room_chats (id, room_id, client_mutation_id, sender_id, sender_name, text, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        msg.id,
        msg.roomId,
        msg.clientMutationId || null,
        msg.senderId,
        msg.senderName,
        msg.text,
        msg.createdAt
      );

    // Keep latest 150 chats per room
    this.db
      .prepare(
        `DELETE FROM room_chats
         WHERE room_id = ?
           AND id NOT IN (
             SELECT id FROM room_chats WHERE room_id = ? ORDER BY created_at DESC LIMIT 150
           )`
      )
      .run(roomId, roomId);

    this.incrementUserStat(senderId, 'messagesSent');
    return msg;
  }

  sendInboxMessage(
    userId: string,
    input: {
      toHandle: string;
      subject: string;
      body: string;
      roomId?: string;
      clientMutationId?: string;
    }
  ): InboxMessage {
    const user = this.getUserById(userId);
    if (input.clientMutationId) {
      const existing = this.db
        .prepare('SELECT * FROM inbox_messages WHERE user_id = ? AND client_mutation_id = ?')
        .get(userId, input.clientMutationId) as InboxRow | undefined;
      if (existing) return rowToInbox(existing);
    }

    const bodyClean = input.body.trim().slice(0, 1000);
    const msg: InboxMessage = {
      id: `inb_${crypto.randomUUID().slice(0, 12)}`,
      clientMutationId: input.clientMutationId,
      from: `To ${input.toHandle.trim() || '@team'} (Sent by ${user?.displayName || 'You'})`,
      fromHandle: input.toHandle.trim() || '@team',
      subject: input.subject.trim().slice(0, 80) || 'Workspace Note',
      preview: bodyClean.slice(0, 90),
      body: bodyClean,
      roomId: input.roomId,
      receivedAt: Date.now(),
      read: true,
    };

    this.db
      .prepare(
        `INSERT INTO inbox_messages (
          id, user_id, client_mutation_id, from_name, from_handle,
          subject, preview, body, room_id, received_at, read
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        msg.id,
        userId,
        msg.clientMutationId || null,
        msg.from,
        msg.fromHandle,
        msg.subject,
        msg.preview,
        msg.body,
        msg.roomId || null,
        msg.receivedAt
      );

    return msg;
  }

  deleteInboxMessage(userId: string, messageId: string): boolean {
    const result = this.db
      .prepare('DELETE FROM inbox_messages WHERE id = ? AND user_id = ?')
      .run(messageId, userId);
    return Number(result.changes) > 0;
  }

  markInboxRead(userId: string, messageId: string): void {
    this.db
      .prepare('UPDATE inbox_messages SET read = 1 WHERE id = ? AND user_id = ?')
      .run(messageId, userId);
  }

  /**
   * Processes a batch of offline mutations idempotently and returns all acknowledged IDs.
   */
  applyOfflineSyncBatch(
    userId: string,
    mutations: OfflineMutation[]
  ): { acknowledgedIds: string[]; createdChats: RoomChatMessage[] } {
    const acknowledgedIds: string[] = [];
    const createdChats: RoomChatMessage[] = [];
    const user = this.getUserById(userId);
    if (!user) return { acknowledgedIds, createdChats };

    const checkMut = this.db.prepare(
      'SELECT client_mutation_id FROM processed_mutations WHERE client_mutation_id = ?'
    );
    const insertMut = this.db.prepare(
      'INSERT OR IGNORE INTO processed_mutations (client_mutation_id, created_at) VALUES (?, ?)'
    );

    for (const mut of mutations) {
      if (!mut || typeof mut.clientMutationId !== 'string') continue;
      if (checkMut.get(mut.clientMutationId)) {
        acknowledgedIds.push(mut.clientMutationId);
        continue;
      }

      const payload = (mut.payload || {}) as Record<string, unknown>;
      switch (mut.type) {
        case 'UPDATE_PROFILE':
          this.updateProfile(userId, payload as Partial<UserProfile>);
          break;
        case 'UPDATE_AVATAR':
          this.updateAvatar(userId, payload as Partial<AvatarAppearance>);
          break;
        case 'UPDATE_PRIVACY':
          this.updatePrivacy(userId, payload as Partial<PrivacySettings>);
          break;
        case 'SEND_ROOM_CHAT': {
          const roomId = typeof payload.roomId === 'string' ? payload.roomId : '';
          const text = typeof payload.text === 'string' ? payload.text : '';
          const msg = this.appendRoomChat(
            roomId,
            userId,
            user.displayName,
            text,
            mut.clientMutationId
          );
          if (msg) createdChats.push(msg);
          break;
        }
        case 'SEND_INBOX_MESSAGE':
          this.sendInboxMessage(userId, {
            toHandle: typeof payload.toHandle === 'string' ? payload.toHandle : '@team',
            subject: typeof payload.subject === 'string' ? payload.subject : 'Offline Note',
            body: typeof payload.body === 'string' ? payload.body : '',
            roomId: typeof payload.roomId === 'string' ? payload.roomId : undefined,
            clientMutationId: mut.clientMutationId,
          });
          break;
        case 'DELETE_INBOX_MESSAGE':
          if (typeof payload.messageId === 'string') {
            this.deleteInboxMessage(userId, payload.messageId);
          }
          break;
        case 'CREATE_ROOM':
          if (typeof payload.name === 'string') {
            this.createRoom({
              userId,
              name: payload.name,
              code: typeof payload.code === 'string' ? payload.code : undefined,
              category:
                payload.category === 'University Rooms' ||
                payload.category === 'Work Related' ||
                payload.category === 'Friend Group'
                  ? payload.category
                  : 'Work Related',
              template:
                payload.template === 'empty' ||
                payload.template === 'classroom' ||
                payload.template === 'round-office'
                  ? payload.template
                  : 'round-office',
              sizePreset:
                payload.sizePreset === 'cozy' ||
                payload.sizePreset === 'studio' ||
                payload.sizePreset === 'hall'
                  ? payload.sizePreset
                  : undefined,
              description:
                typeof payload.description === 'string' ? payload.description : undefined,
              scheduledDate:
                typeof payload.scheduledDate === 'string' ? payload.scheduledDate : undefined,
              scheduledTime:
                typeof payload.scheduledTime === 'string' ? payload.scheduledTime : undefined,
              scheduleLabel:
                typeof payload.scheduleLabel === 'string' ? payload.scheduleLabel : undefined,
              hostName: user.displayName,
            });
          }
          break;
        case 'JOIN_ROOM_BY_CODE':
          if (typeof payload.code === 'string') {
            this.joinRoomByCode(userId, payload.code);
          }
          break;
        case 'UPDATE_ROOM_LAYOUT':
          if (typeof payload.roomId === 'string' && Array.isArray(payload.desks)) {
            this.updateRoomLayout(payload.roomId, payload.desks as RoomDesk[]);
          }
          break;
      }

      insertMut.run(mut.clientMutationId, Date.now());
      acknowledgedIds.push(mut.clientMutationId);
    }

    return { acknowledgedIds, createdChats };
  }
}

export const vrealmStore = new VRealmSqliteStore();
