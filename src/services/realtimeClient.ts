/**
 * @fileoverview WebSocket real-time client for Virtual Room presence, live
 * avatar walking, overhead emote reactions, voice signaling, heartbeat ping
 * measurement, and automatic connection resync.
 */

import type {
  RoomChatMessage,
  RoomDesk,
  RoomParticipant,
  RoomVoiceState,
} from '../core/types.ts';

export interface RealtimeListeners {
  onConnectionChange?: (connected: boolean) => void;
  onPingUpdate?: (pingMs: number | null) => void;
  onRoomState?: (roomId: string, participants: RoomParticipant[]) => void;
  onRoomChat?: (roomId: string, message: RoomChatMessage) => void;
  onRoomLayout?: (roomId: string, desks: RoomDesk[]) => void;
  onVoiceSignal?: (
    fromUserId: string,
    kind: 'offer' | 'answer' | 'ice',
    data: unknown
  ) => void;
  onResyncNeeded?: () => void;
}

export class VRealmRealtimeClient {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private currentRoomId: string | null = null;
  private listeners: RealtimeListeners = {};
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private lastPongAt = Date.now();
  private isDisposed = false;
  private isOnline = true;
  private hasConnectedOnce = false;

  setListeners(listeners: RealtimeListeners): void {
    this.listeners = listeners;
  }

  connect(token: string, isOnline: boolean): void {
    this.token = token;
    this.isOnline = isOnline;
    this.isDisposed = false;
    if (!isOnline) {
      this.disconnectSocketOnly();
      return;
    }
    this.openSocket();
  }

  setOnline(online: boolean): void {
    this.isOnline = online;
    if (!online) {
      this.listeners.onPingUpdate?.(null);
      this.disconnectSocketOnly();
      return;
    }
    if (this.token && (!this.ws || this.ws.readyState > WebSocket.OPEN)) {
      this.openSocket();
    } else if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendPing();
    }
  }

  /** Forces an immediate heartbeat check & socket reconnect if stale. */
  ensureConnected(): void {
    if (!this.token || !this.isOnline || this.isDisposed) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.openSocket();
      return;
    }
    this.sendPing();
  }

  private sendPing(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'PING', ts: Date.now() }));
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.lastPongAt = Date.now();
    this.sendPing();
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.isOnline || this.isDisposed) return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.openSocket();
        return;
      }
      if (Date.now() - this.lastPongAt > 20000) {
        // Stale half-open connection detected; recycle socket to resync room state
        this.ws.close();
        return;
      }
      this.sendPing();
    }, 6000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private openSocket(): void {
    if (!this.token || !this.isOnline || this.isDisposed) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (!this.token) return;
      ws.send(JSON.stringify({ type: 'AUTH', token: this.token }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type?: string;
          ts?: number;
          roomId?: string;
          participants?: RoomParticipant[];
          message?: RoomChatMessage;
          desks?: RoomDesk[];
          fromUserId?: string;
          kind?: 'offer' | 'answer' | 'ice';
          data?: unknown;
        };

        if (msg.type === 'PONG') {
          this.lastPongAt = Date.now();
          if (typeof msg.ts === 'number') {
            const rtt = Math.max(1, Date.now() - msg.ts);
            this.listeners.onPingUpdate?.(rtt);
          }
          return;
        }

        if (msg.type === 'AUTH_OK') {
          this.listeners.onConnectionChange?.(true);
          this.startHeartbeat();
          if (this.currentRoomId) {
            this.sendFrame({ type: 'JOIN_ROOM', roomId: this.currentRoomId });
          }
          if (this.hasConnectedOnce) {
            this.listeners.onResyncNeeded?.();
          }
          this.hasConnectedOnce = true;
          return;
        }

        if (msg.type === 'ROOM_STATE' && msg.roomId && Array.isArray(msg.participants)) {
          this.listeners.onRoomState?.(msg.roomId, msg.participants);
          return;
        }

        if (msg.type === 'ROOM_CHAT' && msg.roomId && msg.message) {
          this.listeners.onRoomChat?.(msg.roomId, msg.message);
          return;
        }

        if (msg.type === 'ROOM_LAYOUT_UPDATED' && msg.roomId && Array.isArray(msg.desks)) {
          this.listeners.onRoomLayout?.(msg.roomId, msg.desks);
          return;
        }

        if (
          msg.type === 'VOICE_SIGNAL' &&
          typeof msg.fromUserId === 'string' &&
          msg.kind
        ) {
          this.listeners.onVoiceSignal?.(msg.fromUserId, msg.kind, msg.data);
        }
      } catch {
        // Ignore malformed server payload
      }
    };

    ws.onclose = () => {
      this.stopHeartbeat();
      this.listeners.onConnectionChange?.(false);
      this.listeners.onPingUpdate?.(null);
      this.ws = null;
      if (!this.isDisposed && this.isOnline && this.token) {
        if (this.reconnectTimer !== null) {
          window.clearTimeout(this.reconnectTimer);
        }
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 1800);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  private sendFrame(frame: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isOnline) {
      return false;
    }
    this.ws.send(JSON.stringify(frame));
    return true;
  }

  joinRoom(roomId: string): void {
    this.currentRoomId = roomId;
    this.sendFrame({ type: 'JOIN_ROOM', roomId });
  }

  leaveRoom(): void {
    this.currentRoomId = null;
    this.sendFrame({ type: 'LEAVE_ROOM' });
  }

  sendMove(x: number, y: number): boolean {
    return this.sendFrame({ type: 'MOVE', x, y });
  }

  sendEmote(symbol: string, label: string): boolean {
    return this.sendFrame({ type: 'EMOTE', symbol, label });
  }

  sendChat(text: string, clientMutationId?: string): boolean {
    return this.sendFrame({ type: 'CHAT', text, clientMutationId });
  }

  sendVoiceState(voice: RoomVoiceState): boolean {
    return this.sendFrame({ type: 'VOICE_STATE', voice });
  }

  sendVoiceSignal(
    targetUserId: string,
    kind: 'offer' | 'answer' | 'ice',
    data: unknown
  ): boolean {
    const typeMap = {
      offer: 'VOICE_OFFER',
      answer: 'VOICE_ANSWER',
      ice: 'VOICE_ICE',
    } as const;
    return this.sendFrame({ type: typeMap[kind], targetUserId, data });
  }

  private disconnectSocketOnly(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.listeners.onConnectionChange?.(false);
  }

  dispose(): void {
    this.isDisposed = true;
    this.currentRoomId = null;
    this.token = null;
    this.hasConnectedOnce = false;
    this.disconnectSocketOnly();
  }
}
