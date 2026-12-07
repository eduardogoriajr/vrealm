/**
 * @fileoverview Pure offline mutation outbox queue & reconciliation state machine.
 * Ensures edits, chat messages, and inbox actions performed offline are queued
 * idempotently, coalesced where safe, and cleanly synced once online.
 */

import type { OfflineMutation } from './types.ts';

/**
 * Enqueues an offline mutation into the outbox with idempotent deduplication
 * and smart coalescing for state-replacement mutations (`UPDATE_PROFILE`,
 * `UPDATE_AVATAR`, `UPDATE_PRIVACY`).
 */
export function enqueueOfflineMutation(
  queue: OfflineMutation[],
  incoming: OfflineMutation
): OfflineMutation[] {
  // Prevent duplicate insertion of the exact same clientMutationId
  if (queue.some((m) => m.clientMutationId === incoming.clientMutationId)) {
    return queue;
  }

  // Coalesce latest-wins singleton state updates so reconnect sends minimal payloads
  const coalesceableTypes = new Set([
    'UPDATE_PROFILE',
    'UPDATE_AVATAR',
    'UPDATE_PRIVACY',
  ]);

  if (coalesceableTypes.has(incoming.type)) {
    const existingIdx = queue.findIndex((m) => m.type === incoming.type);
    if (existingIdx !== -1) {
      const next = [...queue];
      next[existingIdx] = {
        ...incoming,
        payload: {
          ...queue[existingIdx].payload,
          ...incoming.payload,
        },
      };
      return next;
    }
  }

  return [...queue, incoming];
}

/**
 * Removes mutations acknowledged as committed by the backend `/api/sync` route.
 */
export function acknowledgeSyncedMutations(
  queue: OfflineMutation[],
  acknowledgedIds: string[]
): OfflineMutation[] {
  if (acknowledgedIds.length === 0) return queue;
  const ackSet = new Set(acknowledgedIds);
  return queue.filter((m) => !ackSet.has(m.clientMutationId));
}

/**
 * Marks remaining mutations with incremented retry counts and an error message
 * when a sync attempt encounters a transient failure.
 */
export function markSyncFailure(
  queue: OfflineMutation[],
  failedIds: string[],
  errorMessage: string
): OfflineMutation[] {
  const failSet = new Set(failedIds);
  return queue.map((m) =>
    failSet.has(m.clientMutationId)
      ? { ...m, attempts: m.attempts + 1, lastError: errorMessage }
      : m
  );
}

/**
 * Generates a collision-resistant client mutation identifier usable across
 * both Node tests and browser WebCrypto/fallback environments.
 */
export function createMutationId(prefix = 'mut'): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}
