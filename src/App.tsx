/**
 * @fileoverview Root VRealm application orchestrator managing authentication,
 * real-time WebSocket synchronization, automatic heartbeat/focus resync,
 * IndexedDB offline caching, push alerts, 5-theme persistence, room layout
 * editing, and WebRTC voice chat signaling.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildProfileSharePayload,
  buildRoomSharePayload,
  shouldTriggerNotification,
  type SocialSharePayload,
} from './core/notifications.ts';
import {
  createTemplateDesks,
  formatScheduleLabel,
  generateRoomCode,
  ROOM_SIZE_PRESETS,
} from './core/roomEngine.ts';
import {
  acknowledgeSyncedMutations,
  createMutationId,
  enqueueOfflineMutation,
  markSyncFailure,
} from './core/syncQueue.ts';
import { getThemeDefinition } from './core/themes.ts';
import type {
  AvatarAppearance,
  GridPoint,
  InboxMessage,
  NavSection,
  OfflineMutation,
  PrivacySettings,
  RoomCategory,
  RoomChatMessage,
  RoomDesk,
  RoomParticipant,
  RoomSizePreset,
  RoomTemplate,
  RoomVoiceState,
  SyncState,
  ThemeId,
  VirtualRoom,
  WorkspaceSnapshot,
} from './core/types.ts';
import { AppShell } from './components/AppShell.tsx';
import { AvatarCustomizer } from './components/AvatarCustomizer.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { InboxView } from './components/InboxView.tsx';
import { LegalModal } from './components/LegalModal.tsx';
import { OnboardingTutorialModal } from './components/OnboardingTutorialModal.tsx';
import { PrivacySettingsView, ProfileDashboardView } from './components/ProfileAndPrivacyView.tsx';
import { ShareModal } from './components/ShareModal.tsx';
import { AuthScreen, SplashScreen } from './components/SplashAndAuth.tsx';
import { VirtualRoomCanvas } from './components/VirtualRoomCanvas.tsx';
import { VirtualRoomsDirectory } from './components/VirtualRoomsDirectory.tsx';
import { useConnectivity, usePWAInstall } from './hooks/useAppEnvironment.ts';
import { apiClient } from './services/apiClient.ts';
import {
  authenticateStaticAccount,
  clearStaticActiveSession,
  createLocalDemoWorkspace,
  createPublicDemoRoom,
  findStaticRoomByCode,
  isLocalDemoToken,
  loadStaticActiveSession,
  LOCAL_DEMO_TOKEN,
  persistStaticAccountSnapshot,
  PUBLIC_DEMO_ROOM_CODE,
  PUBLIC_DEMO_ROOM_ID,
  registerStaticAccount,
} from './services/localDemoFallback.ts';
import {
  dispatchSystemNotification,
  getNotificationPermission,
  requestNotificationPermission,
  type AppAlert,
  type NotificationPermissionState,
} from './services/notificationService.ts';
import {
  clearOfflineStorage,
  loadOfflineOutbox,
  loadOfflineSnapshot,
  saveOfflineOutbox,
  saveOfflineSnapshot,
} from './services/offlineDb.ts';
import { VRealmRealtimeClient } from './services/realtimeClient.ts';

const THEME_PREF_KEY = 'vrealm_theme_id';
const TUTORIAL_SEEN_KEY = 'vrealm_tutorial_seen_v1';

export default function App() {
  const [stage, setStage] = useState<'splash' | 'auth' | 'app'>('splash');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [outbox, setOutbox] = useState<OfflineMutation[]>([]);
  const [syncState, setSyncState] = useState<SyncState>('synced');

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [activeRoomId, setActiveRoomId] = useState<string>(PUBLIC_DEMO_ROOM_ID);
  const [roomParticipants, setRoomParticipants] = useState<Record<string, RoomParticipant[]>>({});
  const [wsConnected, setWsConnected] = useState(false);
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [sharePayload, setSharePayload] = useState<SocialSharePayload | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [legalTab, setLegalTab] = useState<'terms' | 'privacy' | 'disclaimer' | null>(null);
  const [alerts, setAlerts] = useState<AppAlert[]>([]);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>(() => getNotificationPermission());

  const [themeId, setThemeId] = useState<ThemeId>(() => {
    if (typeof window === 'undefined') return 'studio-day';
    const saved = window.localStorage.getItem(THEME_PREF_KEY);
    return getThemeDefinition(saved).id;
  });

  const { isOnline } = useConnectivity();
  const pwa = usePWAInstall();
  const realtimeRef = useRef<VRealmRealtimeClient | null>(null);
  const syncingLockRef = useRef(false);
  const voiceSignalHandlerRef = useRef<
    ((fromUserId: string, kind: 'offer' | 'answer' | 'ice', data: unknown) => void) | null
  >(null);

  // Sync data-theme attribute, Tailwind .dark variant, and PWA theme-color meta
  useEffect(() => {
    const def = getThemeDefinition(themeId);
    const root = document.documentElement;
    root.setAttribute('data-theme', def.id);
    if (def.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_PREF_KEY, def.id);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', def.metaThemeColor);
    }
  }, [themeId]);

  const pushAlert = useCallback(
    async (title: string, body: string, senderHandle = '@system') => {
      const id = createMutationId('alert');
      setAlerts((prev) => [{ id, title, body, createdAt: Date.now() }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setAlerts((prev) => prev.filter((a) => a.id !== id));
      }, 4500);

      if (snapshot?.user.privacy && shouldTriggerNotification(senderHandle, snapshot.user.privacy)) {
        await dispatchSystemNotification(title, body, id);
      }
    },
    [snapshot?.user.privacy]
  );

  // Persist offline IndexedDB cache and static registered account snapshots across reloads
  useEffect(() => {
    if (snapshot) {
      void saveOfflineSnapshot(snapshot);
      if (isLocalDemoToken(authToken) && !snapshot.user.isGuest) {
        persistStaticAccountSnapshot(snapshot);
      }
    }
  }, [snapshot, authToken]);

  useEffect(() => {
    void saveOfflineOutbox(outbox);
  }, [outbox]);

  // Flush outbox automatically whenever online & authenticated against backend
  const flushOutbox = useCallback(async () => {
    if (
      !isOnline ||
      !authToken ||
      isLocalDemoToken(authToken) ||
      outbox.length === 0 ||
      syncingLockRef.current
    ) {
      return;
    }
    syncingLockRef.current = true;
    setSyncState('syncing');
    try {
      const result = await apiClient.syncMutations(authToken, outbox);
      setOutbox((prev) => acknowledgeSyncedMutations(prev, result.acknowledgedIds));
      setSnapshot(result.snapshot);
      setSyncState('synced');
      if (result.acknowledgedIds.length > 0) {
        void pushAlert(
          'Workspace Resynced',
          `${result.acknowledgedIds.length} queued ${
            result.acknowledgedIds.length === 1 ? 'change' : 'changes'
          } restored to server.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      setOutbox((prev) =>
        markSyncFailure(
          prev,
          prev.map((m) => m.clientMutationId),
          msg
        )
      );
      setSyncState('error');
    } finally {
      syncingLockRef.current = false;
    }
  }, [isOnline, authToken, outbox, pushAlert]);

  const resyncWorkspace = useCallback(async () => {
    if (!isOnline) return;
    if (!authToken || isLocalDemoToken(authToken)) {
      setSyncState('synced');
      return;
    }
    realtimeRef.current?.ensureConnected();
    if (outbox.length > 0) {
      await flushOutbox();
      return;
    }
    try {
      const fresh = await apiClient.getWorkspace(authToken);
      setSnapshot(fresh);
      setSyncState('synced');
    } catch {
      // Keep cached workspace smoothly if a transient fetch fails
    }
  }, [isOnline, authToken, outbox.length, flushOutbox]);

  useEffect(() => {
    if (!isOnline) {
      setSyncState('offline');
      setPingMs(null);
    } else if (outbox.length > 0 && authToken && !isLocalDemoToken(authToken)) {
      void flushOutbox();
    } else {
      setSyncState('synced');
    }
  }, [isOnline, authToken, outbox.length, flushOutbox]);

  // Periodic HTTP ping fallback whenever online & live backend is active
  useEffect(() => {
    if (!isOnline || isLocalDemoToken(authToken)) {
      setPingMs(null);
      return;
    }
    let cancelled = false;
    const poll = async () => {
      if (wsConnected) return;
      const ms = await apiClient.measurePing();
      if (!cancelled && ms !== null) {
        setPingMs(ms);
      }
    };
    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOnline, wsConnected, authToken]);

  // Automatic resync on browser online / focus / tab visibility restore
  useEffect(() => {
    const handleRecover = () => {
      if (document.visibilityState === 'hidden') return;
      void resyncWorkspace();
    };
    window.addEventListener('online', handleRecover);
    window.addEventListener('focus', handleRecover);
    document.addEventListener('visibilitychange', handleRecover);
    return () => {
      window.removeEventListener('online', handleRecover);
      window.removeEventListener('focus', handleRecover);
      document.removeEventListener('visibilitychange', handleRecover);
    };
  }, [resyncWorkspace]);

  const resyncRef = useRef(resyncWorkspace);
  useEffect(() => {
    resyncRef.current = resyncWorkspace;
  }, [resyncWorkspace]);

  // Initialize WebSocket client
  useEffect(() => {
    const client = new VRealmRealtimeClient();
    realtimeRef.current = client;
    client.setListeners({
      onConnectionChange: (connected) => setWsConnected(connected),
      onPingUpdate: (ms) => {
        if (ms !== null) setPingMs(ms);
      },
      onRoomState: (roomId, participants) => {
        setRoomParticipants((prev) => ({ ...prev, [roomId]: participants }));
      },
      onRoomLayout: (roomId, desks) => {
        setSnapshot((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, desks } : r)),
          };
        });
      },
      onVoiceSignal: (fromUserId, kind, data) => {
        voiceSignalHandlerRef.current?.(fromUserId, kind, data);
      },
      onResyncNeeded: () => {
        void resyncRef.current();
      },
      onRoomChat: (roomId, message) => {
        setSnapshot((prev) => {
          if (!prev) return prev;
          const existing = prev.roomChats[roomId] || [];
          const duplicate = existing.some(
            (m) =>
              m.id === message.id ||
              (message.clientMutationId && m.clientMutationId === message.clientMutationId)
          );
          const nextList = duplicate
            ? existing.map((m) =>
                message.clientMutationId && m.clientMutationId === message.clientMutationId
                  ? { ...message, pendingSync: false }
                  : m
              )
            : [...existing, message];
          return {
            ...prev,
            roomChats: {
              ...prev.roomChats,
              [roomId]: nextList,
            },
          };
        });
      },
    });
    return () => {
      client.dispose();
    };
  }, []);

  useEffect(() => {
    if (!realtimeRef.current) return;
    if (authToken && !isLocalDemoToken(authToken)) {
      realtimeRef.current.connect(authToken, isOnline);
    }
  }, [authToken, isOnline]);

  useEffect(() => {
    realtimeRef.current?.setOnline(isOnline);
  }, [isOnline]);

  // Restore active SQLite/static session across refreshes, or handle `?autostart=1` & offline cache
  useEffect(() => {
    let cancelled = false;

    const applyTargetRoom = (rooms: VirtualRoom[], targetRoom: string | null) => {
      if (targetRoom && rooms.some((r) => r.id === targetRoom)) {
        setActiveRoomId(targetRoom);
        setActiveSection('room-canvas');
      } else if (rooms[0]) {
        setActiveRoomId(rooms[0].id);
      }
    };

    async function boot() {
      const [cachedSnapshot, cachedOutbox] = await Promise.all([
        loadOfflineSnapshot(),
        loadOfflineOutbox(),
      ]);
      if (cancelled) return;
      if (cachedOutbox.length > 0) {
        setOutbox(cachedOutbox);
      }

      const params = new URLSearchParams(window.location.search);
      const autostart = params.get('autostart') === '1';
      const targetRoom = params.get('room');

      if (autostart) {
        setAuthLoading(true);
        try {
          const auth = await apiClient.authDemo();
          if (cancelled) return;
          setAuthToken(auth.token);
          setSnapshot(auth.snapshot);
          setStage('app');
          applyTargetRoom(auth.snapshot.rooms, targetRoom);
        } catch {
          if (cancelled) return;
          const fallback = createLocalDemoWorkspace();
          setAuthToken(LOCAL_DEMO_TOKEN);
          setSnapshot(fallback);
          setStage('app');
          applyTargetRoom(fallback.rooms, targetRoom);
        } finally {
          if (!cancelled) setAuthLoading(false);
        }
        return;
      }

      if (navigator.onLine) {
        try {
          const session = await apiClient.getSession();
          if (cancelled) return;
          if (session.authenticated && session.token && session.snapshot) {
            setAuthToken(session.token);
            setSnapshot(session.snapshot);
            setStage('app');
            applyTargetRoom(session.snapshot.rooms, targetRoom);
            return;
          }
        } catch {
          // Static deploy or backend unreachable; fall through to static saved session
        }
      }

      const staticSession = loadStaticActiveSession();
      if (staticSession) {
        setAuthToken(staticSession.token);
        setSnapshot(staticSession.snapshot);
        setStage('app');
        applyTargetRoom(staticSession.snapshot.rooms, targetRoom);
        return;
      }

      if (!navigator.onLine && cachedSnapshot) {
        setAuthToken(LOCAL_DEMO_TOKEN);
        setSnapshot(cachedSnapshot);
        setStage('app');
        applyTargetRoom(cachedSnapshot.rooms, targetRoom);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const maybeOpenFirstTimeTutorial = () => {
    try {
      if (!window.localStorage.getItem(TUTORIAL_SEEN_KEY)) {
        setShowTutorial(true);
      }
    } catch {
      // Ignore storage restrictions
    }
  };

  const dismissTutorial = () => {
    setShowTutorial(false);
    try {
      window.localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  };

  const enterAuthenticatedWorkspace = (token: string, nextSnapshot: WorkspaceSnapshot) => {
    setAuthToken(token);
    setSnapshot(nextSnapshot);
    setAuthError(null);
    setStage('app');
    const params = new URLSearchParams(window.location.search);
    const targetRoom = params.get('room');
    if (targetRoom && nextSnapshot.rooms.some((r) => r.id === targetRoom)) {
      setActiveRoomId(targetRoom);
      setActiveSection('room-canvas');
    } else {
      setActiveSection('dashboard');
    }
    maybeOpenFirstTimeTutorial();
  };

  const handleQuickDemo = async () => {
    setAuthLoading(true);
    setAuthError(null);
    clearStaticActiveSession();
    try {
      if (!isOnline) {
        throw new Error('Offline');
      }
      const res = await apiClient.authDemo();
      enterAuthenticatedWorkspace(res.token, res.snapshot);
    } catch {
      enterAuthenticatedWorkspace(LOCAL_DEMO_TOKEN, createLocalDemoWorkspace());
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (username: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.login(username, password);
      enterAuthenticatedWorkspace(res.token, res.snapshot);
    } catch (err) {
      const isStaticOrOffline =
        err instanceof TypeError ||
        !navigator.onLine ||
        Boolean((err as { backendUnavailable?: boolean })?.backendUnavailable);

      if (isStaticOrOffline) {
        const staticRes = await authenticateStaticAccount(username, password);
        if (staticRes.snapshot && staticRes.token) {
          enterAuthenticatedWorkspace(staticRes.token, staticRes.snapshot);
        } else {
          setAuthError(staticRes.error || 'Invalid username or password.');
        }
      } else {
        setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignup = async (payload: {
    username: string;
    password: string;
    displayName: string;
    email: string;
  }) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.signup(payload);
      enterAuthenticatedWorkspace(res.token, res.snapshot);
    } catch (err) {
      const isStaticOrOffline =
        err instanceof TypeError ||
        !navigator.onLine ||
        Boolean((err as { backendUnavailable?: boolean })?.backendUnavailable);

      if (isStaticOrOffline) {
        const staticRes = await registerStaticAccount(payload);
        if (staticRes.snapshot && staticRes.token) {
          enterAuthenticatedWorkspace(staticRes.token, staticRes.snapshot);
        } else {
          setAuthError(staticRes.error || 'Sign up failed.');
        }
      } else {
        setAuthError(err instanceof Error ? err.message : 'Sign up failed.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    const currentToken = authToken;
    realtimeRef.current?.dispose();
    setAuthToken(null);
    setSnapshot(null);
    setOutbox([]);
    setRoomParticipants({});
    setShowTutorial(false);
    clearStaticActiveSession();
    await clearOfflineStorage();
    if (currentToken && !isLocalDemoToken(currentToken)) {
      await apiClient.logout(currentToken).catch(() => {});
    }
    setStage('auth');
  };

  const queueMutation = (mutation: OfflineMutation) => {
    setOutbox((prev) => enqueueOfflineMutation(prev, mutation));
  };

  const handleEnterRoom = (roomId: string) => {
    setActiveRoomId(roomId);
    setActiveSection('room-canvas');
    realtimeRef.current?.joinRoom(roomId);
  };

  const handleLeaveRoom = (roomId?: string, nextSection: NavSection = 'rooms') => {
    const targetRoomId = roomId || activeRoomId;
    const targetRoom = snapshot?.rooms.find((r) => r.id === targetRoomId);
    realtimeRef.current?.leaveRoom();
    if (snapshot && targetRoomId) {
      setRoomParticipants((prev) => ({
        ...prev,
        [targetRoomId]: (prev[targetRoomId] || []).filter(
          (p) => p.userId !== snapshot.user.id
        ),
      }));
    }
    setActiveSection(nextSection);
    if (targetRoom) {
      void pushAlert(
        'Left Virtual Room',
        `Your avatar left ${targetRoom.name}.`
      );
    }
  };

  const handleMoveAvatar = (pos: GridPoint) => {
    realtimeRef.current?.sendMove(pos.x, pos.y);
  };

  const handleTriggerEmote = (symbol: string, label: string) => {
    realtimeRef.current?.sendEmote(symbol, label);
  };

  const handleSendVoiceState = useCallback((voice: RoomVoiceState) => {
    realtimeRef.current?.sendVoiceState(voice);
  }, []);

  const handleSendVoiceSignal = useCallback(
    (targetUserId: string, kind: 'offer' | 'answer' | 'ice', data: unknown) => {
      realtimeRef.current?.sendVoiceSignal(targetUserId, kind, data);
    },
    []
  );

  const registerVoiceSignalHandler = useCallback(
    (
      handler:
        | ((fromUserId: string, kind: 'offer' | 'answer' | 'ice', data: unknown) => void)
        | null
    ) => {
      voiceSignalHandlerRef.current = handler;
    },
    []
  );

  const isLocalOnlyMode = !isOnline || !authToken || isLocalDemoToken(authToken);

  const handleSendRoomChat = async (text: string) => {
    if (!snapshot) return;
    const clientMutationId = createMutationId('chat');
    const queueInsteadOfServer = !isOnline || !authToken;
    const optimistic: RoomChatMessage = {
      id: clientMutationId,
      clientMutationId,
      roomId: activeRoomId,
      senderId: snapshot.user.id,
      senderName: snapshot.user.displayName,
      text,
      createdAt: Date.now(),
      pendingSync: queueInsteadOfServer,
    };

    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            roomChats: {
              ...prev.roomChats,
              [activeRoomId]: [...(prev.roomChats[activeRoomId] || []), optimistic],
            },
          }
        : prev
    );

    if (isLocalDemoToken(authToken)) {
      return;
    }

    if (queueInsteadOfServer) {
      queueMutation({
        clientMutationId,
        type: 'SEND_ROOM_CHAT',
        payload: { roomId: activeRoomId, text },
        createdAt: Date.now(),
        attempts: 0,
      });
      return;
    }

    try {
      const sentViaWs = realtimeRef.current?.sendChat(text, clientMutationId);
      if (!sentViaWs) {
        const res = await apiClient.sendRoomChat(authToken, activeRoomId, text, clientMutationId);
        setSnapshot((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            roomChats: {
              ...prev.roomChats,
              [activeRoomId]: (prev.roomChats[activeRoomId] || []).map((m) =>
                m.clientMutationId === clientMutationId ? res.message : m
              ),
            },
          };
        });
      }
    } catch {
      queueMutation({
        clientMutationId,
        type: 'SEND_ROOM_CHAT',
        payload: { roomId: activeRoomId, text },
        createdAt: Date.now(),
        attempts: 0,
      });
    }
  };

  const handleCreateRoom = async (payload: {
    name: string;
    code: string;
    category: RoomCategory;
    template: RoomTemplate;
    sizePreset: RoomSizePreset;
    description: string;
    scheduledDate: string;
    scheduledTime: string;
    scheduleLabel: string;
  }) => {
    if (!snapshot) return;
    if (isLocalOnlyMode) {
      const tempId = createMutationId('room');
      const resolvedCode = payload.code.trim().toUpperCase() || generateRoomCode(payload.category);
      const dims = ROOM_SIZE_PRESETS[payload.sizePreset] ?? ROOM_SIZE_PRESETS.studio;
      const localRoom: VirtualRoom = {
        id: tempId,
        code: resolvedCode,
        name: payload.name,
        category: payload.category,
        template: payload.template,
        description:
          payload.description ||
          (payload.template === 'empty'
            ? 'Blank studio floorplan ready to customize.'
            : 'Shared virtual study & collaboration room.'),
        hostName: snapshot.user.displayName,
        scheduledDate: payload.scheduledDate,
        scheduledTime: payload.scheduledTime,
        scheduleLabel: formatScheduleLabel(
          payload.scheduledDate,
          payload.scheduledTime,
          payload.scheduleLabel || 'Open Session'
        ),
        gridCols: dims.cols,
        gridRows: dims.rows,
        desks: createTemplateDesks(payload.template, tempId, dims.cols, dims.rows),
        themeAccent: '#4DB8FF',
        isBookmarked: true,
      };
      setSnapshot((prev) => (prev ? { ...prev, rooms: [localRoom, ...prev.rooms] } : prev));
      if (!isLocalDemoToken(authToken)) {
        queueMutation({
          clientMutationId: tempId,
          type: 'CREATE_ROOM',
          payload,
          createdAt: Date.now(),
          attempts: 0,
        });
        void pushAlert('Room Queued Offline', `${payload.name} will sync when connected.`);
      } else {
        void pushAlert('Room Created', `${localRoom.name} (${localRoom.code}) is ready offline.`);
      }
      return;
    }

    const res = await apiClient.createRoom(authToken, payload);
    setSnapshot((prev) => (prev ? { ...prev, rooms: [res.room, ...prev.rooms] } : prev));
    void pushAlert('Room Created', `${res.room.name} (${res.room.code}) is ready.`);
  };

  const handleJoinRoomByCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!snapshot) return { ok: false, message: 'Workspace not loaded.' };
    const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!cleanCode) {
      return { ok: false, message: 'Enter a valid room code.' };
    }

    const alreadyJoined = snapshot.rooms.find((r) => r.code.toUpperCase() === cleanCode);
    if (alreadyJoined) {
      return {
        ok: true,
        message: `${alreadyJoined.name} (${alreadyJoined.code}) is already in your room list.`,
      };
    }

    if (isLocalOnlyMode) {
      const staticMatch =
        cleanCode === PUBLIC_DEMO_ROOM_CODE
          ? createPublicDemoRoom()
          : findStaticRoomByCode(cleanCode);

      if (staticMatch) {
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                rooms: prev.rooms.some((r) => r.id === staticMatch.id)
                  ? prev.rooms
                  : [staticMatch, ...prev.rooms],
              }
            : prev
        );
        return {
          ok: true,
          message: `Joined ${staticMatch.name} (${staticMatch.code}).`,
        };
      }

      if (!isLocalDemoToken(authToken)) {
        queueMutation({
          clientMutationId: createMutationId('join'),
          type: 'JOIN_ROOM_BY_CODE',
          payload: { code: cleanCode },
          createdAt: Date.now(),
          attempts: 0,
        });
        return {
          ok: true,
          message: `Queued code ${cleanCode} to sync once back online.`,
        };
      }

      return {
        ok: false,
        message: `No room found for code ${cleanCode}. Try ${PUBLIC_DEMO_ROOM_CODE} or create your own.`,
      };
    }

    try {
      const res = await apiClient.joinRoomByCode(authToken, cleanCode);
      setSnapshot((prev) => {
        if (!prev) return prev;
        const exists = prev.rooms.some((r) => r.id === res.room.id);
        return {
          ...prev,
          rooms: exists ? prev.rooms : [res.room, ...prev.rooms],
          roomChats: {
            ...prev.roomChats,
            [res.room.id]: res.roomChats,
          },
        };
      });
      void pushAlert('Room Joined', `Joined ${res.room.name} (${res.room.code}).`);
      return { ok: true, message: `Joined ${res.room.name} (${res.room.code}).` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : `No room found for code ${cleanCode}.`,
      };
    }
  };

  const handleSaveRoomLayout = async (roomId: string, desks: RoomDesk[]) => {
    if (!snapshot) return;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            rooms: prev.rooms.map((r) => (r.id === roomId ? { ...r, desks } : r)),
          }
        : prev
    );

    if (isLocalDemoToken(authToken)) {
      void pushAlert('Room Layout Saved', 'Floorplan updated in offline IndexedDB.');
      return;
    }

    if (!isOnline || !authToken) {
      queueMutation({
        clientMutationId: createMutationId('layout'),
        type: 'UPDATE_ROOM_LAYOUT',
        payload: { roomId, desks },
        createdAt: Date.now(),
        attempts: 0,
      });
      return;
    }

    try {
      const res = await apiClient.updateRoomLayout(authToken, roomId, desks);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              rooms: prev.rooms.map((r) => (r.id === roomId ? res.room : r)),
            }
          : prev
      );
      void pushAlert('Room Layout Saved', `${res.room.name} floorplan updated.`);
    } catch {
      queueMutation({
        clientMutationId: createMutationId('layout'),
        type: 'UPDATE_ROOM_LAYOUT',
        payload: { roomId, desks },
        createdAt: Date.now(),
        attempts: 0,
      });
    }
  };

  const handleSaveAvatar = async (nextAvatar: AvatarAppearance) => {
    if (!snapshot) return;
    setSnapshot((prev) =>
      prev ? { ...prev, user: { ...prev.user, avatar: nextAvatar, updatedAt: Date.now() } } : prev
    );

    if (isLocalDemoToken(authToken)) return;

    if (!isOnline || !authToken) {
      queueMutation({
        clientMutationId: createMutationId('avatar'),
        type: 'UPDATE_AVATAR',
        payload: nextAvatar as unknown as Record<string, unknown>,
        createdAt: Date.now(),
        attempts: 0,
      });
      return;
    }

    try {
      const res = await apiClient.updateAvatar(authToken, nextAvatar);
      setSnapshot((prev) => (prev ? { ...prev, user: res.user } : prev));
    } catch {
      queueMutation({
        clientMutationId: createMutationId('avatar'),
        type: 'UPDATE_AVATAR',
        payload: nextAvatar as unknown as Record<string, unknown>,
        createdAt: Date.now(),
        attempts: 0,
      });
    }
  };

  const handleSaveProfile = async (patch: {
    displayName: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    roleTitle: string;
  }) => {
    if (!snapshot) return;
    setSnapshot((prev) =>
      prev ? { ...prev, user: { ...prev.user, ...patch, updatedAt: Date.now() } } : prev
    );

    if (isLocalDemoToken(authToken)) return;

    if (!isOnline || !authToken) {
      queueMutation({
        clientMutationId: createMutationId('prof'),
        type: 'UPDATE_PROFILE',
        payload: patch,
        createdAt: Date.now(),
        attempts: 0,
      });
      return;
    }

    try {
      const res = await apiClient.updateProfile(authToken, patch);
      setSnapshot((prev) => (prev ? { ...prev, user: res.user } : prev));
    } catch {
      queueMutation({
        clientMutationId: createMutationId('prof'),
        type: 'UPDATE_PROFILE',
        payload: patch,
        createdAt: Date.now(),
        attempts: 0,
      });
    }
  };

  const handleUpdatePrivacy = async (patch: Partial<PrivacySettings>) => {
    if (!snapshot) return;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            user: {
              ...prev.user,
              privacy: { ...prev.user.privacy, ...patch },
              updatedAt: Date.now(),
            },
          }
        : prev
    );

    if (isLocalDemoToken(authToken)) return;

    if (!isOnline || !authToken) {
      queueMutation({
        clientMutationId: createMutationId('priv'),
        type: 'UPDATE_PRIVACY',
        payload: patch as Record<string, unknown>,
        createdAt: Date.now(),
        attempts: 0,
      });
      return;
    }

    try {
      const res = await apiClient.updatePrivacy(authToken, patch);
      setSnapshot((prev) => (prev ? { ...prev, user: res.user } : prev));
    } catch {
      queueMutation({
        clientMutationId: createMutationId('priv'),
        type: 'UPDATE_PRIVACY',
        payload: patch as Record<string, unknown>,
        createdAt: Date.now(),
        attempts: 0,
      });
    }
  };

  const handleSendInbox = async (payload: {
    toHandle: string;
    subject: string;
    body: string;
    roomId?: string;
  }) => {
    if (!snapshot) return;
    const clientMutationId = createMutationId('inb');
    const localMsg: InboxMessage = {
      id: clientMutationId,
      clientMutationId,
      from: `To ${payload.toHandle} (Sent by ${snapshot.user.displayName})`,
      fromHandle: payload.toHandle,
      subject: payload.subject,
      preview: payload.body.slice(0, 90),
      body: payload.body,
      roomId: payload.roomId,
      receivedAt: Date.now(),
      read: true,
      pendingSync: !isOnline || !authToken,
    };

    setSnapshot((prev) => (prev ? { ...prev, inbox: [localMsg, ...prev.inbox] } : prev));

    if (isLocalDemoToken(authToken)) return;

    if (!isOnline || !authToken) {
      queueMutation({
        clientMutationId,
        type: 'SEND_INBOX_MESSAGE',
        payload,
        createdAt: Date.now(),
        attempts: 0,
      });
      return;
    }

    try {
      const res = await apiClient.sendInboxMessage(authToken, { ...payload, clientMutationId });
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              inbox: prev.inbox.map((m) =>
                m.clientMutationId === clientMutationId ? res.message : m
              ),
            }
          : prev
      );
    } catch {
      queueMutation({
        clientMutationId,
        type: 'SEND_INBOX_MESSAGE',
        payload,
        createdAt: Date.now(),
        attempts: 0,
      });
    }
  };

  const handleDeleteInbox = async (messageId: string) => {
    setSnapshot((prev) =>
      prev ? { ...prev, inbox: prev.inbox.filter((m) => m.id !== messageId) } : prev
    );

    if (isLocalDemoToken(authToken)) return;

    if (!isOnline || !authToken) {
      queueMutation({
        clientMutationId: createMutationId('del'),
        type: 'DELETE_INBOX_MESSAGE',
        payload: { messageId },
        createdAt: Date.now(),
        attempts: 0,
      });
      return;
    }

    try {
      await apiClient.deleteInboxMessage(authToken, messageId);
    } catch {
      queueMutation({
        clientMutationId: createMutationId('del'),
        type: 'DELETE_INBOX_MESSAGE',
        payload: { messageId },
        createdAt: Date.now(),
        attempts: 0,
      });
    }
  };

  const handleMarkInboxRead = async (messageId: string) => {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            inbox: prev.inbox.map((m) => (m.id === messageId ? { ...m, read: true } : m)),
          }
        : prev
    );
    if (isOnline && authToken && !isLocalDemoToken(authToken)) {
      void apiClient.markInboxRead(authToken, messageId).catch(() => {});
    }
  };

  const handleRequestNotifications = async () => {
    const nextPerm = await requestNotificationPermission();
    setNotificationPermission(nextPerm);
    if (nextPerm === 'granted') {
      void pushAlert('Push Notifications Enabled', 'You will now receive VRealm room alerts.');
    } else {
      void pushAlert('In-App Alerts Active', 'System push permission unavailable; alerts will appear in-app.');
    }
  };

  const handleTestNotification = async () => {
    await pushAlert(
      'Study Session Starting',
      'Your group opened VRealm Public Lounge. Join a seat when ready.',
      '@study.lead'
    );
  };

  const unreadInboxCount = useMemo(
    () => snapshot?.inbox.filter((m) => !m.read).length ?? 0,
    [snapshot?.inbox]
  );

  const activeRoom = useMemo(
    () => snapshot?.rooms.find((r) => r.id === activeRoomId) ?? snapshot?.rooms[0] ?? null,
    [snapshot?.rooms, activeRoomId]
  );

  if (stage === 'splash') {
    return (
      <>
        <SplashScreen
          onGetStarted={() => setStage('auth')}
          onQuickDemo={() => void handleQuickDemo()}
          onOpenLegal={(tab = 'disclaimer') => setLegalTab(tab)}
          isLoading={authLoading}
        />
        <LegalModal
          open={legalTab !== null}
          initialTab={legalTab || 'disclaimer'}
          onClose={() => setLegalTab(null)}
        />
      </>
    );
  }

  if (stage === 'auth' || !snapshot) {
    return (
      <>
        <AuthScreen
          onLogin={handleLogin}
          onSignup={handleSignup}
          onQuickDemo={handleQuickDemo}
          onBackToSplash={() => setStage('splash')}
          onOpenLegal={(tab = 'disclaimer') => setLegalTab(tab)}
          errorMessage={authError}
          isLoading={authLoading}
        />
        <LegalModal
          open={legalTab !== null}
          initialTab={legalTab || 'disclaimer'}
          onClose={() => setLegalTab(null)}
        />
      </>
    );
  }

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://vrealm.app';

  return (
    <>
      <AppShell
        user={snapshot.user}
        activeSection={activeSection}
        onNavigate={(section) => {
          if (activeSection === 'room-canvas' && section !== 'room-canvas') {
            handleLeaveRoom(activeRoom?.id, section);
          } else {
            setActiveSection(section);
          }
        }}
        unreadInboxCount={unreadInboxCount}
        themeId={themeId}
        onSelectTheme={setThemeId}
        isOnline={isOnline}
        wsConnected={wsConnected}
        pingMs={pingMs}
        syncState={syncState}
        pendingSyncCount={outbox.length}
        onManualSync={() => void resyncWorkspace()}
        canPromptInstall={pwa.canPromptInstall}
        onInstallPWA={() => void pwa.triggerInstall()}
        onOpenTutorial={() => setShowTutorial(true)}
        onSignOut={() => void handleSignOut()}
        alerts={alerts}
        onDismissAlert={(id) => setAlerts((prev) => prev.filter((a) => a.id !== id))}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            user={snapshot.user}
            rooms={snapshot.rooms}
            unreadInboxCount={unreadInboxCount}
            onEnterRoom={handleEnterRoom}
            onNavigate={setActiveSection}
            onShareRoom={(room) => setSharePayload(buildRoomSharePayload(room, originUrl))}
            onTriggerTestPush={() => void handleTestNotification()}
            onOpenTutorial={() => setShowTutorial(true)}
          />
        )}

        {activeSection === 'rooms' && (
          <VirtualRoomsDirectory
            rooms={snapshot.rooms}
            onEnterRoom={handleEnterRoom}
            onJoinByCode={handleJoinRoomByCode}
            onCreateRoom={handleCreateRoom}
            onShareRoom={(room) => setSharePayload(buildRoomSharePayload(room, originUrl))}
          />
        )}

        {activeSection === 'room-canvas' && activeRoom && (
          <VirtualRoomCanvas
            room={activeRoom}
            user={snapshot.user}
            participants={roomParticipants[activeRoom.id] || []}
            messages={snapshot.roomChats[activeRoom.id] || []}
            isOnline={isOnline}
            wsConnected={wsConnected}
            pingMs={pingMs}
            onMoveAvatar={handleMoveAvatar}
            onTriggerEmote={handleTriggerEmote}
            onSendChat={handleSendRoomChat}
            onSaveLayout={handleSaveRoomLayout}
            onSendVoiceState={handleSendVoiceState}
            onSendVoiceSignal={handleSendVoiceSignal}
            registerVoiceSignalHandler={registerVoiceSignalHandler}
            onShareRoom={(room) => setSharePayload(buildRoomSharePayload(room, originUrl))}
            onExitRoom={() => handleLeaveRoom(activeRoom.id, 'rooms')}
          />
        )}

        {activeSection === 'avatar' && (
          <AvatarCustomizer
            currentAvatar={snapshot.user.avatar}
            isOnline={isOnline}
            onSaveAvatar={handleSaveAvatar}
          />
        )}

        {activeSection === 'inbox' && (
          <InboxView
            messages={snapshot.inbox}
            isOnline={isOnline}
            onSendMessage={handleSendInbox}
            onDeleteMessage={handleDeleteInbox}
            onMarkRead={handleMarkInboxRead}
            onEnterRoom={handleEnterRoom}
          />
        )}

        {activeSection === 'profile' && (
          <ProfileDashboardView
            user={snapshot.user}
            themeId={themeId}
            onSelectTheme={setThemeId}
            isOnline={isOnline}
            wsConnected={wsConnected}
            pingMs={pingMs}
            syncState={syncState}
            outbox={outbox}
            onResyncNow={resyncWorkspace}
            notificationPermission={notificationPermission}
            onRequestNotifications={handleRequestNotifications}
            onTestNotification={handleTestNotification}
            canPromptInstall={pwa.canPromptInstall}
            isInstalled={pwa.isInstalled}
            isIOS={pwa.isIOS}
            onInstallPWA={async () => {
              await pwa.triggerInstall();
            }}
            onSaveProfile={handleSaveProfile}
            onShareProfile={() =>
              setSharePayload(
                buildProfileSharePayload(snapshot.user.displayName, snapshot.user.roleTitle, originUrl)
              )
            }
            onOpenAvatarStudio={() => setActiveSection('avatar')}
            onOpenPrivacy={() => setActiveSection('privacy')}
            onOpenTutorial={() => setShowTutorial(true)}
            onOpenLegal={(tab = 'disclaimer') => setLegalTab(tab)}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {activeSection === 'privacy' && (
          <PrivacySettingsView
            privacy={snapshot.user.privacy}
            onUpdatePrivacy={handleUpdatePrivacy}
            onBackToProfile={() => setActiveSection('profile')}
          />
        )}
      </AppShell>

      <OnboardingTutorialModal open={showTutorial} onFinish={dismissTutorial} />
      <LegalModal
        open={legalTab !== null}
        initialTab={legalTab || 'disclaimer'}
        onClose={() => setLegalTab(null)}
      />
      <ShareModal payload={sharePayload} onClose={() => setSharePayload(null)} />
    </>
  );
}
