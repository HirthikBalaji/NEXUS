import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  computeExcerpt,
  extractWikiLinks,
  VERSION_SNAPSHOT_INTERVAL_MS,
  type NoteDTO,
  type NoteLinkRefDTO,
  type NoteSortOption,
  type NoteVersionDTO,
  type NoteView,
} from '@nexus/shared';
import {
  folder,
  note,
  noteLink,
  noteTag,
  noteVersion,
  tag,
  type NexusDb,
} from '../db/index.js';
import { AppError } from '../utils/errors.js';
import { assertWorkspaceAccess } from './workspaceService.js';

function mapNoteRow(
  row: typeof note.$inferSelect,
  tagIds: string[] = [],
  extras?: { outgoingLinks?: NoteLinkRefDTO[]; backlinks?: NoteLinkRefDTO[] }
): NoteDTO {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    folderId: row.folderId,
    creatorId: row.creatorId,
    title: row.title,
    content: row.content,
    excerpt: row.excerpt,
    isPinned: row.isPinned,
    isFavorite: row.isFavorite,
    isArchived: row.isArchived,
    isQuickNote: row.isQuickNote,
    revision: row.revision,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    tagIds,
    ...extras,
  };
}

export async function attachTagsToNotes(
  db: NexusDb,
  rows: (typeof note.$inferSelect)[]
): Promise<NoteDTO[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const tagLinks = await db
    .select({ noteId: noteTag.noteId, tagId: noteTag.tagId })
    .from(noteTag)
    .where(inArray(noteTag.noteId, ids));

  const map = new Map<string, string[]>();
  for (const link of tagLinks) {
    const arr = map.get(link.noteId) ?? [];
    arr.push(link.tagId);
    map.set(link.noteId, arr);
  }
  return rows.map((r) => mapNoteRow(r, map.get(r.id) ?? []));
}

export async function syncNoteFts(
  d1: D1Database,
  db: NexusDb,
  noteRow: typeof note.$inferSelect
): Promise<void> {
  await d1.prepare('DELETE FROM note_fts WHERE note_id = ?').bind(noteRow.id).run();
  if (noteRow.deletedAt !== null) return;

  const tagRows = await db
    .select({ name: tag.name })
    .from(noteTag)
    .innerJoin(tag, eq(noteTag.tagId, tag.id))
    .where(eq(noteTag.noteId, noteRow.id));

  const tagsText = tagRows.map((t) => t.name).join(' ');
  await d1
    .prepare(
      'INSERT INTO note_fts (note_id, workspace_id, title, content, tags_text) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(noteRow.id, noteRow.workspaceId, noteRow.title, noteRow.content, tagsText)
    .run();
}

export async function syncNoteWikiLinks(
  d1: D1Database,
  db: NexusDb,
  noteRow: typeof note.$inferSelect
): Promise<void> {
  await db.delete(noteLink).where(eq(noteLink.sourceNoteId, noteRow.id));

  if (noteRow.deletedAt !== null) {
    // Unlink incoming links pointing to this trashed note without deleting their reference titles
    await db
      .update(noteLink)
      .set({ targetNoteId: null })
      .where(
        and(
          eq(noteLink.workspaceId, noteRow.workspaceId),
          eq(noteLink.targetNoteId, noteRow.id)
        )
      );
    return;
  }

  const now = Date.now();
  const extracted = extractWikiLinks(noteRow.content);

  if (extracted.length > 0) {
    const candidates = await db
      .select({ id: note.id, title: note.title })
      .from(note)
      .where(and(eq(note.workspaceId, noteRow.workspaceId), isNull(note.deletedAt)));

    const byLower = new Map<string, string>();
    for (const c of candidates) {
      byLower.set(c.title.trim().toLowerCase(), c.id);
    }

    for (const link of extracted) {
      const targetId = byLower.get(link.targetTitle.toLowerCase()) ?? null;
      await db.insert(noteLink).values({
        id: crypto.randomUUID(),
        workspaceId: noteRow.workspaceId,
        sourceNoteId: noteRow.id,
        targetNoteId: targetId,
        targetTitle: link.targetTitle,
        createdAt: now,
      });
    }
  }

  // Auto-resolve any unresolved links across this workspace matching this note's title
  const cleanTitle = noteRow.title.trim();
  if (cleanTitle) {
    await d1
      .prepare(
        `UPDATE note_link
         SET target_note_id = ?
         WHERE workspace_id = ?
           AND target_note_id IS NULL
           AND LOWER(target_title) = LOWER(?)`
      )
      .bind(noteRow.id, noteRow.workspaceId, cleanTitle)
      .run();
  }
}

async function assertValidFolderInWorkspace(
  db: NexusDb,
  workspaceId: string,
  folderId: string | null | undefined
) {
  if (!folderId) return;
  const rows = await db
    .select()
    .from(folder)
    .where(
      and(
        eq(folder.id, folderId),
        eq(folder.workspaceId, workspaceId),
        isNull(folder.deletedAt)
      )
    )
    .limit(1);
  if (!rows[0]) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Folder does not exist in this workspace'
    );
  }
}

