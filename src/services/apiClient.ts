/**
 * @fileoverview Typed REST API client for VRealm.
 * Attaches Bearer headers and includes credentials so HttpOnly SQLite-backed
 * session cookies restore automatically across page reloads.
 */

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
} from '../core/types.ts';

export interface AuthResponse {
  token: string;
  snapshot: WorkspaceSnapshot;
}

export interface SessionResponse {
  authenticated: boolean;
  token?: string;
  snapshot?: WorkspaceSnapshot;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers, credentials: 'include' });
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson
    ? ((await res.json().catch(() => ({}))) as { error?: string } & T)
    : ({} as { error?: string } & T);
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      backendUnavailable?: boolean;
    };
    if (res.status === 404 || res.status === 405 || res.status >= 502 || !isJson) {
      err.backendUnavailable = true;
    }
    throw err;
  }
  if (!isJson) {
    const err = new Error('Static host mode active.') as Error & {
      backendUnavailable?: boolean;
    };
    err.backendUnavailable = true;
    throw err;
  }
  return data;
}

export const apiClient = {
  async measurePing(): Promise<number | null> {
    const start = performance.now();
    try {
      const res = await fetch('/api/health', { cache: 'no-store', credentials: 'include' });
      if (!res.ok) return null;
      return Math.max(1, Math.round(performance.now() - start));
    } catch {
      return null;
    }
  },

  getSession(): Promise<SessionResponse> {
    return requestJson<SessionResponse>('/api/auth/session', { method: 'GET' });
  },

  authDemo(): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/demo', { method: 'POST' });
  },

  login(username: string, password: string): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  signup(payload: {
    username: string;
    password: string;
    displayName?: string;
    fullName?: string;
    email?: string;
  }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(token?: string | null): Promise<{ ok: boolean; purgedGuest: boolean }> {
    return requestJson<{ ok: boolean; purgedGuest: boolean }>(
      '/api/auth/logout',
      { method: 'POST' },
      token
    );
  },

  getWorkspace(token: string): Promise<WorkspaceSnapshot> {
    return requestJson<WorkspaceSnapshot>('/api/workspace', { method: 'GET' }, token);
  },

  updateProfile(
    token: string,
    patch: Partial<Pick<UserProfile, 'displayName' | 'fullName' | 'email' | 'phoneNumber' | 'roleTitle'>>
  ): Promise<{ user: UserProfile }> {
    return requestJson<{ user: UserProfile }>(
      '/api/profile',
      { method: 'PATCH', body: JSON.stringify(patch) },
      token
    );
  },

  updateAvatar(token: string, avatar: Partial<AvatarAppearance>): Promise<{ user: UserProfile }> {
    return requestJson<{ user: UserProfile }>(
      '/api/avatar',
      { method: 'PATCH', body: JSON.stringify(avatar) },
      token
    );
  },

  updatePrivacy(token: string, patch: Partial<PrivacySettings>): Promise<{ user: UserProfile }> {
    return requestJson<{ user: UserProfile }>(
      '/api/privacy',
      { method: 'PATCH', body: JSON.stringify(patch) },
      token
    );
  },

  createRoom(
    token: string,
    payload: {
      name: string;
      code?: string;
      category: RoomCategory;
      template?: RoomTemplate;
      sizePreset?: RoomSizePreset;
      description?: string;
      scheduledDate?: string;
      scheduledTime?: string;
      scheduleLabel?: string;
    }
  ): Promise<{ room: VirtualRoom }> {
    return requestJson<{ room: VirtualRoom }>(
      '/api/rooms',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  joinRoomByCode(
    token: string,
    code: string
  ): Promise<{ room: VirtualRoom; roomChats: RoomChatMessage[] }> {
    return requestJson<{ room: VirtualRoom; roomChats: RoomChatMessage[] }>(
      '/api/rooms/join',
      { method: 'POST', body: JSON.stringify({ code }) },
      token
    );
  },

  updateRoomLayout(
    token: string,
    roomId: string,
    desks: RoomDesk[]
  ): Promise<{ room: VirtualRoom }> {
    return requestJson<{ room: VirtualRoom }>(
      `/api/rooms/${encodeURIComponent(roomId)}/layout`,
      { method: 'PATCH', body: JSON.stringify({ desks }) },
      token
    );
  },

  sendRoomChat(
    token: string,
    roomId: string,
    text: string,
    clientMutationId?: string
  ): Promise<{ message: RoomChatMessage }> {
    return requestJson<{ message: RoomChatMessage }>(
      `/api/rooms/${encodeURIComponent(roomId)}/messages`,
      { method: 'POST', body: JSON.stringify({ text, clientMutationId }) },
      token
    );
  },

  sendInboxMessage(
    token: string,
    payload: {
      toHandle: string;
      subject: string;
      body: string;
      roomId?: string;
      clientMutationId?: string;
    }
  ): Promise<{ message: InboxMessage }> {
    return requestJson<{ message: InboxMessage }>(
      '/api/inbox',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },

  markInboxRead(token: string, messageId: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      `/api/inbox/${encodeURIComponent(messageId)}/read`,
      { method: 'PATCH' },
      token
    );
  },

  deleteInboxMessage(token: string, messageId: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(
      `/api/inbox/${encodeURIComponent(messageId)}`,
      { method: 'DELETE' },
      token
    );
  },

  syncMutations(
    token: string,
    mutations: OfflineMutation[]
  ): Promise<{ acknowledgedIds: string[]; snapshot: WorkspaceSnapshot }> {
    return requestJson<{ acknowledgedIds: string[]; snapshot: WorkspaceSnapshot }>(
      '/api/sync',
      { method: 'POST', body: JSON.stringify({ mutations }) },
      token
    );
  },
};
