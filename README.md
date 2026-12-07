# VRealm: Virtual Study & Work Space (UI/UX Prototype)

VRealm is an interactive, mobile-first Progressive Web App (PWA) built as a **UI/UX design & engineering study** to explore spatial virtual rooms, mobile thumb-zone ergonomics, multi-theme accessibility, expressive customizable avatars, and offline-first synchronization.

> **Demo Purpose & Attribution**
> This project is a functional UI/UX demonstration created to study and improve mobile/desktop virtual collaboration interfaces. **Gemini Hydrogen (2026)** assisted in the UI/UX architecture, visual design refinement, and full-stack implementation.

---

## Key Features

- **Interactive 2D Virtual Rooms (`Round Office`, `Classroom`, `Empty Studio`)**
  - Walk around with tap-to-move, on-screen D-pad, or keyboard (`WASD` / `Arrow` keys).
  - **Edit Layout Mode** to place or clear desks, circular conference seats, lounge pods, and host hubs.
  - **Immersive Fullscreen Mode** for distraction-free study or team collaboration.
  - **Fresh Accounts & Join by Code**: Newly registered accounts start cleanly with the shared `VRM-DEMO` public lounge plus tools to create new rooms or join existing rooms by code.
  - **Isolated Guest Exploration**: Clicking **Try Guest Space** launches an ephemeral sample workspace whose session data is deleted upon logout.
- **Room Voice Chat & Text Chatrooms**
  - Configurable WebRTC voice dock supporting **Open Mic**, **Push-to-Talk** (Hold button or `Space`), and **Spatial Proximity** (2-tile hearing radius), plus Mute and Deafen toggles.
  - Real-time synced text chatrooms with offline queuing.
- **Mascot & Anime Avatar Studio**
  - Modular vector SVG engine led by the **Cloud Mascot** default avatar alongside minimalist black-dot eye faces, hairstyles, skin tones, hair colors, outfits, and accessories.
- **5 Curated Accessible Themes**
  - **Studio Day**, **Campus Sage**, **Midnight Slate**, **Amber Dusk**, and **Aurora Nord** powered by CSS custom properties and Tailwind v4 `.dark` variants.
- **SQLite Session Persistence + Offline-Runnable Demo**
  - Full-stack mode stores accounts, rooms, chats, inbox messages, and persistent saved sessions in a local SQLite database (`.data/vrealm.db`) via Node's built-in `node:sqlite`, preserving your login across page refreshes.
  - Static & offline deployments (such as Vercel or GitHub Pages) automatically switch to Workbox service worker precaching + `IndexedDB` / `localStorage` account persistence with zero paid API keys required.

---

## How It Was Made (Tech Stack)

| Layer | Technology |
| :--- | :--- |
| **Frontend UI** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Typography** | Outfit (Display), Plus Jakarta Sans (Body), JetBrains Mono (Codes) |
| **Avatar & Room Graphics** | Custom Vector SVG Avatar Renderer & Interactive 2D Spatial Grid Canvas |
| **Offline & PWA** | `vite-plugin-pwa` (Workbox asset precaching) + browser `IndexedDB` mutation outbox |
| **Backend & Database** | Express, Node.js `http` + `ws` WebSocket server, `node:sqlite` (`.data/vrealm.db`), HttpOnly cookies, HMAC-SHA256 tokens, `scrypt` password hashing |
| **Audio Signaling** | Browser `RTCPeerConnection` + WebSocket SDP/ICE relay |

---

## Disclaimer

VRealm is an **educational and UI/UX demonstration prototype**. Default rooms, sample guest inbox threads, and demo scenarios contain fictional placeholder content. Changes made in static or offline mode stay locally in your browser storage and are not transmitted to third-party servers.

