import { Hono } from 'hono';
import { and, eq, gt } from 'drizzle-orm';
import {
  idSchema,
  syncBatchSchema,
  type SyncConflictDTO,
  type SyncResponseDTO,
} from '@nexus/shared';
import type { AppEnv } from '../env.js';
import {
  device,
  folder,
  note,
  syncOperation,
  tag,
} from '../db/index.js';
import { requireAuth, type AuthVariables } from '../middleware/auth.js';
import {
  attachTagsToNotes,
  createNote,
  deleteNote,
  restoreNote,
  updateNote,
} from '../services/noteService.js';
import { createFolder, deleteFolder, updateFolder } from '../services/folderService.js';
import { createTag, deleteTag, updateTag } from '../services/tagService.js';
import { assertWorkspaceAccess } from '../services/workspaceService.js';
import { AppError } from '../utils/errors.js';

export const syncRoutes = new Hono<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}>();

syncRoutes.use('*', requireAuth);

syncRoutes.get('/status', async (c) => {
  const workspaceId = idSchema.parse(c.req.query('workspaceId'));
  const db = c.get('db');
  const user = c.get('user');
  await assertWorkspaceAccess(db, user.id, workspaceId, 'viewer');

  return c.json({
    ok: true,
    serverTimestamp: Date.now(),
  });
});

