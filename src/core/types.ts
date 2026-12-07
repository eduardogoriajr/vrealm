/**
 * @fileoverview Core domain types and data contracts shared across the VRealm
 * client, offline storage layer, WebSocket protocol, and Express API server.
 */

/** Available room categories matching the VRealm directory architecture. */
export type RoomCategory = 'University Rooms' | 'Work Related' | 'Friend Group';

/** Floorplan preset templates available when creating a Virtual Room. */
export type RoomTemplate = 'round-office' | 'classroom' | 'empty';

/** Spatial floorplan size presets for Virtual Rooms. */
export type RoomSizePreset = 'cozy' | 'studio' | 'hall';

/** User availability status options configurable in Privacy Settings. */
export type PresenceStatus = 'AUTO' | 'ONLINE' | 'AWAY';

/** Profile visibility levels configurable in Privacy Settings. */
export type ProfileVisibility = 'PUBLIC' | 'PRIVATE';

/** Five curated visual themes covering bright study & deep dark environments. */
export type ThemeId =
  | 'studio-day'
  | 'midnight-slate'
  | 'campus-sage'
  | 'amber-dusk'
  | 'aurora-nord';

/** Voice chat transmission modes configurable inside a Virtual Room. */
export type VoiceMode = 'open' | 'ptt' | 'spatial';

/** Supported navigation destinations inside the VRealm workspace. */
export type NavSection =
  | 'dashboard'
  | 'rooms'
  | 'avatar'
  | 'inbox'
  | 'profile'
  | 'privacy'
  | 'room-canvas';

/** Modular avatar customization properties rendered by the SVG avatar engine. */
export interface AvatarAppearance {
  faceId: string;
  clothesId: string;
  accessoryId: string;
  accentColor: string;
  skinTone: string;
  hairColor: string;
}

/** User privacy & security preferences. */
export interface PrivacySettings {
  twoFactorEnabled: boolean;
  visibility: ProfileVisibility;
  status: PresenceStatus;
  pushNotificationsEnabled: boolean;
  blockedUsers: string[];
  mutedUsers: string[];
}

/** Complete user profile persisted on the server and cached offline. */
export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  roleTitle: string;
  avatar: AvatarAppearance;
  privacy: PrivacySettings;
  stats: {
    roomsVisited: number;
    messagesSent: number;
    emotesTriggered: number;
  };
  isGuest?: boolean;
  updatedAt: number;
}

/** 2D grid coordinates within a Virtual Room floorplan. */
export interface GridPoint {
  x: number;
  y: number;
}

/** Interactive desk/workstation slot inside a Virtual Room. */
export interface RoomDesk {
  id: string;
  label: string;
  x: number;
  y: number;
  orientation: 'north' | 'south' | 'east' | 'west';
  kind: 'desk' | 'podium' | 'lounge' | 'round-seat';
}

/** Virtual Room metadata and floorplan configuration. */
export interface VirtualRoom {
  id: string;
  code: string;
  name: string;
  category: RoomCategory;
  template?: RoomTemplate;
  description: string;
  hostName: string;
  scheduledDate?: string;
  scheduledTime?: string;
  scheduleLabel: string;
  gridCols: number;
  gridRows: number;
  desks: RoomDesk[];
  themeAccent: string;
  isBookmarked?: boolean;
  isPublicDemo?: boolean;
}

/** Per-participant live voice chat state broadcast over WebSockets. */
export interface RoomVoiceState {
  joined: boolean;
  muted: boolean;
  voiceMode: VoiceMode;
  speaking?: boolean;
}

/** Real-time presence state for an active participant inside a Virtual Room. */
export interface RoomParticipant {
  userId: string;
  displayName: string;
  roleTitle: string;
  avatar: AvatarAppearance;
  x: number;
  y: number;
  seatId: string | null;
  status: PresenceStatus;
  voice?: RoomVoiceState;
  activeEmote?: {
    symbol: string;
    label: string;
    expiresAt: number;
  } | null;
  lastActiveAt: number;
}

/** Chat message exchanged inside a Virtual Room chatroom. */
export interface RoomChatMessage {
  id: string;
  clientMutationId?: string;
  roomId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
  pendingSync?: boolean;
}

/** Direct message / invitation item stored in the user's Inbox. */
export interface InboxMessage {
  id: string;
  clientMutationId?: string;
  from: string;
  fromHandle: string;
  subject: string;
  preview: string;
  body: string;
  roomId?: string;
  receivedAt: number;
  read: boolean;
  pendingSync?: boolean;
}

/** Mutation kinds supported by the offline outbox sync queue. */
export type OfflineMutationType =
  | 'UPDATE_PROFILE'
  | 'UPDATE_AVATAR'
  | 'UPDATE_PRIVACY'
  | 'SEND_ROOM_CHAT'
  | 'SEND_INBOX_MESSAGE'
  | 'DELETE_INBOX_MESSAGE'
  | 'CREATE_ROOM'
  | 'JOIN_ROOM_BY_CODE'
  | 'UPDATE_ROOM_LAYOUT';

/** Queued offline operation waiting to be flushed when connectivity returns. */
export interface OfflineMutation {
  clientMutationId: string;
  type: OfflineMutationType;
  payload: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  lastError?: string;
}

/** Aggregate sync state displayed cleanly to the user. */
export type SyncState = 'synced' | 'offline' | 'syncing' | 'error';

/** Full workspace snapshot synchronized between Express backend and IndexedDB cache. */
export interface WorkspaceSnapshot {
  user: UserProfile;
  rooms: VirtualRoom[];
  inbox: InboxMessage[];
  roomChats: Record<string, RoomChatMessage[]>;
  serverTime: number;
}
