# VRealm Architecture & Scalability Guide

## Overview
VRealm is a mobile-first Progressive Web Application (PWA) and real-time virtual office workspace built with React 19, TypeScript, Tailwind CSS v4, Express, WebSockets (`ws`), and IndexedDB offline synchronization.

## Module Layout
- **`src/core/`**: Pure, framework-agnostic TypeScript domain logic and unit tests (`node:test`):
  - `types.ts`: Shared contracts across client, offline store, WebSocket frames, and REST routes.
  - `roomEngine.ts`: Spatial grid movement, collision boundaries, desk occupancy mapping, and viewport zoom bounds.
  - `syncQueue.ts`: Idempotent offline mutation queue with state-replacement coalescing (`UPDATE_PROFILE`, `UPDATE_AVATAR`, `UPDATE_PRIVACY`).
  - `avatarConfig.ts`: Searchable vector avatar catalog (`Faces`, `Clothes`, `Accessories`) and payload sanitization.
  - `notifications.ts`: Privacy-aware notification filters and social share payload generators.
- **`src/services/`**: Browser integration adapters:
  - `offlineDb.ts`: IndexedDB persistence for workspace snapshots and the pending outbox queue.
  - `localDemoFallback.ts`: Zero-key client-side persistence for static Vercel/offline deployments plus isolated guest mode.
  - `apiClient.ts`: REST client using HttpOnly session cookies + Bearer tokens with static host fallback detection.
  - `realtimeClient.ts`: Reconnecting WebSocket client for live room avatar coordinates, emotes, voice signaling, and chatrooms.
  - `notificationService.ts`: Service Worker / Web Notification dispatcher with graceful in-app toast fallback.
- **`src/components/`**: Responsive mobile-first UI modules (`>= 44px` touch targets, Tailwind v4 `@custom-variant dark` theme support, zero external image dependencies).
- **`server.ts` & `server/store.ts`**: Express + WebSocket server running on port `3000`:
  - Built-in `node:sqlite` database (`.data/vrealm.db`) storing accounts, sessions, rooms, chats, and inbox messages.
  - `scrypt` salted password hashing, HMAC-SHA256 tokens, and HttpOnly `vrealm_sid` cookies for persistent refresh sessions.
  - Server-authoritative WebSocket room presence (`JOIN_ROOM`, `MOVE`, `EMOTE`, `CHAT`, WebRTC signaling).
  - Idempotent `POST /api/sync` batch endpoint for seamless offline reconciliation.

## Testing Commands
- Unit tests: `npx tsx --test src/core/*.test.ts`
- Type check: `npm run lint`
- Production build: `npm run build`
