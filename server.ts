/**
 * @fileoverview Express + WebSocket (ws) server entry point for VRealm.
 * Serves the Vite middleware in development (or built static assets in production)
 * on port 3000 alongside REST APIs and real-time virtual room WebSockets.
 */

import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { findDeskAtPosition } from './src/core/roomEngine.ts';
import type { RoomCategory, RoomDesk, RoomParticipant, RoomSizePreset, RoomTemplate, RoomVoiceState } from './src/core/types.ts';
import { vrealmStore } from './server/store.ts';

interface AuthenticatedRequest extends Request {
  userId?: string;
}

interface RoomClientConnection {
  ws: WebSocket;
  userId: string;
  roomId: string;
}

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  /** Server-authoritative live participants indexed by roomId -> connectionId/userId. */
  const roomConnections = new Map<string, Map<string, RoomClientConnection>>();
  const roomParticipants = new Map<string, Map<string, RoomParticipant>>();

  function getRoomSnapshot(roomId: string): RoomParticipant[] {
    const map = roomParticipants.get(roomId);
    return map ? Array.from(map.values()) : [];
  }

  function broadcastToRoom(roomId: string, payload: unknown): void {
    const conns = roomConnections.get(roomId);
    if (!conns) return;
    const serialized = JSON.stringify(payload);
    for (const conn of conns.values()) {
      if (conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.send(serialized);
      }
    }
  }

  function broadcastChatToRoom(roomId: string, message: unknown): void {
    broadcastToRoom(roomId, {
      type: 'ROOM_CHAT',
      roomId,
      message,
    });
  }

  const SESSION_COOKIE = 'vrealm_sid';

  function parseSessionCookie(req: Request): string | undefined {
    const rawCookie = req.headers.cookie;
    if (!rawCookie) return undefined;
    for (const part of rawCookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      if (key === SESSION_COOKIE) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
    return undefined;
  }

  function extractToken(req: Request): string | undefined {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }
    return parseSessionCookie(req);
  }

  function isHttpsRequest(req: Request): boolean {
    return req.secure || req.headers['x-forwarded-proto'] === 'https';
  }

  function setSessionCookie(req: Request, res: Response, token: string, isGuest: boolean): void {
    const maxAgeSec = isGuest ? 60 * 60 * 12 : 60 * 60 * 24 * 7;
    const attrs = [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, 'Path=/', `Max-Age=${maxAgeSec}`, 'HttpOnly'];
    if (isHttpsRequest(req)) {
      attrs.push('SameSite=None', 'Secure', 'Partitioned');
    } else {
      attrs.push('SameSite=Lax');
    }
    res.setHeader('Set-Cookie', attrs.join('; '));
  }

  function clearSessionCookie(req: Request, res: Response): void {
    const attrs = [`${SESSION_COOKIE}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
    if (isHttpsRequest(req)) {
      attrs.push('SameSite=None', 'Secure', 'Partitioned');
    } else {
      attrs.push('SameSite=Lax');
    }
    res.setHeader('Set-Cookie', attrs.join('; '));
  }

  /** Authentication middleware for protected `/api/*` routes. */
  function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const token = extractToken(req);
    const user = vrealmStore.resolveSessionToken(token);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    req.userId = user.id;
    next();
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverTime: Date.now() });
  });

  app.get('/api/auth/session', (req, res) => {
    const token = extractToken(req);
    const user = vrealmStore.resolveSessionToken(token);
    if (!user || !token) {
      res.json({ authenticated: false });
      return;
    }
    const snapshot = vrealmStore.getWorkspaceSnapshot(user.id);
    res.json({ authenticated: true, token, snapshot });
  });

  app.post('/api/auth/demo', (req, res) => {
    const { user, token } = vrealmStore.createGuestWorkspaceSession();
    setSessionCookie(req, res, token, true);
    const snapshot = vrealmStore.getWorkspaceSnapshot(user.id);
    res.json({ token, snapshot });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = (req.body || {}) as {
      username?: string;
      password?: string;
    };
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const user = vrealmStore.authenticateUser(username, password);
    if (!user) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    const token = vrealmStore.createSession(user.id, false);
    setSessionCookie(req, res, token, false);
    const snapshot = vrealmStore.getWorkspaceSnapshot(user.id);
    res.json({ token, snapshot });
  });

  app.post('/api/auth/signup', (req, res) => {
    const { username, password, displayName, fullName, email } = (req.body || {}) as {
      username?: string;
      password?: string;
      displayName?: string;
      fullName?: string;
      email?: string;
    };
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const result = vrealmStore.registerUser({
      username,
      password,
      displayName,
      fullName,
      email,
    });
    if (result.error || !result.user) {
      res.status(400).json({ error: result.error || 'Registration failed.' });
      return;
    }
    const token = vrealmStore.createSession(result.user.id, false);
    setSessionCookie(req, res, token, false);
    const snapshot = vrealmStore.getWorkspaceSnapshot(result.user.id);
    res.status(201).json({ token, snapshot });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractToken(req);
    const result = vrealmStore.logoutSession(token);
    clearSessionCookie(req, res);
    res.json({ ok: true, purgedGuest: result.purgedGuest });
  });

  app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
    const snapshot = vrealmStore.getWorkspaceSnapshot(req.userId!);
    if (!snapshot) {
      res.status(404).json({ error: 'User workspace not found.' });
      return;
    }
    res.json(snapshot);
  });

  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const updated = vrealmStore.updateProfile(req.userId!, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  });

  app.patch('/api/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
    const updated = vrealmStore.updateAvatar(req.userId!, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    // Propagate updated avatar to any active Virtual Rooms the user occupies
    for (const [roomId, pMap] of roomParticipants.entries()) {
      const active = pMap.get(req.userId!);
      if (active) {
        active.avatar = updated.avatar;
        broadcastToRoom(roomId, {
          type: 'ROOM_STATE',
          roomId,
          participants: getRoomSnapshot(roomId),
        });
      }
    }
    res.json({ user: updated });
  });

  app.patch('/api/privacy', requireAuth, (req: AuthenticatedRequest, res) => {
    const updated = vrealmStore.updatePrivacy(req.userId!, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  });

  app.post('/api/rooms', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = vrealmStore.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { name, code, category, template, sizePreset, description, scheduledDate, scheduledTime, scheduleLabel } = (req.body || {}) as {
      name?: string;
      code?: string;
      category?: RoomCategory;
      template?: RoomTemplate;
      sizePreset?: RoomSizePreset;
      description?: string;
      scheduledDate?: string;
      scheduledTime?: string;
      scheduleLabel?: string;
    };
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Room name is required.' });
      return;
    }
    const validCategory: RoomCategory =
      category === 'University Rooms' ||
      category === 'Work Related' ||
      category === 'Friend Group'
        ? category
        : 'Work Related';

    const room = vrealmStore.createRoom({
      userId: req.userId!,
      name,
      code,
      category: validCategory,
      template,
      sizePreset,
      description,
      scheduledDate,
      scheduledTime,
      scheduleLabel,
      hostName: user.displayName,
    });
    res.status(201).json({ room });
  });

  app.post('/api/rooms/join', requireAuth, (req: AuthenticatedRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!code.trim()) {
      res.status(400).json({ error: 'Room code is required.' });
      return;
    }
    const room = vrealmStore.joinRoomByCode(req.userId!, code);
    if (!room) {
      res.status(404).json({ error: 'No active room found with that code.' });
      return;
    }
    const snapshot = vrealmStore.getWorkspaceSnapshot(req.userId!);
    res.json({ room, roomChats: snapshot?.roomChats[room.id] || [] });
  });

  app.patch('/api/rooms/:roomId/layout', requireAuth, (req: AuthenticatedRequest, res) => {
    const desks = Array.isArray(req.body?.desks) ? (req.body.desks as RoomDesk[]) : null;
    if (!desks) {
      res.status(400).json({ error: 'Invalid room layout payload.' });
      return;
    }
    const updated = vrealmStore.updateRoomLayout(String(req.params.roomId), desks);
    if (!updated) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    broadcastToRoom(updated.id, {
      type: 'ROOM_LAYOUT_UPDATED',
      roomId: updated.id,
      desks: updated.desks,
    });
    res.json({ room: updated });
  });

  app.post('/api/rooms/:roomId/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = vrealmStore.getUserById(req.userId!);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { text, clientMutationId } = (req.body || {}) as {
      text?: string;
      clientMutationId?: string;
    };
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    const msg = vrealmStore.appendRoomChat(
      String(req.params.roomId),
      user.id,
      user.displayName,
      text,
      clientMutationId
    );
    if (!msg) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    broadcastChatToRoom(String(req.params.roomId), msg);
    res.status(201).json({ message: msg });
  });

  app.post('/api/inbox', requireAuth, (req: AuthenticatedRequest, res) => {
    const { toHandle, subject, body, roomId, clientMutationId } = (req.body || {}) as {
      toHandle?: string;
      subject?: string;
      body?: string;
      roomId?: string;
      clientMutationId?: string;
    };
    if (typeof body !== 'string' || !body.trim()) {
      res.status(400).json({ error: 'Message body is required.' });
      return;
    }
    const msg = vrealmStore.sendInboxMessage(req.userId!, {
      toHandle: toHandle || '@team',
      subject: subject || 'Workspace Message',
      body,
      roomId,
      clientMutationId,
    });
    res.status(201).json({ message: msg });
  });

  app.patch('/api/inbox/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    vrealmStore.markInboxRead(req.userId!, String(req.params.id));
    res.json({ ok: true });
  });

  app.delete('/api/inbox/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    vrealmStore.deleteInboxMessage(req.userId!, String(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/sync', requireAuth, (req: AuthenticatedRequest, res) => {
    const mutations = Array.isArray(req.body?.mutations) ? req.body.mutations : [];
    const { acknowledgedIds, createdChats } = vrealmStore.applyOfflineSyncBatch(
      req.userId!,
      mutations
    );
    for (const chat of createdChats) {
      broadcastChatToRoom(chat.roomId, chat);
    }
    const snapshot = vrealmStore.getWorkspaceSnapshot(req.userId!);
    res.json({ acknowledgedIds, snapshot });
  });

  // WebSocket real-time handler for virtual room presence, avatar walking, emotes & live chat
  wss.on('connection', (ws) => {
    let activeUserId: string | null = null;
    let activeRoomId: string | null = null;
    const connectionKey = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    function leaveCurrentRoom() {
      if (!activeRoomId || !activeUserId) return;
      const conns = roomConnections.get(activeRoomId);
      conns?.delete(connectionKey);

      const stillConnectedElsewhere =
        conns && Array.from(conns.values()).some((c) => c.userId === activeUserId);

      if (!stillConnectedElsewhere) {
        roomParticipants.get(activeRoomId)?.delete(activeUserId);
      }

      broadcastToRoom(activeRoomId, {
        type: 'ROOM_STATE',
        roomId: activeRoomId,
        participants: getRoomSnapshot(activeRoomId),
      });
      activeRoomId = null;
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          token?: string;
          roomId?: string;
          ts?: number;
          x?: number;
          y?: number;
          symbol?: string;
          label?: string;
          text?: string;
          clientMutationId?: string;
          voice?: RoomVoiceState;
          targetUserId?: string;
          data?: unknown;
        };

        if (msg.type === 'PING') {
          ws.send(JSON.stringify({ type: 'PONG', ts: msg.ts ?? Date.now(), serverTime: Date.now() }));
          return;
        }

        if (msg.type === 'AUTH' && typeof msg.token === 'string') {
          const verifiedUser = vrealmStore.resolveSessionToken(msg.token);
          if (!verifiedUser) {
            ws.send(JSON.stringify({ type: 'ERROR', error: 'Invalid token' }));
            return;
          }
          activeUserId = verifiedUser.id;
          ws.send(JSON.stringify({ type: 'AUTH_OK', userId: verifiedUser.id }));
          return;
        }

        if (!activeUserId) {
          ws.send(JSON.stringify({ type: 'ERROR', error: 'Authenticate first' }));
          return;
        }

        if (msg.type === 'JOIN_ROOM' && typeof msg.roomId === 'string') {
          const snapshot = vrealmStore.getWorkspaceSnapshot(activeUserId);
          const room = snapshot?.rooms.find((r) => r.id === msg.roomId);
          if (!snapshot || !room) return;

          if (activeRoomId && activeRoomId !== room.id) {
            leaveCurrentRoom();
          }

          activeRoomId = room.id;
          if (!roomConnections.has(room.id)) {
            roomConnections.set(room.id, new Map());
          }
          roomConnections.get(room.id)!.set(connectionKey, {
            ws,
            userId: activeUserId,
            roomId: room.id,
          });

          if (!roomParticipants.has(room.id)) {
            roomParticipants.set(room.id, new Map());
          }
          const existingCount = roomParticipants.get(room.id)!.size;
          const openDesk = room.desks.find((d) => d.kind === 'desk') ?? room.desks[1];
          const spawnX = openDesk ? openDesk.x : Math.min(room.gridCols - 1, 1 + existingCount);
          const spawnY = openDesk ? openDesk.y : 2;
          const desk = findDeskAtPosition({ x: spawnX, y: spawnY }, room.desks);

          roomParticipants.get(room.id)!.set(activeUserId, {
            userId: snapshot.user.id,
            displayName: snapshot.user.displayName,
            roleTitle: snapshot.user.roleTitle,
            avatar: snapshot.user.avatar,
            x: spawnX,
            y: spawnY,
            seatId: desk?.id ?? null,
            status: snapshot.user.privacy.status,
            activeEmote: null,
            lastActiveAt: Date.now(),
          });

          vrealmStore.incrementUserStat(activeUserId, 'roomsVisited');

          broadcastToRoom(room.id, {
            type: 'ROOM_STATE',
            roomId: room.id,
            participants: getRoomSnapshot(room.id),
          });
          return;
        }

        if (msg.type === 'LEAVE_ROOM') {
          leaveCurrentRoom();
          return;
        }

        if (msg.type === 'MOVE' && activeRoomId) {
          const snapshot = vrealmStore.getWorkspaceSnapshot(activeUserId);
          const room = snapshot?.rooms.find((r) => r.id === activeRoomId);
          const participant = roomParticipants.get(activeRoomId)?.get(activeUserId);
          if (!room || !participant) return;

          if (typeof msg.x === 'number' && typeof msg.y === 'number') {
            const clampedX = Math.max(0, Math.min(room.gridCols - 1, Math.round(msg.x)));
            const clampedY = Math.max(0, Math.min(room.gridRows - 1, Math.round(msg.y)));
            const desk = findDeskAtPosition({ x: clampedX, y: clampedY }, room.desks);
            if (desk?.kind !== 'podium') {
              participant.x = clampedX;
              participant.y = clampedY;
              participant.seatId = desk?.id ?? null;
              participant.lastActiveAt = Date.now();
              broadcastToRoom(activeRoomId, {
                type: 'ROOM_STATE',
                roomId: activeRoomId,
                participants: getRoomSnapshot(activeRoomId),
              });
            }
          }
          return;
        }

        if (msg.type === 'EMOTE' && activeRoomId) {
          const participant = roomParticipants.get(activeRoomId)?.get(activeUserId);
          if (!participant || typeof msg.symbol !== 'string') return;
          participant.activeEmote = {
            symbol: msg.symbol.slice(0, 8),
            label: typeof msg.label === 'string' ? msg.label.slice(0, 24) : 'Emote',
            expiresAt: Date.now() + 3600,
          };
          vrealmStore.incrementUserStat(activeUserId, 'emotesTriggered');
          broadcastToRoom(activeRoomId, {
            type: 'ROOM_STATE',
            roomId: activeRoomId,
            participants: getRoomSnapshot(activeRoomId),
          });
          return;
        }

        if (msg.type === 'VOICE_STATE' && activeRoomId && msg.voice) {
          const participant = roomParticipants.get(activeRoomId)?.get(activeUserId);
          if (!participant) return;
          participant.voice = {
            joined: Boolean(msg.voice.joined),
            muted: Boolean(msg.voice.muted),
            voiceMode:
              msg.voice.voiceMode === 'ptt' || msg.voice.voiceMode === 'spatial'
                ? msg.voice.voiceMode
                : 'open',
            speaking: Boolean(msg.voice.speaking),
          };
          broadcastToRoom(activeRoomId, {
            type: 'ROOM_STATE',
            roomId: activeRoomId,
            participants: getRoomSnapshot(activeRoomId),
          });
          return;
        }

        if (
          (msg.type === 'VOICE_OFFER' || msg.type === 'VOICE_ANSWER' || msg.type === 'VOICE_ICE') &&
          activeRoomId &&
          typeof msg.targetUserId === 'string'
        ) {
          const conns = roomConnections.get(activeRoomId);
          if (!conns) return;
          const kind =
            msg.type === 'VOICE_OFFER' ? 'offer' : msg.type === 'VOICE_ANSWER' ? 'answer' : 'ice';
          const payload = JSON.stringify({
            type: 'VOICE_SIGNAL',
            fromUserId: activeUserId,
            kind,
            data: msg.data,
          });
          for (const conn of conns.values()) {
            if (conn.userId === msg.targetUserId && conn.ws.readyState === WebSocket.OPEN) {
              conn.ws.send(payload);
            }
          }
          return;
        }

        if (msg.type === 'CHAT' && activeRoomId && typeof msg.text === 'string') {
          const user = vrealmStore.getUserById(activeUserId);
          if (!user) return;
          const chatMsg = vrealmStore.appendRoomChat(
            activeRoomId,
            activeUserId,
            user.displayName,
            msg.text,
            msg.clientMutationId
          );
          if (chatMsg) {
            broadcastChatToRoom(activeRoomId, chatMsg);
          }
        }
      } catch {
        // Ignore malformed client frames safely
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom();
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`VRealm server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to boot VRealm server:', err);
  process.exit(1);
});
