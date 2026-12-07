import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acknowledgeSyncedMutations,
  createMutationId,
  enqueueOfflineMutation,
  markSyncFailure,
} from './syncQueue.ts';
import type { OfflineMutation } from './types.ts';

test('enqueueOfflineMutation deduplicates identical ids and coalesces profile edits', () => {
  let queue: OfflineMutation[] = [];

  queue = enqueueOfflineMutation(queue, {
    clientMutationId: 'm1',
    type: 'UPDATE_PROFILE',
    payload: { displayName: 'Demo' },
    createdAt: 100,
    attempts: 0,
  });

  // Duplicate mutation id should be ignored
  queue = enqueueOfflineMutation(queue, {
    clientMutationId: 'm1',
    type: 'UPDATE_PROFILE',
    payload: { displayName: 'Duplicate' },
    createdAt: 101,
    attempts: 0,
  });
  assert.equal(queue.length, 1);

  // Subsequent profile edit coalesces into single outbox item
  queue = enqueueOfflineMutation(queue, {
    clientMutationId: 'm2',
    type: 'UPDATE_PROFILE',
    payload: { email: 'demo@vrealm.app' },
    createdAt: 102,
    attempts: 0,
  });
  assert.equal(queue.length, 1);
  assert.deepEqual(queue[0].payload, { displayName: 'Demo', email: 'demo@vrealm.app' });

  // Chat messages remain distinct ordered entries
  queue = enqueueOfflineMutation(queue, {
    clientMutationId: 'm3',
    type: 'SEND_ROOM_CHAT',
    payload: { roomId: 'study-101', text: 'First' },
    createdAt: 103,
    attempts: 0,
  });
  queue = enqueueOfflineMutation(queue, {
    clientMutationId: 'm4',
    type: 'SEND_ROOM_CHAT',
    payload: { roomId: 'study-101', text: 'Second' },
    createdAt: 104,
    attempts: 0,
  });
  assert.equal(queue.length, 3);
});

test('acknowledgeSyncedMutations removes committed entries and markSyncFailure increments attempts', () => {
  const initial: OfflineMutation[] = [
    { clientMutationId: 'a', type: 'SEND_ROOM_CHAT', payload: {}, createdAt: 1, attempts: 0 },
    { clientMutationId: 'b', type: 'SEND_INBOX_MESSAGE', payload: {}, createdAt: 2, attempts: 0 },
  ];

  const afterFail = markSyncFailure(initial, ['b'], 'Network timeout');
  assert.equal(afterFail[1].attempts, 1);
  assert.equal(afterFail[1].lastError, 'Network timeout');

  const remaining = acknowledgeSyncedMutations(afterFail, ['a']);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].clientMutationId, 'b');
});

test('createMutationId produces prefixed unique identifiers', () => {
  const id1 = createMutationId('chat');
  const id2 = createMutationId('chat');
  assert.ok(id1.startsWith('chat_'));
  assert.notEqual(id1, id2);
});
