/**
 * @fileoverview Client entry point bootstrapping React 19 and PWA Service Worker
 * registration for offline asset caching and system push notifications.
 */

import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Offline asset cache ready
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
