/**
 * @fileoverview Interactive 2D Study & Work Virtual Room floorplan supporting
 * Round Office & Classroom layouts, an Empty Room Layout Editor, real-time
 * WebSocket avatars, D-pad & keyboard walking, emote reactions, WebRTC room
 * voice chat with configurable modes (Open Mic / Push-to-Talk / Spatial), and
 * an integrated Chatroom panel.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Coffee,
  DoorOpen,
  Eraser,
  Gamepad2,
  Headphones,
  Laptop,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Pencil,
  PhoneOff,
  Play,
  Radio,
  RotateCcw,
  Send,
  Share2,
  Sliders,
  Smile,
  Timer,
  Trash2,
  Users,
  Volume2,
  Wifi,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  clampZoom,
  computeFitZoom,
  computeNextPosition,
  findNearestOpenDesk,
  getDeskOccupancyMap,
  getNearbyParticipants,
  getNetworkWifiTone,
  ROOM_EMOTES,
  ZOOM_BOUNDS,
  type MoveDirection,
} from '../core/roomEngine.ts';
import type {
  GridPoint,
  RoomChatMessage,
  RoomDesk,
  RoomParticipant,
  RoomVoiceState,
  UserProfile,
  VirtualRoom,
  VoiceMode,
} from '../core/types.ts';
import { AvatarSvg } from './AvatarSvg.tsx';

interface VirtualRoomCanvasProps {
  room: VirtualRoom;
  user: UserProfile;
  participants: RoomParticipant[];
  messages: RoomChatMessage[];
  isOnline: boolean;
  wsConnected: boolean;
  pingMs: number | null;
  onMoveAvatar: (nextPos: GridPoint) => void;
  onTriggerEmote: (symbol: string, label: string) => void;
  onSendChat: (text: string) => Promise<void>;
  onSaveLayout: (roomId: string, desks: RoomDesk[]) => Promise<void>;
  onSendVoiceState: (voice: RoomVoiceState) => void;
  onSendVoiceSignal: (
    targetUserId: string,
    kind: 'offer' | 'answer' | 'ice',
    data: unknown
  ) => void;
  registerVoiceSignalHandler: (
    handler: ((fromUserId: string, kind: 'offer' | 'answer' | 'ice', data: unknown) => void) | null
  ) => void;
  onShareRoom: (room: VirtualRoom) => void;
  onExitRoom: () => void;
}

type LayoutBrush = RoomDesk['kind'] | 'erase';

const BRUSH_OPTIONS: Array<{ id: LayoutBrush; label: string }> = [
  { id: 'desk', label: 'Desk' },
  { id: 'round-seat', label: 'Round Seat' },
  { id: 'lounge', label: 'Lounge' },
  { id: 'podium', label: 'Host Hub' },
  { id: 'erase', label: 'Erase' },
];

const VOICE_MODE_OPTIONS: Array<{ id: VoiceMode; label: string; hint: string }> = [
  { id: 'open', label: 'Open Mic', hint: 'Continuous room voice' },
  { id: 'ptt', label: 'Push-to-Talk', hint: 'Hold button or Spacebar' },
  { id: 'spatial', label: 'Spatial', hint: 'Hear nearby peers (2 tiles)' },
];

export const VirtualRoomCanvas: React.FC<VirtualRoomCanvasProps> = ({
  room,
  user,
  participants,
  messages,
  isOnline,
  wsConnected,
  pingMs,
  onMoveAvatar,
  onTriggerEmote,
  onSendChat,
  onSaveLayout,
  onSendVoiceState,
  onSendVoiceSignal,
  registerVoiceSignalHandler,
  onShareRoom,
  onExitRoom,
}) => {
  const [zoom, setZoom] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 520 ? 0.55 : 0.9
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [desktopChatOpen, setDesktopChatOpen] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [activeToolbar, setActiveToolbar] = useState<'none' | 'emote' | 'voice' | 'layout' | 'timer'>('none');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [localEmote, setLocalEmote] = useState<{ symbol: string; label: string } | null>(null);
  const [focusMode, setFocusMode] = useState<'focus' | 'break'>('focus');
  const [focusSecondsLeft, setFocusSecondsLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const roomRootRef = useRef<HTMLDivElement | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement | null>(null);

  // Room Layout Editor state
  const [draftDesks, setDraftDesks] = useState<RoomDesk[]>(room.desks);
  const [layoutBrush, setLayoutBrush] = useState<LayoutBrush>('desk');
  const [savingLayout, setSavingLayout] = useState(false);

  // Voice Chat & WebRTC state
  const [voiceJoined, setVoiceJoined] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceDeafened, setVoiceDeafened] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('open');
  const [pttPressed, setPttPressed] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());

  const editingLayout = activeToolbar === 'layout';
  const renderedDesks = editingLayout ? draftDesks : room.desks;

  useEffect(() => {
    setDraftDesks(room.desks);
  }, [room.id, room.desks]);

  const applyFitZoom = useCallback(() => {
    const el = canvasViewportRef.current;
    if (!el) return;
    setZoom(computeFitZoom(room.gridCols, room.gridRows, el.clientWidth, el.clientHeight, 68));
  }, [room.gridCols, room.gridRows]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      applyFitZoom();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [room.id, applyFitZoom]);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          setFocusMode((m) => {
            const nextMode = m === 'focus' ? 'break' : 'focus';
            setFocusSecondsLeft(nextMode === 'focus' ? 25 * 60 : 5 * 60);
            return nextMode;
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning]);

  // Local optimistic position keeps offline/instant walking ultra-responsive
  const serverSelf = participants.find((p) => p.userId === user.id);
  const defaultSpawn = room.desks.find((d) => d.kind !== 'podium');
  const [localPos, setLocalPos] = useState<GridPoint>(() => ({
    x: serverSelf?.x ?? defaultSpawn?.x ?? Math.max(1, Math.floor(room.gridCols / 2) - 1),
    y: serverSelf?.y ?? defaultSpawn?.y ?? Math.max(1, Math.floor(room.gridRows / 2)),
  }));

  useEffect(() => {
    if (serverSelf) {
      setLocalPos({ x: serverSelf.x, y: serverSelf.y });
    }
  }, [serverSelf?.x, serverSelf?.y]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, mobileChatOpen]);

  const effectiveVoiceMuted =
    !voiceJoined || voiceMuted || (voiceMode === 'ptt' && !pttPressed);

  const renderedParticipants = useMemo(() => {
    const others = participants.filter((p) => p.userId !== user.id);
    const selfParticipant: RoomParticipant = {
      userId: user.id,
      displayName: user.displayName,
      roleTitle: user.roleTitle,
      avatar: user.avatar,
      x: localPos.x,
      y: localPos.y,
      seatId: null,
      status: isOnline ? user.privacy.status : 'AWAY',
      voice: voiceJoined
        ? {
            joined: true,
            muted: effectiveVoiceMuted,
            voiceMode,
            speaking: !effectiveVoiceMuted,
          }
        : undefined,
      activeEmote: localEmote
        ? { ...localEmote, expiresAt: Date.now() + 3000 }
        : serverSelf?.activeEmote ?? null,
      lastActiveAt: Date.now(),
    };
    return [...others, selfParticipant];
  }, [
    participants,
    user,
    localPos,
    isOnline,
    voiceJoined,
    effectiveVoiceMuted,
    voiceMode,
    localEmote,
    serverSelf?.activeEmote,
  ]);

  const nearbyPeers = useMemo(
    () => getNearbyParticipants(localPos, user.id, renderedParticipants, 2),
    [localPos, user.id, renderedParticipants]
  );

  const deskOccupancy = useMemo(
    () => getDeskOccupancyMap(renderedDesks, renderedParticipants),
    [renderedDesks, renderedParticipants]
  );

  // Sync microphone track enabled state with mute/push-to-talk
  useEffect(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const enabled = !effectiveVoiceMuted;
    for (const track of stream.getAudioTracks()) {
      track.enabled = enabled;
    }
  }, [effectiveVoiceMuted]);

  // Broadcast voice state to room peers whenever joined/muted/mode changes
  useEffect(() => {
    if (!wsConnected) return;
    onSendVoiceState({
      joined: voiceJoined,
      muted: effectiveVoiceMuted,
      voiceMode,
      speaking: voiceJoined && !effectiveVoiceMuted,
    });
  }, [voiceJoined, effectiveVoiceMuted, voiceMode, wsConnected, onSendVoiceState]);

  const closePeerConnection = useCallback((peerId: string) => {
    const pc = peerConnsRef.current.get(peerId);
    if (pc) {
      pc.close();
      peerConnsRef.current.delete(peerId);
    }
    setRemoteStreams((prev) => {
      if (!(peerId in prev)) return prev;
      const copy = { ...prev };
      delete copy[peerId];
      return copy;
    });
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peerConnsRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          onSendVoiceSignal(peerId, 'ice', event.candidate.toJSON());
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeerConnection(peerId);
        }
      };

      peerConnsRef.current.set(peerId, pc);
      return pc;
    },
    [onSendVoiceSignal, closePeerConnection]
  );

  // Register WebRTC offer/answer/ice handler from WebSocket client
  useEffect(() => {
    if (!voiceJoined) {
      registerVoiceSignalHandler(null);
      return;
    }

    const handler = async (
      fromUserId: string,
      kind: 'offer' | 'answer' | 'ice',
      data: unknown
    ) => {
      if (fromUserId === user.id || typeof RTCPeerConnection === 'undefined') return;
      try {
        const pc = getOrCreatePeerConnection(fromUserId);
        if (kind === 'offer' && data) {
          await pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          onSendVoiceSignal(fromUserId, 'answer', answer);
        } else if (kind === 'answer' && data) {
          await pc.setRemoteDescription(new RTCSessionDescription(data as RTCSessionDescriptionInit));
        } else if (kind === 'ice' && data) {
          await pc.addIceCandidate(new RTCIceCandidate(data as RTCIceCandidateInit));
        }
      } catch {
        // Ignore transient signaling race conditions
      }
    };

    registerVoiceSignalHandler(handler);
    return () => registerVoiceSignalHandler(null);
  }, [voiceJoined, user.id, getOrCreatePeerConnection, onSendVoiceSignal, registerVoiceSignalHandler]);

  // Initiate WebRTC connections with other voice-joined peers
  useEffect(() => {
    if (!voiceJoined || typeof RTCPeerConnection === 'undefined') return;
    const voicePeers = participants.filter(
      (p) => p.userId !== user.id && p.voice?.joined
    );
    const activePeerIds = new Set(voicePeers.map((p) => p.userId));

    for (const peerId of peerConnsRef.current.keys()) {
      if (!activePeerIds.has(peerId)) {
        closePeerConnection(peerId);
      }
    }

    for (const peer of voicePeers) {
      if (user.id < peer.userId && !peerConnsRef.current.has(peer.userId)) {
        const pc = getOrCreatePeerConnection(peer.userId);
        void pc
          .createOffer()
          .then(async (offer) => {
            await pc.setLocalDescription(offer);
            onSendVoiceSignal(peer.userId, 'offer', offer);
          })
          .catch(() => {});
      }
    }
  }, [
    voiceJoined,
    participants,
    user.id,
    getOrCreatePeerConnection,
    onSendVoiceSignal,
    closePeerConnection,
  ]);

  // Bind remote MediaStreams + apply Deafen / Spatial Proximity muting to audio elements
  useEffect(() => {
    for (const [peerId, stream] of Object.entries(remoteStreams)) {
      const audioEl = remoteAudioRefs.current.get(peerId);
      if (!audioEl) continue;
      if (audioEl.srcObject !== stream) {
        audioEl.srcObject = stream;
      }
      const inRange =
        voiceMode !== 'spatial' || nearbyPeers.some((peer) => peer.userId === peerId);
      audioEl.muted = voiceDeafened || !inRange;
    }
  }, [remoteStreams, voiceDeafened, voiceMode, nearbyPeers]);

  const leaveVoice = useCallback(() => {
    for (const pc of peerConnsRef.current.values()) {
      pc.close();
    }
    peerConnsRef.current.clear();
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    setRemoteStreams({});
    setVoiceJoined(false);
    setPttPressed(false);
    setVoiceNotice(null);
  }, []);

  useEffect(() => {
    return () => {
      leaveVoice();
    };
  }, [leaveVoice]);

  const joinVoice = async () => {
    setVoiceNotice(null);
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        localStreamRef.current = stream;
        setVoiceMuted(false);
        setVoiceJoined(true);
        setActiveToolbar('voice');
        return;
      } catch {
        setVoiceMuted(true);
        setVoiceNotice('Microphone unavailable. Listen-only mode active.');
        setVoiceJoined(true);
        setActiveToolbar('voice');
        return;
      }
    }
    setVoiceMuted(true);
    setVoiceNotice('Audio input unavailable. Listen-only mode active.');
    setVoiceJoined(true);
    setActiveToolbar('voice');
  };

  const stepDirection = (dir: MoveDirection) => {
    const next = computeNextPosition(localPos, dir, room);
    if (next.x !== localPos.x || next.y !== localPos.y) {
      setLocalPos(next);
      onMoveAvatar(next);
    }
  };

  const toggleFullscreen = useCallback(async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    if (next) {
      try {
        if (roomRootRef.current?.requestFullscreen && !document.fullscreenElement) {
          await roomRootRef.current.requestFullscreen();
        }
      } catch {
        // Fallback to pure CSS fixed fullscreen mode cleanly
      }
    } else {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore fullscreen exit errors
      }
    }
  }, [isFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        // Allow native Escape exit to sync React fullscreen state when browser fullscreen was active
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreen]);

  // Keyboard WASD / Arrow navigation, Escape exits fullscreen, Spacebar Push-to-Talk
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space' && voiceJoined && voiceMode === 'ptt') {
        e.preventDefault();
        setPttPressed(true);
        return;
      }
      const keyMap: Record<string, MoveDirection | undefined> = {
        ArrowUp: 'up',
        w: 'up',
        W: 'up',
        ArrowDown: 'down',
        s: 'down',
        S: 'down',
        ArrowLeft: 'left',
        a: 'left',
        A: 'left',
        ArrowRight: 'right',
        d: 'right',
        D: 'right',
      };
      const dir = keyMap[e.key];
      if (dir) {
        e.preventDefault();
        stepDirection(dir);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && voiceMode === 'ptt') {
        setPttPressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  });

  const handleTileClick = (col: number, row: number) => {
    if (editingLayout) {
      setDraftDesks((prev) => {
        const existingIndex = prev.findIndex((d) => d.x === col && d.y === row);
        if (layoutBrush === 'erase') {
          return prev.filter((d) => !(d.x === col && d.y === row));
        }
        if (existingIndex >= 0 && prev[existingIndex].kind === layoutBrush) {
          return prev.filter((_, idx) => idx !== existingIndex);
        }
        const labelPrefix =
          layoutBrush === 'round-seat'
            ? 'Ring'
            : layoutBrush === 'podium'
              ? 'Host Hub'
              : layoutBrush === 'lounge'
                ? 'Lounge'
                : 'Desk';
        const nextDesk: RoomDesk = {
          id: `custom_${col}_${row}_${Date.now().toString(36)}`,
          label:
            layoutBrush === 'podium'
              ? 'Host Hub'
              : `${labelPrefix} ${col + 1}-${row + 1}`,
          x: col,
          y: row,
          orientation: 'north',
          kind: layoutBrush,
        };
        if (existingIndex >= 0) {
          return prev.map((d, idx) => (idx === existingIndex ? nextDesk : d));
        }
        return [...prev, nextDesk];
      });
      return;
    }

    const podium = room.desks.find(
      (d) => d.kind === 'podium' && d.x === col && d.y === row
    );
    if (!podium) {
      const next = { x: col, y: row };
      setLocalPos(next);
      onMoveAvatar(next);
    }
  };

  const handleSaveEditedLayout = async () => {
    setSavingLayout(true);
    try {
      await onSaveLayout(room.id, draftDesks);
      setActiveToolbar('none');
    } finally {
      setSavingLayout(false);
    }
  };

  const handleEmoteClick = (symbol: string, label: string) => {
    setLocalEmote({ symbol, label });
    onTriggerEmote(symbol, label);
    setActiveToolbar('none');
    window.setTimeout(() => setLocalEmote(null), 3200);
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed) return;
    setChatDraft('');
    await onSendChat(trimmed);
  };

  const tileSize = 68;
  const boardWidth = room.gridCols * tileSize;
  const boardHeight = room.gridRows * tileSize;
  const scaledBoardWidth = Math.max(1, Math.round(boardWidth * zoom));
  const scaledBoardHeight = Math.max(1, Math.round(boardHeight * zoom));
  const cx = Math.floor(room.gridCols / 2);
  const cy = Math.floor(room.gridRows / 2);
  const isRoundLayout =
    room.template === 'round-office' ||
    renderedDesks.some((d) => d.kind === 'round-seat');
  const voiceParticipants = renderedParticipants.filter((p) => p.voice?.joined);
  const voiceParticipantsCount = voiceParticipants.length;
  const seatedDesk = renderedDesks.find((d) => d.x === localPos.x && d.y === localPos.y);
  const nearestOpenDesk = useMemo(
    () => findNearestOpenDesk(localPos, renderedDesks, renderedParticipants, user.id),
    [localPos, renderedDesks, renderedParticipants, user.id]
  );

  const handleSitOpenSeat = () => {
    if (!nearestOpenDesk || editingLayout) return;
    const next = { x: nearestOpenDesk.x, y: nearestOpenDesk.y };
    setLocalPos(next);
    onMoveAvatar(next);
  };

  const confirmLeaveRoom = () => {
    setConfirmLeaveOpen(false);
    if (voiceJoined) {
      leaveVoice();
    }
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
    onExitRoom();
  };

  const formattedTimer = `${String(Math.floor(focusSecondsLeft / 60)).padStart(2, '0')}:${String(
    focusSecondsLeft % 60
  ).padStart(2, '0')}`;

  const wifiTone = getNetworkWifiTone(
    isOnline,
    pingMs,
    isOnline ? (wsConnected ? 'synced' : 'syncing') : 'offline'
  );
  const wifiColorClass =
    wifiTone === 'green'
      ? 'text-emerald-500'
      : wifiTone === 'orange'
        ? 'text-amber-500'
        : 'text-rose-500';

  return (
    <div
      ref={roomRootRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-100 dark:bg-slate-950 p-2 sm:p-4 flex flex-col lg:flex-row gap-3 h-screen w-screen overflow-hidden'
          : 'flex flex-col lg:flex-row gap-4 h-[calc(100vh-146px)] lg:h-[calc(100vh-112px)] min-h-[580px]'
      }
    >
      {/* Hidden audio sinks for WebRTC peer streams */}
      {Object.keys(remoteStreams).map((peerId) => (
        <audio
          key={peerId}
          autoPlay
          playsInline
          ref={(el) => {
            if (el) {
              remoteAudioRefs.current.set(peerId, el);
            } else {
              remoteAudioRefs.current.delete(peerId);
            }
          }}
        />
      ))}

      {/* Interactive Virtual Room Floorplan Area */}
      <div className="flex-1 flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm relative">
        {/* Room Header Toolbar */}
        <div className="px-3 sm:px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-900/90">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setConfirmLeaveOpen(true)}
              aria-label="Leave virtual room"
              className="min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/70 flex items-center justify-center gap-1.5 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold cursor-pointer shrink-0 transition-colors"
            >
              <DoorOpen className="w-4 h-4 shrink-0" />
              <span>Leave</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-display text-base sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                  {room.name}
                </h1>
                <span className="hidden xl:inline text-xs font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap shrink-0">
                  {room.code}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1.5 whitespace-nowrap truncate">
                <span className="inline-flex items-center gap-1 shrink-0">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{renderedParticipants.length}</span>
                  <span className="hidden sm:inline">active</span>
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 shrink-0">
                  {isOnline ? (
                    <Wifi className={`w-4 h-4 shrink-0 ${wifiColorClass}`} />
                  ) : (
                    <WifiOff className={`w-4 h-4 shrink-0 ${wifiColorClass}`} />
                  )}
                  {!isOnline
                    ? 'Offline'
                    : wsConnected
                      ? pingMs !== null
                        ? `${pingMs}ms`
                        : 'Live'
                      : 'Sync...'}
                </span>
                {seatedDesk && (
                  <>
                    <span className="hidden xl:inline">·</span>
                    <span className="hidden xl:inline text-sky-600 dark:text-sky-400 font-semibold">
                      At {seatedDesk.label}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveToolbar((prev) => (prev === 'timer' ? 'none' : 'timer'))}
              aria-label="Room Focus Timer"
              className={`min-h-[40px] sm:min-h-[42px] px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-mono font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                focusRunning
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : activeToolbar === 'timer'
                    ? 'bg-[#232C55] dark:bg-sky-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Timer className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{formattedTimer}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen mode' : 'Enter fullscreen mode'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
              className={`min-h-[40px] sm:min-h-[42px] px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                isFullscreen
                  ? 'vr-accent-gradient text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
            </button>

            <button
              type="button"
              onClick={() => onShareRoom(room)}
              aria-label="Share room invite"
              className="hidden sm:flex min-h-[42px] min-w-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
            </button>

            {/* Toggle Chatroom on Desktop (Fullscreen or Normal) & Open Sheet on Mobile */}
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                  setDesktopChatOpen((prev) => !prev);
                } else {
                  setMobileChatOpen(true);
                }
              }}
              aria-label="Toggle chatroom"
              className="min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3.5 rounded-xl vr-sidebar text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span className="sm:hidden">{messages.length}</span>
              <span className="hidden sm:inline">Chat ({messages.length})</span>
            </button>
          </div>
        </div>

        {/* Scrollable 2D Floorplan Surface with Fixed Corner Overlays */}
        <div className="flex-1 min-h-[260px] relative flex overflow-hidden vr-canvas-bg">
          <div
            ref={canvasViewportRef}
            className="flex-1 overflow-auto flex p-3 sm:p-5"
          >
          <div
            style={{
              width: scaledBoardWidth,
              height: scaledBoardHeight,
            }}
            className="m-auto relative shrink-0"
          >
            <div
              style={{
                width: boardWidth,
                height: boardHeight,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
              className="relative rounded-2xl bg-[#F8FAFE] dark:bg-[#162038] border-2 border-[#CBD5E1] dark:border-slate-700 shadow-inner transition-transform duration-150"
            >
              {/* Subtle Floor Grid */}
              <div
                className="absolute inset-0 opacity-45 dark:opacity-25 pointer-events-none"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(100,116,139,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.22) 1px, transparent 1px)',
                  backgroundSize: `${tileSize}px ${tileSize}px`,
                }}
              />

              {/* Expanded Architectural Zone Highlights */}
              {room.gridCols >= 11 && room.gridRows >= 8 && (
                <>
                  <div
                    className="absolute pointer-events-none rounded-2xl border border-dashed border-slate-300/80 dark:border-slate-700/80 bg-slate-100/45 dark:bg-slate-800/20"
                    style={{
                      left: tileSize * 0.65,
                      top: tileSize * 0.65,
                      width: tileSize * 2.7,
                      height: tileSize * 1.7,
                    }}
                  >
                    <span className="absolute top-1.5 left-2.5 text-[9.5px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Quiet Study
                    </span>
                  </div>
                  <div
                    className="absolute pointer-events-none rounded-2xl border border-dashed border-emerald-300/70 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20"
                    style={{
                      left: (room.gridCols - 2.65) * tileSize,
                      top: tileSize * 0.65,
                      width: tileSize * 2,
                      height: tileSize * 2.7,
                    }}
                  >
                    <span className="absolute top-1.5 right-2.5 text-[9.5px] font-mono uppercase tracking-wider text-emerald-600/70 dark:text-emerald-400/70">
                      Reading
                    </span>
                  </div>
                </>
              )}

              {/* Subtle Studio Entrance Threshold */}
              <div
                className="absolute pointer-events-none rounded-t-lg bg-slate-200/80 dark:bg-slate-800/80 border border-b-0 border-slate-300 dark:border-slate-700 flex items-center justify-center text-[9px] font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400"
                style={{
                  left: (cx + 0.5) * tileSize - tileSize * 0.9,
                  bottom: 0,
                  width: tileSize * 1.8,
                  height: 15,
                }}
              >
                Entrance
              </div>

              {/* Classroom Presentation Wall Strip */}
              {room.template === 'classroom' && !isRoundLayout && (
                <div
                  className="absolute pointer-events-none rounded-lg bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-600 flex items-center justify-center text-[10px] font-mono uppercase tracking-widest text-slate-500 dark:text-slate-300"
                  style={{
                    left: Math.max(0.5, cx - 2) * tileSize,
                    top: 6,
                    width: Math.min(4.5, room.gridCols - 1) * tileSize,
                    height: 18,
                  }}
                >
                  Presentation Board
                </div>
              )}

              {/* Round Office Cozy Rug & Centered Conference Hub */}
              {isRoundLayout && (
                <>
                  <div
                    className="absolute pointer-events-none rounded-full border border-sky-300/45 dark:border-sky-500/25 bg-sky-100/45 dark:bg-sky-900/15"
                    style={{
                      left: (cx + 0.5) * tileSize - (room.gridCols >= 11 ? 2.35 : 1.75) * tileSize,
                      top: (cy + 0.5) * tileSize - 1.75 * tileSize,
                      width: (room.gridCols >= 11 ? 4.7 : 3.5) * tileSize,
                      height: 3.5 * tileSize,
                    }}
                  />
                  <div
                    className="absolute pointer-events-none rounded-full border-4 border-[#B9854E]/60 dark:border-sky-400/35 bg-[#E5BA8C]/40 dark:bg-sky-900/30 shadow-inner flex items-center justify-center text-[10px] font-display font-bold text-[#6B4A28] dark:text-sky-200"
                    style={{
                      left: (cx + 0.5) * tileSize - tileSize * 0.85,
                      top: (cy + 0.5) * tileSize - tileSize * 0.85,
                      width: tileSize * 1.7,
                      height: tileSize * 1.7,
                    }}
                  >
                    Hub Table
                  </div>
                </>
              )}

              {/* Spatial Voice 2-Tile Proximity Ring */}
              {voiceJoined && voiceMode === 'spatial' && (
                <div
                  aria-hidden="true"
                  className="absolute pointer-events-none rounded-full border-2 border-dashed border-sky-400/60 bg-sky-400/10 transition-all duration-150"
                  style={{
                    left: (localPos.x + 0.5) * tileSize - tileSize * 2.25,
                    top: (localPos.y + 0.5) * tileSize - tileSize * 2.25,
                    width: tileSize * 4.5,
                    height: tileSize * 4.5,
                  }}
                />
              )}

            {/* Interactive Walkable / Editable Grid */}
            {Array.from({ length: room.gridRows }).map((_, r) =>
              Array.from({ length: room.gridCols }).map((__, c) => (
                <button
                  key={`tile-${c}-${r}`}
                  type="button"
                  aria-label={
                    editingLayout
                      ? `Edit tile column ${c + 1} row ${r + 1}`
                      : `Walk to column ${c + 1} row ${r + 1}`
                  }
                  onClick={() => handleTileClick(c, r)}
                  style={{
                    left: c * tileSize,
                    top: r * tileSize,
                    width: tileSize,
                    height: tileSize,
                  }}
                  className={`absolute transition-colors cursor-pointer ${
                    editingLayout
                      ? 'hover:bg-amber-400/20 border border-dashed border-amber-500/20'
                      : 'hover:bg-sky-400/10'
                  }`}
                />
              ))
            )}

            {/* Desks, Round Seats, Lounge Pods & Host Hubs */}
            {renderedDesks.map((desk) => {
              const occupant = deskOccupancy[desk.id];
              const isPodium = desk.kind === 'podium';
              const isLounge = desk.kind === 'lounge';
              const isRoundSeat = desk.kind === 'round-seat';
              return (
                <div
                  key={desk.id}
                  style={{
                    left: desk.x * tileSize + 6,
                    top: desk.y * tileSize + 6,
                    width: tileSize - 12,
                    height: tileSize - 12,
                  }}
                  className={`absolute pointer-events-none border flex flex-col items-center justify-between p-1.5 ${
                    isPodium
                      ? 'rounded-full bg-[#232C55] border-sky-400/70 text-white shadow-md'
                      : isRoundSeat
                        ? 'rounded-full bg-[#E5BA8C] dark:bg-[#7A5735] border-[#B9854E] dark:border-[#6B4A28] text-slate-900 dark:text-amber-50'
                        : isLounge
                          ? 'rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                          : 'rounded-xl bg-[#E5BA8C] dark:bg-[#8C643B] border-[#B9854E] dark:border-[#6B4A28] text-slate-900 dark:text-amber-50'
                  }`}
                >
                  <div className="flex items-center justify-center gap-0.5 max-w-full">
                    {!isPodium && !isRoundSeat && (
                      isLounge ? (
                        <Coffee className="w-2.5 h-2.5 shrink-0 opacity-70" />
                      ) : (
                        <Laptop className="w-2.5 h-2.5 shrink-0 opacity-65" />
                      )
                    )}
                    <span className="text-[10px] font-bold tracking-tight truncate">
                      {desk.label}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-semibold ${
                      isPodium
                        ? 'text-sky-300'
                        : occupant
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-700/80 dark:text-amber-100/80'
                    }`}
                  >
                    {isPodium ? '(Hub)' : occupant ? '(Active)' : '(Open)'}
                  </span>
                </div>
              );
            })}

            {/* Live Room Avatars */}
            {renderedParticipants.map((participant) => {
              const isYou = participant.userId === user.id;
              const voice = participant.voice;
              return (
                <div
                  key={participant.userId}
                  style={{
                    left: participant.x * tileSize + 6,
                    top: participant.y * tileSize + 2,
                    width: tileSize - 12,
                    height: tileSize - 4,
                  }}
                  className="absolute z-10 pointer-events-none flex flex-col items-center justify-center transition-all duration-150"
                >
                  {participant.activeEmote && (
                    <div className="absolute -top-6 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md text-xs font-bold whitespace-nowrap">
                      {participant.activeEmote.symbol} {participant.activeEmote.label}
                    </div>
                  )}
                  <AvatarSvg
                    appearance={participant.avatar}
                    size={42}
                    label={`${participant.displayName} avatar`}
                    className="drop-shadow-md"
                  />
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded bg-white/95 dark:bg-slate-900/95 border inline-flex items-center gap-1 ${
                      isYou
                        ? 'text-sky-700 dark:text-sky-300 border-sky-400'
                        : 'text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                    } max-w-[148px] whitespace-nowrap`}
                  >
                    {voice?.joined && (
                      voice.muted ? (
                        <MicOff className="w-3 h-3 text-rose-500 shrink-0" />
                      ) : (
                        <Mic className="w-3 h-3 text-emerald-500 shrink-0" />
                      )
                    )}
                    <span className="truncate">
                      {isYou ? `${participant.displayName} (You)` : participant.displayName}
                    </span>
                  </span>
                </div>
              );
            })}
            </div>
          </div>
          </div>

          {/* Empty Room Guidance Card floating crisply in front of gridlines */}
          {renderedDesks.length === 0 && !editingLayout && (
            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none p-4">
              <div className="pointer-events-auto rounded-2xl bg-white dark:bg-slate-900 border-2 border-sky-500/80 dark:border-sky-400/70 px-5 py-4 sm:px-6 sm:py-5 text-center shadow-[0_20px_50px_-12px_rgba(15,23,42,0.35)] ring-4 ring-slate-900/10 dark:ring-black/50 max-w-xs sm:max-w-sm space-y-3">
                <div className="w-10 h-10 mx-auto rounded-xl vr-accent-gradient text-white flex items-center justify-center shadow-sm">
                  <LayoutGrid className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Open Blank Studio
                  </p>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    Place desks, round conference seats, or lounge pods anywhere on this grid.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDraftDesks(room.desks);
                    setActiveToolbar('layout');
                  }}
                  className="w-full min-h-[42px] px-4 rounded-xl vr-accent-gradient text-white text-sm font-bold shadow-sm hover:brightness-110 cursor-pointer"
                >
                  Start Editing Layout
                </button>
              </div>
            </div>
          )}

          {/* D-Pad Touch Controls Overlay (Hidden while editing floorplan or when mobile Voice/Layout strip is open) */}
          {showControls && !editingLayout && (
            <div
              className={`absolute bottom-3 left-3 z-20 ${
                activeToolbar === 'voice' ? 'hidden sm:grid' : 'grid'
              } grid-cols-3 gap-1 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-lg`}
              aria-label="Avatar movement D-pad"
            >
              <div />
              <button
                type="button"
                aria-label="Move Up"
                onClick={() => stepDirection('up')}
                className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900 text-slate-800 dark:text-white flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move Left"
                onClick={() => stepDirection('left')}
                className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900 text-slate-800 dark:text-white flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Move Down"
                onClick={() => stepDirection('down')}
                className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900 text-slate-800 dark:text-white flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onClick={() => stepDirection('right')}
                className="min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900 text-slate-800 dark:text-white flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Compact Floating Zoom & Fit Controls */}
          <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-lg">
            <button
              type="button"
              aria-label="Zoom Out"
              onClick={() => setZoom((z) => clampZoom(z - ZOOM_BOUNDS.step))}
              className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom In"
              onClick={() => setZoom((z) => clampZoom(z + ZOOM_BOUNDS.step))}
              className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={applyFitZoom}
              aria-label="Fit room to screen"
              className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Fit
            </button>
          </div>
        </div>

        {/* Dedicated Non-Overlapping Collapsible Toolbar Strips */}
        {activeToolbar === 'emote' && (
          <div
            role="toolbar"
            aria-label="Room emote reactions"
            className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/95 flex flex-wrap items-center justify-center gap-2"
          >
            {ROOM_EMOTES.map((emote) => (
              <button
                key={emote.id}
                type="button"
                onClick={() => handleEmoteClick(emote.symbol, emote.label)}
                className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-700 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <span className="text-lg">{emote.symbol}</span>
                <span>{emote.label}</span>
              </button>
            ))}
          </div>
        )}

        {activeToolbar === 'timer' && (
          <div
            role="region"
            aria-label="Room focus timer"
            className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/95 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-3">
              <div className="font-mono text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {formattedTimer}
              </div>
              <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setFocusRunning(false);
                    setFocusMode('focus');
                    setFocusSecondsLeft(25 * 60);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                    focusMode === 'focus'
                      ? 'bg-[#232C55] dark:bg-sky-500 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Focus 25m
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFocusRunning(false);
                    setFocusMode('break');
                    setFocusSecondsLeft(5 * 60);
                  }}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                    focusMode === 'break'
                      ? 'bg-[#232C55] dark:bg-sky-500 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Break 5m
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFocusRunning((prev) => !prev)}
                className={`min-h-[40px] px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 text-white cursor-pointer ${
                  focusRunning ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {focusRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {focusRunning ? 'Pause' : 'Start Timer'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFocusRunning(false);
                  setFocusSecondsLeft(focusMode === 'focus' ? 25 * 60 : 5 * 60);
                }}
                aria-label="Reset timer"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {activeToolbar === 'layout' && (
          <div
            role="toolbar"
            aria-label="Room layout editor"
            className="px-4 py-2.5 border-t border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-slate-900/95 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {BRUSH_OPTIONS.map((brush) => (
                <button
                  key={brush.id}
                  type="button"
                  onClick={() => setLayoutBrush(brush.id)}
                  className={`min-h-[42px] px-3 rounded-xl text-sm font-bold flex items-center gap-1 cursor-pointer ${
                    layoutBrush === brush.id
                      ? 'bg-amber-500 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {brush.id === 'erase' && <Eraser className="w-4 h-4" />}
                  {brush.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDraftDesks([])}
                className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-sm font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftDesks(room.desks);
                  setActiveToolbar('none');
                }}
                className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingLayout}
                onClick={() => void handleSaveEditedLayout()}
                className="min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                {savingLayout ? 'Saving...' : 'Save Layout'}
              </button>
            </div>
          </div>
        )}

        {activeToolbar === 'voice' && (
          <div
            role="region"
            aria-label="Room voice chat lounge"
            className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-950 space-y-2.5 max-h-[275px] sm:max-h-none overflow-y-auto"
          >
            {/* Top Voice Lounge Status & Active Speakers */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    voiceJoined
                      ? effectiveVoiceMuted
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <Radio className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {voiceJoined
                        ? effectiveVoiceMuted
                          ? 'Voice Connected · Muted'
                          : 'Voice Lounge · Live Audio'
                        : 'Spatial Voice Lounge'}
                    </span>
                    {voiceJoined && !effectiveVoiceMuted && (
                      <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                        <span className="w-1 h-2 bg-emerald-500 rounded-full animate-pulse" />
                        <span className="w-1 h-3 bg-emerald-400 rounded-full animate-pulse" />
                        <span className="w-1 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400">
                    {VOICE_MODE_OPTIONS.find((m) => m.id === voiceMode)?.hint}
                    {voiceMode === 'spatial'
                      ? ` · ${nearbyPeers.length} nearby ${nearbyPeers.length === 1 ? 'peer' : 'peers'}`
                      : ` · ${voiceParticipantsCount} in voice`}
                  </p>
                </div>
              </div>

              {/* Active Voice Speaker Chips */}
              {voiceParticipants.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                  {voiceParticipants.map((vp) => (
                    <div
                      key={vp.userId}
                      className={`px-2.5 py-1 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 ${
                        vp.voice?.muted
                          ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      <AvatarSvg appearance={vp.avatar} size={20} />
                      <span className="truncate max-w-[84px]">{vp.displayName}</span>
                      {vp.voice?.muted ? (
                        <MicOff className="w-3.5 h-3.5 text-rose-500" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 text-emerald-500" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Voice Mode Segmented Picker + Live Audio Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
                {VOICE_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVoiceMode(opt.id)}
                    className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                      voiceMode === opt.id
                        ? 'bg-[#232C55] dark:bg-sky-500 text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {voiceJoined && voiceMode === 'ptt' && (
                  <button
                    type="button"
                    onMouseDown={() => setPttPressed(true)}
                    onMouseUp={() => setPttPressed(false)}
                    onMouseLeave={() => setPttPressed(false)}
                    onTouchStart={() => setPttPressed(true)}
                    onTouchEnd={() => setPttPressed(false)}
                    className={`min-h-[40px] px-3 sm:px-4 rounded-xl text-xs font-bold cursor-pointer select-none flex items-center gap-1.5 ${
                      pttPressed
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-amber-500 hover:bg-amber-600 text-white'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                    {pttPressed ? (
                      'Transmitting…'
                    ) : (
                      <>
                        Hold to Talk<span className="hidden sm:inline"> (Space)</span>
                      </>
                    )}
                  </button>
                )}

                {voiceJoined && (
                  <>
                    <button
                      type="button"
                      onClick={() => setVoiceMuted((prev) => !prev)}
                      aria-label={voiceMuted ? 'Unmute microphone' : 'Mute microphone'}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        voiceMuted
                          ? 'bg-rose-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {voiceMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      {voiceMuted ? 'Muted' : 'Mic Live'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceDeafened((prev) => !prev)}
                      aria-label={voiceDeafened ? 'Undeafen audio' : 'Deafen audio'}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        voiceDeafened
                          ? 'bg-amber-600 text-white'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      {voiceDeafened ? 'Deafened' : 'Speakers On'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {voiceNotice && (
              <p className="text-sm text-amber-600 dark:text-amber-400 font-semibold">
                {voiceNotice}
              </p>
            )}
          </div>
        )}

        {/* Bottom Interactive Action Bar (Controls, Voice Chat, Emote, Edit Layout, Sit Open) */}
        <div className="px-2.5 sm:px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-1.5 overflow-x-auto">
          <div className="flex items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => setShowControls((prev) => !prev)}
              aria-label="Toggle controls"
              className={`min-h-[40px] px-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                showControls
                  ? 'vr-sidebar text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Gamepad2 className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">Controls</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (voiceJoined) {
                  leaveVoice();
                } else {
                  void joinVoice();
                }
              }}
              className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                voiceJoined
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              {voiceJoined ? <PhoneOff className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 text-sky-500 shrink-0" />}
              <span>{voiceJoined ? 'Leave Voice' : 'Join Voice'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveToolbar((prev) => (prev === 'voice' ? 'none' : 'voice'))
              }
              aria-label="Voice Lounge"
              className={`min-h-[40px] px-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeToolbar === 'voice'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Sliders className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">Voice Lounge</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveToolbar((prev) => (prev === 'emote' ? 'none' : 'emote'))
              }
              className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeToolbar === 'emote'
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Smile className={`w-4 h-4 shrink-0 ${activeToolbar === 'emote' ? 'text-white' : 'text-amber-500'}`} />
              <span>Emote</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDraftDesks(room.desks);
                setActiveToolbar((prev) => (prev === 'layout' ? 'none' : 'layout'));
              }}
              aria-label="Edit room layout"
              className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                editingLayout
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Pencil className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{editingLayout ? 'Editing' : 'Layout'}</span>
            </button>

            <button
              type="button"
              disabled={!nearestOpenDesk || editingLayout}
              onClick={handleSitOpenSeat}
              aria-label="Sit at nearest open seat"
              className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-45 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ml-auto"
            >
              <Armchair className="w-4 h-4 text-sky-500 shrink-0" />
              <span className="hidden sm:inline">Sit Open</span>
            </button>
          </div>
        </div>
      </div>

      {/* Room Chatroom Sidebar (Desktop) & Bottom Sheet (Mobile) */}
      <aside
        className={`${
          mobileChatOpen
            ? 'fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end lg:static lg:bg-transparent lg:backdrop-blur-none'
            : desktopChatOpen
              ? 'hidden lg:flex'
              : 'hidden'
        } lg:w-88 xl:w-96 shrink-0`}
      >
        <div className="w-full h-[78vh] lg:h-full bg-white dark:bg-slate-900 rounded-t-3xl lg:rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xl lg:shadow-sm">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Room Chatroom
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {isOnline ? 'Live synced messages' : 'Offline queue enabled'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileChatOpen(false)}
              aria-label="Close chatroom"
              className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 text-center py-8">
                No messages yet. Say hello to start the conversation.
              </p>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === user.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 px-1">
                      {msg.senderName}
                      {msg.pendingSync ? ' · Queued offline' : ''}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm sm:text-[15px] leading-relaxed ${
                        isMine
                          ? 'vr-sidebar text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleChatSubmit}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder={isOnline ? 'Message room...' : 'Queue offline message...'}
              aria-label="Room chat message"
              className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm sm:text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="min-h-[46px] min-w-[46px] rounded-xl vr-accent-gradient text-white flex items-center justify-center hover:brightness-110 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </aside>

      {/* Player Avatar Departure Confirmation Dialog */}
      {confirmLeaveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-room-title"
          className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="shrink-0 w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 flex items-center justify-center">
                <AvatarSvg
                  appearance={user.avatar}
                  size={40}
                  label={`${user.displayName} avatar`}
                />
              </div>
              <div className="space-y-1 min-w-0">
                <h2
                  id="leave-room-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  Leave Virtual Room?
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Your player avatar <span className="font-bold text-slate-900 dark:text-white">{user.displayName}</span> will leave <span className="font-bold text-slate-900 dark:text-white">{room.name}</span>{voiceJoined ? ' and disconnect from Voice Lounge' : ''}. Chat messages remain saved.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                Stay in Room
              </button>
              <button
                type="button"
                onClick={confirmLeaveRoom}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <DoorOpen className="w-4 h-4" />
                <span>Leave Room</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