async function assertValidTagsInWorkspace(
  db: NexusDb,
  workspaceId: string,
  tagIds: string[]
): Promise<string[]> {
  const unique = Array.from(new Set(tagIds));
  if (unique.length === 0) return [];
  const validRows = await db
    .select({ id: tag.id })
    .from(tag)
    .where(and(eq(tag.workspaceId, workspaceId), inArray(tag.id, unique)));
  if (validRows.length !== unique.length) {
    throw new AppError(400, 'VALIDATION_ERROR', 'One or more tags do not belong to this workspace');
  }
  return unique;
}

export async function listNotes(
  db: NexusDb,
  userId: string,
  params: {
    workspaceId: string;
    view?: NoteView;
    folderId?: string;
    tagId?: string;
    sort?: NoteSortOption;
  }
): Promise<NoteDTO[]> {
  await assertWorkspaceAccess(db, userId, params.workspaceId, 'viewer');

  const conditions = [eq(note.workspaceId, params.workspaceId)];
  if (params.view === 'trash') {
    conditions.push(sql`${note.deletedAt} IS NOT NULL`);
  } else if (params.view === 'archived') {
    conditions.push(isNull(note.deletedAt), eq(note.isArchived, true));
  } else if (params.view) {
    conditions.push(isNull(note.deletedAt), eq(note.isArchived, false));
    if (params.view === 'quick') conditions.push(eq(note.isQuickNote, true));
    if (params.view === 'favorites') conditions.push(eq(note.isFavorite, true));
  }

  if (params.folderId) {
    conditions.push(eq(note.folderId, params.folderId));
  }

  let rows = await db
    .select()
    .from(note)
    .where(and(...conditions))
    .orderBy(desc(note.isPinned), desc(note.updatedAt));

  if (params.tagId) {
    const taggedRows = await db
      .select({ noteId: noteTag.noteId })
      .from(noteTag)
      .where(eq(noteTag.tagId, params.tagId));
    const allowedIds = new Set(taggedRows.map((r) => r.noteId));
    rows = rows.filter((r) => allowedIds.has(r.id));
  }

  if (params.sort === 'title') {
    rows.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || a.title.localeCompare(b.title));
  } else if (params.sort === 'created') {
    rows.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt - a.createdAt);
  }

  return attachTagsToNotes(db, rows);
}

export async function getNoteWithLinks(
  db: NexusDb,
  userId: string,
  noteId: string
): Promise<NoteDTO> {
  const rows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const row = rows[0];
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, row.workspaceId, 'viewer');

  const [withTags] = await attachTagsToNotes(db, [row]);
  const outgoingRows = await db
    .select({
      targetNoteId: noteLink.targetNoteId,
      targetTitle: noteLink.targetTitle,
      resolvedTitle: note.title,
      excerpt: note.excerpt,
    })
    .from(noteLink)
    .leftJoin(note, eq(noteLink.targetNoteId, note.id))
    .where(eq(noteLink.sourceNoteId, row.id));

  const backlinkRows = await db
    .select({
      sourceNoteId: note.id,
      title: note.title,
      excerpt: note.excerpt,
    })
    .from(noteLink)
    .innerJoin(note, eq(noteLink.sourceNoteId, note.id))
    .where(
      and(
        eq(noteLink.workspaceId, row.workspaceId),
        eq(noteLink.targetNoteId, row.id),
        isNull(note.deletedAt)
      )
    );

  return {
    ...withTags!,
    outgoingLinks: outgoingRows.map((o) => ({
      id: o.targetNoteId ?? `unresolved:${o.targetTitle}`,
      title: o.resolvedTitle ?? o.targetTitle,
      targetTitle: o.targetTitle,
      resolved: Boolean(o.targetNoteId),
      excerpt: o.excerpt ?? undefined,
    })),
    backlinks: backlinkRows.map((b) => ({
      id: b.sourceNoteId,
      title: b.title,
      targetTitle: row.title,
      resolved: true,
      excerpt: b.excerpt,
    })),
  };
}