syncRoutes.post('/', async (c) => {
  const body = syncBatchSchema.parse(await c.req.json());
  const db = c.get('db');
  const user = c.get('user');

  const minRole = body.operations.length > 0 ? 'editor' : 'viewer';
  await assertWorkspaceAccess(db, user.id, body.workspaceId, minRole);

  const now = Date.now();
  const scopedDeviceId = `${user.id}:${body.deviceId}`;
  // Register / touch device scoped per user so shared browsers never collide on device.id
  const existingDevice = await db
    .select()
    .from(device)
    .where(and(eq(device.id, scopedDeviceId), eq(device.userId, user.id)))
    .limit(1);

  if (existingDevice[0]) {
    await db
      .update(device)
      .set({ name: body.deviceName, lastSeenAt: now })
      .where(eq(device.id, scopedDeviceId));
  } else {
    await db.insert(device).values({
      id: scopedDeviceId,
      userId: user.id,
      name: body.deviceName,
      platform: 'web',
      lastSeenAt: now,
      createdAt: now,
    });
  }

  const appliedOpIds: string[] = [];
  const conflicts: SyncConflictDTO[] = [];

  for (const op of body.operations) {
    const existingOp = await db
      .select()
      .from(syncOperation)
      .where(
        and(
          eq(syncOperation.userId, user.id),
          eq(syncOperation.clientOpId, op.clientOpId)
        )
      )
      .limit(1);

    if (existingOp[0]) {
      appliedOpIds.push(op.clientOpId);
      continue;
    }

    let opStatus: 'applied' | 'conflict' | 'rejected' = 'applied';

    try {
      if (op.entityType === 'note') {
        const existingRows = await db
          .select()
          .from(note)
          .where(eq(note.id, op.entityId))
          .limit(1);
        const existing = existingRows[0];

        if (existing && existing.workspaceId !== body.workspaceId) {
          throw new AppError(403, 'FORBIDDEN', 'Cross-workspace sync operation rejected');
        }

        if (op.operation === 'upsert') {
          if (!existing) {
            await createNote(c.env.DB, db, user.id, {
              id: op.entityId,
              workspaceId: body.workspaceId,
              folderId: (op.payload.folderId as string | null | undefined) ?? null,
              title: typeof op.payload.title === 'string' ? op.payload.title : 'Untitled',
              content: typeof op.payload.content === 'string' ? op.payload.content : '',
              isPinned: Boolean(op.payload.isPinned),
              isFavorite: Boolean(op.payload.isFavorite),
              isQuickNote: Boolean(op.payload.isQuickNote),
              tagIds: Array.isArray(op.payload.tagIds)
                ? (op.payload.tagIds as string[])
                : undefined,
            });
          } else {
            await updateNote(c.env.DB, db, user.id, op.entityId, {
              title: typeof op.payload.title === 'string' ? op.payload.title : undefined,
              content: typeof op.payload.content === 'string' ? op.payload.content : undefined,
              folderId:
                op.payload.folderId !== undefined
                  ? (op.payload.folderId as string | null)
                  : undefined,
              isPinned:
                typeof op.payload.isPinned === 'boolean' ? op.payload.isPinned : undefined,
              isFavorite:
                typeof op.payload.isFavorite === 'boolean' ? op.payload.isFavorite : undefined,
              isArchived:
                typeof op.payload.isArchived === 'boolean' ? op.payload.isArchived : undefined,
              isQuickNote:
                typeof op.payload.isQuickNote === 'boolean' ? op.payload.isQuickNote : undefined,
              tagIds: Array.isArray(op.payload.tagIds)
                ? (op.payload.tagIds as string[])
                : undefined,
              expectedRevision:
                typeof op.baseRevision === 'number' && op.baseRevision > 0
                  ? op.baseRevision
                  : undefined,
            });
          }
        } else if (op.operation === 'delete' && existing) {
          await deleteNote(
            c.env.DB,
            db,
            user.id,
            op.entityId,
            Boolean(op.payload.permanent)
          );
        } else if (op.operation === 'restore' && existing) {
          await restoreNote(c.env.DB, db, user.id, op.entityId);
        }
      } else if (op.entityType === 'folder') {
        if (op.operation === 'upsert') {
          const existing = await db
            .select()
            .from(folder)
            .where(eq(folder.id, op.entityId))
            .limit(1);
          if (!existing[0]) {
            await createFolder(db, user.id, {
              id: op.entityId,
              workspaceId: body.workspaceId,
              name: typeof op.payload.name === 'string' ? op.payload.name : 'New Folder',
              parentId: (op.payload.parentId as string | null | undefined) ?? null,
            });
          } else {
            await updateFolder(db, user.id, op.entityId, {
              name: typeof op.payload.name === 'string' ? op.payload.name : undefined,
              parentId:
                op.payload.parentId !== undefined
                  ? (op.payload.parentId as string | null)
                  : undefined,
            });
          }
        } else if (op.operation === 'delete') {
          await deleteFolder(db, user.id, op.entityId);
        }
      } else if (op.entityType === 'tag') {
        if (op.operation === 'upsert') {
          const existing = await db
            .select()
            .from(tag)
            .where(eq(tag.id, op.entityId))
            .limit(1);
          if (!existing[0]) {
            await createTag(db, user.id, {
              id: op.entityId,
              workspaceId: body.workspaceId,
              name: typeof op.payload.name === 'string' ? op.payload.name : 'tag',
              color: typeof op.payload.color === 'string' ? op.payload.color : '#5B8DEF',
            });
          } else {
            await updateTag(c.env.DB, db, user.id, op.entityId, {
              name: typeof op.payload.name === 'string' ? op.payload.name : undefined,
              color: typeof op.payload.color === 'string' ? op.payload.color : undefined,
            });
          }
        } else if (op.operation === 'delete') {
          await deleteTag(c.env.DB, db, user.id, op.entityId);
        }
      }

      appliedOpIds.push(op.clientOpId);
    } catch (err) {
      if (err instanceof AppError && err.code === 'CONFLICT') {
        opStatus = 'conflict';
        const serverNote = (err.details as { serverNote?: SyncConflictDTO['serverRecord'] } | undefined)
          ?.serverNote;
        conflicts.push({
          clientOpId: op.clientOpId,
          entityType: op.entityType,
          entityId: op.entityId,
          reason: err.message,
          serverRecord: serverNote ?? null,
        });
      } else {
        opStatus = 'rejected';
        conflicts.push({
          clientOpId: op.clientOpId,
          entityType: op.entityType,
          entityId: op.entityId,
          reason: err instanceof Error ? err.message : 'Sync operation rejected',
        });
      }
    }

    await db.insert(syncOperation).values({
      id: crypto.randomUUID(),
      userId: user.id,
      workspaceId: body.workspaceId,
      deviceId: scopedDeviceId,
      entityType: op.entityType,
      entityId: op.entityId,
      operation: op.operation,
      baseRevision: op.baseRevision ?? null,
      status: opStatus,
      clientOpId: op.clientOpId,
      payloadJson: JSON.stringify(op.payload),
      createdAt: now,
    });
  }

  const since = body.lastSyncAt ?? 0;
  const noteRows = await db
    .select()
    .from(note)
    .where(
      since > 0
        ? and(eq(note.workspaceId, body.workspaceId), gt(note.updatedAt, since))
        : eq(note.workspaceId, body.workspaceId)
    );
  const folderRows = await db
    .select()
    .from(folder)
    .where(
      since > 0
        ? and(eq(folder.workspaceId, body.workspaceId), gt(folder.updatedAt, since))
        : eq(folder.workspaceId, body.workspaceId)
    );
  const tagRows = await db
    .select()
    .from(tag)
    .where(
      since > 0
        ? and(eq(tag.workspaceId, body.workspaceId), gt(tag.updatedAt, since))
        : eq(tag.workspaceId, body.workspaceId)
    );

  const hydratedNotes = await attachTagsToNotes(db, noteRows);

  const response: SyncResponseDTO = {
    appliedOpIds,
    conflicts,
    serverTimestamp: Date.now(),
    notes: hydratedNotes,
    folders: folderRows,
    tags: tagRows,
  };

  return c.json(response);
});
