import { and, asc, eq, isNull } from 'drizzle-orm';
import type { FolderDTO } from '@nexus/shared';
import { folder, note, type NexusDb } from '../db/index.js';
import { AppError } from '../utils/errors.js';
import { assertWorkspaceAccess } from './workspaceService.js';

export async function listFolders(
  db: NexusDb,
  userId: string,
  workspaceId: string
): Promise<FolderDTO[]> {
  await assertWorkspaceAccess(db, userId, workspaceId, 'viewer');
  return db
    .select()
    .from(folder)
    .where(and(eq(folder.workspaceId, workspaceId), isNull(folder.deletedAt)))
    .orderBy(asc(folder.sortOrder), asc(folder.name));
}

async function validateParentInWorkspace(
  db: NexusDb,
  workspaceId: string,
  parentId: string | null | undefined,
  selfFolderId?: string
): Promise<void> {
  if (!parentId) return;
  if (selfFolderId && parentId === selfFolderId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A folder cannot be its own parent');
  }

  const allWsFolders = await db
    .select()
    .from(folder)
    .where(and(eq(folder.workspaceId, workspaceId), isNull(folder.deletedAt)));

  const byId = new Map(allWsFolders.map((f) => [f.id, f]));
  if (!byId.has(parentId)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Parent folder must exist in the same workspace'
    );
  }

  // Prevent cycles when moving an existing folder under one of its descendants
  if (selfFolderId) {
    let cursor: string | null = parentId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === selfFolderId) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Cannot move a folder inside one of its descendants'
        );
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
      cursor = byId.get(cursor)?.parentId ?? null;
    }
  }
}

export async function createFolder(
  db: NexusDb,
  userId: string,
  input: {
    id?: string;
    workspaceId: string;
    name: string;
    parentId?: string | null;
    sortOrder?: number;
  }
): Promise<FolderDTO> {
  await assertWorkspaceAccess(db, userId, input.workspaceId, 'editor');
  await validateParentInWorkspace(db, input.workspaceId, input.parentId);

  const now = Date.now();
  const row: FolderDTO = {
    id: input.id ?? crypto.randomUUID(),
    workspaceId: input.workspaceId,
    parentId: input.parentId ?? null,
    name: input.name.trim(),
    sortOrder: input.sortOrder ?? 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.insert(folder).values(row);
  return row;
}

export async function updateFolder(
  db: NexusDb,
  userId: string,
  folderId: string,
  patch: {
    name?: string;
    parentId?: string | null;
    sortOrder?: number;
  }
): Promise<FolderDTO> {
  const rows = await db
    .select()
    .from(folder)
    .where(and(eq(folder.id, folderId), isNull(folder.deletedAt)))
    .limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Folder not found');
  }

  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  if (patch.parentId !== undefined) {
    await validateParentInWorkspace(db, existing.workspaceId, patch.parentId, folderId);
  }

  const now = Date.now();
  const updated: FolderDTO = {
    ...existing,
    name: patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
    parentId: patch.parentId !== undefined ? patch.parentId : existing.parentId,
    sortOrder: patch.sortOrder !== undefined ? patch.sortOrder : existing.sortOrder,
    updatedAt: now,
  };

  await db
    .update(folder)
    .set({
      name: updated.name,
      parentId: updated.parentId,
      sortOrder: updated.sortOrder,
      updatedAt: updated.updatedAt,
    })
    .where(eq(folder.id, folderId));

  return updated;
}

export async function deleteFolder(
  db: NexusDb,
  userId: string,
  folderId: string
): Promise<void> {
  const rows = await db
    .select()
    .from(folder)
    .where(and(eq(folder.id, folderId), isNull(folder.deletedAt)))
    .limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Folder not found');
  }

  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');
  const now = Date.now();

  // Safely reparent child folders and notes to the parent folder (or root)
  await db
    .update(folder)
    .set({ parentId: existing.parentId, updatedAt: now })
    .where(and(eq(folder.workspaceId, existing.workspaceId), eq(folder.parentId, folderId)));

  await db
    .update(note)
    .set({ folderId: existing.parentId, updatedAt: now })
    .where(and(eq(note.workspaceId, existing.workspaceId), eq(note.folderId, folderId)));

  await db.delete(folder).where(eq(folder.id, folderId));
}