export async function createNote(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  input: {
    id?: string;
    workspaceId: string;
    folderId?: string | null;
    title: string;
    content: string;
    isPinned?: boolean;
    isFavorite?: boolean;
    isQuickNote?: boolean;
    tagIds?: string[];
  }
): Promise<NoteDTO> {
  await assertWorkspaceAccess(db, userId, input.workspaceId, 'editor');
  await assertValidFolderInWorkspace(db, input.workspaceId, input.folderId);
  const validTagIds = await assertValidTagsInWorkspace(db, input.workspaceId, input.tagIds ?? []);

  const now = Date.now();
  const noteId = input.id ?? crypto.randomUUID();
  const cleanTitle = input.title.trim() || 'Untitled';
  const excerpt = computeExcerpt(input.content);

  const inserted: typeof note.$inferInsert = {
    id: noteId,
    workspaceId: input.workspaceId,
    folderId: input.folderId ?? null,
    creatorId: userId,
    title: cleanTitle,
    content: input.content,
    excerpt,
    isPinned: Boolean(input.isPinned),
    isFavorite: Boolean(input.isFavorite),
    isArchived: false,
    isQuickNote: Boolean(input.isQuickNote),
    revision: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.insert(note).values(inserted);

  for (const tagId of validTagIds) {
    await db.insert(noteTag).values({ noteId, tagId, createdAt: now });
  }

  await db.insert(noteVersion).values({
    id: crypto.randomUUID(),
    noteId,
    workspaceId: input.workspaceId,
    editorId: userId,
    revision: 1,
    title: cleanTitle,
    content: input.content,
    changeSummary: 'Created note',
    createdAt: now,
  });

  const savedRow = { ...inserted, deletedAt: null } as typeof note.$inferSelect;
  await syncNoteWikiLinks(d1, db, savedRow);
  await syncNoteFts(d1, db, savedRow);

  return mapNoteRow(savedRow, validTagIds);
}

export async function updateNote(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  noteId: string,
  patch: {
    title?: string;
    content?: string;
    folderId?: string | null;
    isPinned?: boolean;
    isFavorite?: boolean;
    isArchived?: boolean;
    isQuickNote?: boolean;
    tagIds?: string[];
    expectedRevision?: number;
  }
): Promise<NoteDTO> {
  const existingRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }

  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  if (patch.expectedRevision !== undefined && existing.revision !== patch.expectedRevision) {
    const [serverNote] = await attachTagsToNotes(db, [existing]);
    throw new AppError(409, 'CONFLICT', 'Note has a newer revision on the server', {
      serverNote,
    });
  }

  if (patch.folderId !== undefined) {
    await assertValidFolderInWorkspace(db, existing.workspaceId, patch.folderId);
  }

  let nextTagIds: string[] | undefined;
  if (patch.tagIds !== undefined) {
    nextTagIds = await assertValidTagsInWorkspace(db, existing.workspaceId, patch.tagIds);
  }

  const now = Date.now();
  const nextTitle = patch.title !== undefined ? patch.title.trim() || 'Untitled' : existing.title;
  const nextContent = patch.content !== undefined ? patch.content : existing.content;
  const nextExcerpt = patch.content !== undefined ? computeExcerpt(nextContent) : existing.excerpt;
  const nextRevision = existing.revision + 1;

  const updatedValues = {
    title: nextTitle,
    content: nextContent,
    excerpt: nextExcerpt,
    folderId: patch.folderId !== undefined ? patch.folderId : existing.folderId,
    isPinned: patch.isPinned !== undefined ? patch.isPinned : existing.isPinned,
    isFavorite: patch.isFavorite !== undefined ? patch.isFavorite : existing.isFavorite,
    isArchived: patch.isArchived !== undefined ? patch.isArchived : existing.isArchived,
    isQuickNote: patch.isQuickNote !== undefined ? patch.isQuickNote : existing.isQuickNote,
    revision: nextRevision,
    updatedAt: now,
  };

  await db.update(note).set(updatedValues).where(eq(note.id, noteId));

  if (nextTagIds !== undefined) {
    await db.delete(noteTag).where(eq(noteTag.noteId, noteId));
    for (const tagId of nextTagIds) {
      await db.insert(noteTag).values({ noteId, tagId, createdAt: now });
    }
  }

  // Periodic version snapshot without spamming D1 on every keystroke
  if (nextTitle !== existing.title || nextContent !== existing.content) {
    const latest = await db
      .select()
      .from(noteVersion)
      .where(eq(noteVersion.noteId, noteId))
      .orderBy(desc(noteVersion.createdAt))
      .limit(1);

    const lastVer = latest[0];
    const elapsed = lastVer ? now - lastVer.createdAt : VERSION_SNAPSHOT_INTERVAL_MS + 1;
    const sizeDelta = Math.abs(nextContent.length - (lastVer?.content.length ?? 0));
    if (!lastVer || elapsed >= VERSION_SNAPSHOT_INTERVAL_MS || (elapsed >= 30_000 && sizeDelta >= 120)) {
      await db.insert(noteVersion).values({
        id: crypto.randomUUID(),
        noteId,
        workspaceId: existing.workspaceId,
        editorId: userId,
        revision: nextRevision,
        title: nextTitle,
        content: nextContent,
        changeSummary: nextTitle !== existing.title ? `Renamed to "${nextTitle}"` : 'Edited note',
        createdAt: now,
      });
    }
  }

  const nextRow: typeof note.$inferSelect = {
    ...existing,
    ...updatedValues,
  };

  if (
    patch.title !== undefined ||
    patch.content !== undefined ||
    patch.tagIds !== undefined
  ) {
    await syncNoteWikiLinks(d1, db, nextRow);
    await syncNoteFts(d1, db, nextRow);
  }

  const [dto] = await attachTagsToNotes(db, [nextRow]);
  return dto!;
}

