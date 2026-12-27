import Dexie, { type Table } from 'dexie';
import type { FolderDTO, NoteDTO, TagDTO, WorkspaceDTO } from '@nexus/shared';

export interface QueuedSyncOp {
  clientOpId: string;
  workspaceId: string;
  entityType: 'note' | 'folder' | 'tag';
  entityId: string;
  operation: 'upsert' | 'delete' | 'restore';
  baseRevision: number | null;
  payload: Record<string, unknown>;
  clientTimestamp: number;
}

export interface LocalAttachmentRecord {
  id: string;
  workspaceId: string;
  noteId: string | null;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  createdAt: number;
}

export interface MetaEntry {
  key: string;
  value: string | number;
}

class NexusOfflineDatabase extends Dexie {
  workspaces!: Table<WorkspaceDTO, string>;
  folders!: Table<FolderDTO, string>;
  notes!: Table<NoteDTO, string>;
  tags!: Table<TagDTO, string>;
  syncQueue!: Table<QueuedSyncOp, string>;
  attachments!: Table<LocalAttachmentRecord, string>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('nexus-offline-db');
    this.version(1).stores({
      workspaces: 'id, ownerId',
      folders: 'id, workspaceId, parentId',
      notes: 'id, workspaceId, folderId, updatedAt, deletedAt',
      tags: 'id, workspaceId',
      syncQueue: 'clientOpId, workspaceId, entityId, clientTimestamp',
      attachments: 'id, workspaceId, noteId',
      meta: 'key',
    });
  }
}

export const offlineDb = new NexusOfflineDatabase();

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await offlineDb.meta.get('deviceId');
  if (existing && typeof existing.value === 'string') {
    return existing.value;
  }
  const id = crypto.randomUUID();
  await offlineDb.meta.put({ key: 'deviceId', value: id });
  return id;
}

export async function getLastSyncAt(workspaceId: string): Promise<number> {
  const entry = await offlineDb.meta.get(`lastSyncAt:${workspaceId}`);
  return typeof entry?.value === 'number' ? entry.value : 0;
}

export async function setLastSyncAt(workspaceId: string, ts: number): Promise<void> {
  await offlineDb.meta.put({ key: `lastSyncAt:${workspaceId}`, value: ts });
}

export async function clearOfflineCache(): Promise<void> {
  await offlineDb.transaction(
    'rw',
    [offlineDb.workspaces, offlineDb.folders, offlineDb.notes, offlineDb.tags, offlineDb.syncQueue],
    async () => {
      await offlineDb.workspaces.clear();
      await offlineDb.folders.clear();
      await offlineDb.notes.clear();
      await offlineDb.tags.clear();
      await offlineDb.syncQueue.clear();
    }
  );
}
