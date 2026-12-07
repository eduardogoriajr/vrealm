/**
 * @fileoverview Pure helpers for notification filtering (respecting user
 * mute/block/away privacy rules) and social share payload generation.
 */

import type { PrivacySettings, VirtualRoom } from './types.ts';

/** Share payload formatted for navigator.share and copy-to-clipboard fallbacks. */
export interface SocialSharePayload {
  title: string;
  text: string;
  url: string;
}

/**
 * Evaluates whether an incoming notification should trigger a live alert
 * given the user's current privacy settings.
 */
export function shouldTriggerNotification(
  senderHandle: string,
  privacy: PrivacySettings
): boolean {
  if (!privacy.pushNotificationsEnabled) return false;
  const normalizedSender = senderHandle.trim().toLowerCase();
  if (
    privacy.blockedUsers.some((u) => u.trim().toLowerCase() === normalizedSender) ||
    privacy.mutedUsers.some((u) => u.trim().toLowerCase() === normalizedSender)
  ) {
    return false;
  }
  return true;
}

/**
 * Builds a clean, descriptive social share payload for a Virtual Room invite.
 */
export function buildRoomSharePayload(
  room: Pick<VirtualRoom, 'id' | 'code' | 'name' | 'scheduleLabel'>,
  originUrl: string
): SocialSharePayload {
  const cleanOrigin = originUrl.replace(/\/$/, '');
  return {
    title: `Join ${room.name} on VRealm`,
    text: `Join my virtual workspace "${room.name}" (${room.code}) · ${room.scheduleLabel}`,
    url: `${cleanOrigin}/?room=${encodeURIComponent(room.id)}`,
  };
}

/**
 * Builds a social share payload for the user's VRealm workspace profile.
 */
export function buildProfileSharePayload(
  displayName: string,
  roleTitle: string,
  originUrl: string
): SocialSharePayload {
  const cleanOrigin = originUrl.replace(/\/$/, '');
  return {
    title: `${displayName} on VRealm`,
    text: `Connect with ${displayName} (${roleTitle}) in VRealm virtual rooms.`,
    url: `${cleanOrigin}/`,
  };
}
