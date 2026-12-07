import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProfileSharePayload,
  buildRoomSharePayload,
  shouldTriggerNotification,
} from './notifications.ts';
import type { PrivacySettings } from './types.ts';

test('shouldTriggerNotification enforces push toggle, blocked, and muted users', () => {
  const basePrivacy: PrivacySettings = {
    twoFactorEnabled: false,
    visibility: 'PUBLIC',
    status: 'ONLINE',
    pushNotificationsEnabled: true,
    blockedUsers: ['@spammer'],
    mutedUsers: ['@loudpeer'],
  };

  assert.equal(shouldTriggerNotification('@teammate', basePrivacy), true);
  assert.equal(shouldTriggerNotification('@Spammer', basePrivacy), false);
  assert.equal(shouldTriggerNotification('@loudpeer', basePrivacy), false);
  assert.equal(
    shouldTriggerNotification('@teammate', {
      ...basePrivacy,
      pushNotificationsEnabled: false,
    }),
    false
  );
});

test('buildRoomSharePayload and buildProfileSharePayload generate clean URLs', () => {
  const roomShare = buildRoomSharePayload(
    { id: 'study-101', code: 'STD-101A', name: 'Study Room 101', scheduleLabel: 'Wed 10:00 AM' },
    'https://vrealm.app/'
  );
  assert.equal(roomShare.url, 'https://vrealm.app/?room=study-101');
  assert.ok(roomShare.text.includes('STD-101A'));

  const profileShare = buildProfileSharePayload('Demo Explorer', 'UI/UX Learner', 'https://vrealm.app');
  assert.equal(profileShare.title, 'Demo Explorer on VRealm');
  assert.ok(profileShare.text.includes('UI/UX Learner'));
});
