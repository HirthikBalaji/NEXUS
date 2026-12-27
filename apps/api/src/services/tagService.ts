import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { TagDTO } from '@nexus/shared';
import { note, noteTag, tag, type NexusDb } from '../db/index.js';
import { AppError } from '../utils/errors.js';
import { syncNoteFts } from './noteService.js';
import { assertWorkspaceAccess } from './workspaceService.js';

export async function listTags(
  db: NexusDb,
  userId: string,
  workspaceId: string
): Promise<TagDTO[]> {
  await assertWorkspaceAccess(db, userId, workspaceId, 'viewer');

  const tagRows = await db
    .select()
    .from(tag)
    .where(eq(tag.workspaceId, workspaceId))
    .orderBy(asc(tag.name));

  const countRows = await db
    .select({
      tagId: noteTag.tagId,
      count: sql<number>`count(*)`,
    })
    .from(noteTag)
    .innerJoin(note, eq(noteTag.noteId, note.id))
    .where(and(eq(note.workspaceId, workspaceId), isNull(note.deletedAt)))
    .groupBy(noteTag.tagId);

  const counts = new Map(countRows.map((r) => [r.tagId, Number(r.count)]));
  return tagRows.map((t) => ({
    ...t,
    noteCount: counts.get(t.id) ?? 0,
  }));
}

export async function createTag(
  db: NexusDb,
  userId: string,
  input: { id?: string; workspaceId: string; name: string; color: string }
): Promise<TagDTO> {
  await assertWorkspaceAccess(db, userId, input.workspaceId, 'editor');
  const cleanName = input.name.trim().replace(/^#/, '');
  if (!cleanName) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Tag name cannot be empty');
  }

  const existingRows = await db
    .select()
    .from(tag)
    .where(
      and(
        eq(tag.workspaceId, input.workspaceId),
        sql`LOWER(${tag.name}) = LOWER(${cleanName})`
      )
    )
    .limit(1);

  if (existingRows[0]) {
    return existingRows[0];
  }

  const now = Date.now();
  const created: TagDTO = {
    id: input.id ?? crypto.randomUUID(),
    workspaceId: input.workspaceId,
    name: cleanName,
    color: input.color,
    noteCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(tag).values({
    id: created.id,
    workspaceId: created.workspaceId,
    name: created.name,
    color: created.color,
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
  });

  return created;
}

export async function updateTag(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  tagId: string,
  patch: { name?: string; color?: string }
): Promise<TagDTO> {
  const rows = await db.select().from(tag).where(eq(tag.id, tagId)).limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Tag not found');
  }

  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  const nextName =
    patch.name !== undefined ? patch.name.trim().replace(/^#/, '') || existing.name : existing.name;
  const nextColor = patch.color ?? existing.color;
  const now = Date.now();

  await db
    .update(tag)
    .set({ name: nextName, color: nextColor, updatedAt: now })
    .where(eq(tag.id, tagId));

  if (nextName !== existing.name) {
    const affectedNotes = await db
      .select({ n: note })
      .from(noteTag)
      .innerJoin(note, eq(noteTag.noteId, note.id))
      .where(eq(noteTag.tagId, tagId));
    for (const row of affectedNotes) {
      await syncNoteFts(d1, db, row.n);
    }
  }

  return {
    ...existing,
    name: nextName,
    color: nextColor,
    updatedAt: now,
  };
}

export async function deleteTag(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  tagId: string
): Promise<void> {
  const rows = await db.select().from(tag).where(eq(tag.id, tagId)).limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Tag not found');
  }
  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  const affectedNotes = await db
    .select({ n: note })
    .from(noteTag)
    .innerJoin(note, eq(noteTag.noteId, note.id))
    .where(eq(noteTag.tagId, tagId));

  await db.delete(tag).where(eq(tag.id, tagId));

  for (const row of affectedNotes) {
    await syncNoteFts(d1, db, row.n);
  }
}
