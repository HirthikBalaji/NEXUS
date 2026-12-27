import type { NoteDTO, SyncConflictDTO } from '@nexus/shared';
import { api, ApiClientError } from './api';
import {
  getLastSyncAt,
  getOrCreateDeviceId,
  offlineDb,
  setLastSyncAt,
  type QueuedSyncOp,
} from './offlineDb';

/**
 * Enqueues an offline mutation while coalescing repeated upsert edits on the same entity
 * so the earliest baseRevision is preserved for conflict detection.
 */
export async function enqueueSyncOperation(op: QueuedSyncOp): Promise<number> {
  await offlineDb.transaction('rw', offlineDb.syncQueue, async () => {
    const existingForEntity = await offlineDb.syncQueue
      .where('entityId')
      .equals(op.entityId)
      .and((item) => item.workspaceId === op.workspaceId)
      .toArray();

    if (op.operation === 'upsert' && existingForEntity.length > 0) {
      const oldestUpsert = existingForEntity.find((e) => e.operation === 'upsert');
      if (oldestUpsert) {
        await offlineDb.syncQueue.put({
          ...oldestUpsert,
          payload: { ...oldestUpsert.payload, ...op.payload },
          clientTimestamp: op.clientTimestamp,
        });
        return;
      }
    }

    await offlineDb.syncQueue.put(op);
  });

  return offlineDb.syncQueue.where('workspaceId').equals(op.workspaceId).count();
}

export async function getPendingSyncCount(workspaceId?: string): Promise<number> {
  if (workspaceId) {
    return offlineDb.syncQueue.where('workspaceId').equals(workspaceId).count();
  }
  return offlineDb.syncQueue.count();
}

export async function flushWorkspaceSyncQueue(workspaceId: string): Promise<{
  synced: boolean;
  conflicts: SyncConflictDTO[];
  notes: NoteDTO[] | null;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: false, conflicts: [], notes: null };
  }

  const queue = await offlineDb.syncQueue
    .where('workspaceId')
    .equals(workspaceId)
    .sortBy('clientTimestamp');

  if (queue.length === 0) {
    return { synced: true, conflicts: [], notes: null };
  }

  const deviceId = await getOrCreateDeviceId();
  const lastSyncAt = await getLastSyncAt(workspaceId);

  try {
    const res = await api.sync.pushAndPull({
      deviceId,
      deviceName: typeof navigator !== 'undefined' ? navigator.platform || 'Browser' : 'Browser',
      workspaceId,
      lastSyncAt,
      operations: queue.map((q) => ({
        clientOpId: q.clientOpId,
        entityType: q.entityType,
        entityId: q.entityId,
        operation: q.operation,
        baseRevision: q.baseRevision,
        payload: q.payload,
        clientTimestamp: q.clientTimestamp,
      })),
    });

    await offlineDb.transaction(
      'rw',
      [offlineDb.syncQueue, offlineDb.notes, offlineDb.folders, offlineDb.tags],
      async () => {
        for (const opId of res.appliedOpIds) {
          await offlineDb.syncQueue.delete(opId);
        }
        // Conflicts stay resolved only via explicit user action; remove rejected/conflicted op from queue after capturing it
        for (const conflict of res.conflicts) {
          await offlineDb.syncQueue.delete(conflict.clientOpId);
        }
        if (res.notes.length > 0) await offlineDb.notes.bulkPut(res.notes);
        if (res.folders.length > 0) await offlineDb.folders.bulkPut(res.folders);
        if (res.tags.length > 0) await offlineDb.tags.bulkPut(res.tags);
      }
    );

    await setLastSyncAt(workspaceId, res.serverTimestamp);
    const allCachedNotes = await offlineDb.notes
      .where('workspaceId')
      .equals(workspaceId)
      .toArray();

    return {
      synced: true,
      conflicts: res.conflicts,
      notes: allCachedNotes,
    };
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 0) {
      return { synced: false, conflicts: [], notes: null };
    }
    throw err;
  }
}