export async function deleteNote(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  noteId: string,
  permanent: boolean
): Promise<void> {
  const existingRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  if (permanent || existing.deletedAt !== null) {
    await d1.prepare('DELETE FROM note_fts WHERE note_id = ?').bind(noteId).run();
    await db.delete(note).where(eq(note.id, noteId));
    return;
  }

  const now = Date.now();
  await db
    .update(note)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(note.id, noteId));

  const trashedRow = { ...existing, deletedAt: now, updatedAt: now };
  await syncNoteWikiLinks(d1, db, trashedRow);
  await syncNoteFts(d1, db, trashedRow);
}

export async function restoreNote(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  noteId: string
): Promise<NoteDTO> {
  const existingRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  const now = Date.now();
  const nextRevision = existing.revision + 1;
  await db
    .update(note)
    .set({
      deletedAt: null,
      isArchived: false,
      revision: nextRevision,
      updatedAt: now,
    })
    .where(eq(note.id, noteId));

  const restoredRow: typeof note.$inferSelect = {
    ...existing,
    deletedAt: null,
    isArchived: false,
    revision: nextRevision,
    updatedAt: now,
  };
  await syncNoteWikiLinks(d1, db, restoredRow);
  await syncNoteFts(d1, db, restoredRow);

  const [dto] = await attachTagsToNotes(db, [restoredRow]);
  return dto!;
}

export async function duplicateNote(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  noteId: string
): Promise<NoteDTO> {
  const existingRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  const [withTags] = await attachTagsToNotes(db, [existing]);
  return createNote(d1, db, userId, {
    workspaceId: existing.workspaceId,
    folderId: existing.folderId,
    title: `${existing.title || 'Untitled'} (Copy)`,
    content: existing.content,
    isPinned: false,
    isFavorite: existing.isFavorite,
    isQuickNote: existing.isQuickNote,
    tagIds: withTags?.tagIds ?? [],
  });
}

export async function listNoteVersions(
  db: NexusDb,
  userId: string,
  noteId: string
): Promise<NoteVersionDTO[]> {
  const existingRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'viewer');

  return db
    .select()
    .from(noteVersion)
    .where(eq(noteVersion.noteId, noteId))
    .orderBy(desc(noteVersion.createdAt))
    .limit(40);
}

export async function createManualNoteVersion(
  db: NexusDb,
  userId: string,
  noteId: string,
  changeSummary = 'Manual snapshot'
): Promise<NoteVersionDTO> {
  const existingRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  const ver: NoteVersionDTO = {
    id: crypto.randomUUID(),
    noteId: existing.id,
    workspaceId: existing.workspaceId,
    editorId: userId,
    revision: existing.revision,
    title: existing.title,
    content: existing.content,
    changeSummary,
    createdAt: Date.now(),
  };
  await db.insert(noteVersion).values(ver);
  return ver;
}

export async function restoreNoteVersion(
  d1: D1Database,
  db: NexusDb,
  userId: string,
  noteId: string,
  versionId: string
): Promise<NoteDTO> {
  const existingRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');

  const verRows = await db
    .select()
    .from(noteVersion)
    .where(and(eq(noteVersion.id, versionId), eq(noteVersion.noteId, noteId)))
    .limit(1);

  const ver = verRows[0];
  if (!ver) {
    throw new AppError(404, 'NOT_FOUND', 'Note version not found');
  }

  await createManualNoteVersion(db, userId, noteId, `Before restoring v${ver.revision}`);
  const updated = await updateNote(d1, db, userId, noteId, {
    title: ver.title,
    content: ver.content,
  });
  await createManualNoteVersion(db, userId, noteId, `Restored from v${ver.revision}`);
  return updated;
}
