/**
 * @fileoverview Push notification & in-app alert service supporting Web Notification API,
 * active Service Worker notifications, and accessible toast delivery.
 */

export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface AppAlert {
  id: string;
  title: string;
  body: string;
  tag?: string;
  createdAt: number;
}

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

/**
 * Fires a push notification through the active Service Worker registration
 * (when available) or direct Web Notification API, returning true if dispatched
 * to the OS/browser notification tray.
 */
export async function dispatchSystemNotification(
  title: string,
  body: string,
  tag = 'vrealm-alert'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
        });
        return true;
      }
    }

    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
