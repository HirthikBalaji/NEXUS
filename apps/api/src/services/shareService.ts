import { and, desc, eq, isNull } from 'drizzle-orm';
import {
  computeExcerpt,
  type NoteShareDTO,
  type SharePermission,
} from '@nexus/shared';
import { note, noteShare, noteVersion, type NexusDb } from '../db/index.js';
import { AppError } from '../utils/errors.js';
import { syncNoteFts, syncNoteWikiLinks } from './noteService.js';
import { assertWorkspaceAccess } from './workspaceService.js';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hashShareToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(token)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function listNoteShares(
  db: NexusDb,
  userId: string,
  noteId: string
): Promise<NoteShareDTO[]> {
  const noteRows = await db.select().from(note).where(eq(note.id, noteId)).limit(1);
  const existingNote = noteRows[0];
  if (!existingNote) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, existingNote.workspaceId, 'viewer');

  const rows = await db
    .select({
      id: noteShare.id,
      noteId: noteShare.noteId,
      permission: noteShare.permission,
      expiresAt: noteShare.expiresAt,
      revokedAt: noteShare.revokedAt,
      createdAt: noteShare.createdAt,
    })
    .from(noteShare)
    .where(eq(noteShare.noteId, noteId))
    .orderBy(desc(noteShare.createdAt));

  return rows;
}

export async function createNoteShare(
  db: NexusDb,
  userId: string,
  noteId: string,
  input: { permission: SharePermission; expiresInHours?: number | null }
): Promise<{ share: NoteShareDTO; token: string }> {
  const noteRows = await db
    .select()
    .from(note)
    .where(and(eq(note.id, noteId), isNull(note.deletedAt)))
    .limit(1);
  const existingNote = noteRows[0];
  if (!existingNote) {
    throw new AppError(404, 'NOT_FOUND', 'Note not found');
  }
  await assertWorkspaceAccess(db, userId, existingNote.workspaceId, 'editor');

  const rawBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = toBase64Url(rawBytes);
  const tokenHash = await hashShareToken(token);
  const now = Date.now();
  const expiresAt =
    input.expiresInHours && input.expiresInHours > 0
      ? now + input.expiresInHours * 3600_000
      : null;

  const id = crypto.randomUUID();
  await db.insert(noteShare).values({
    id,
    noteId: existingNote.id,
    workspaceId: existingNote.workspaceId,
    createdBy: userId,
    tokenHash,
    permission: input.permission,
    expiresAt,
    revokedAt: null,
    createdAt: now,
  });

  return {
    share: {
      id,
      noteId: existingNote.id,
      permission: input.permission,
      expiresAt,
      revokedAt: null,
      createdAt: now,
    },
    token,
  };
}

export async function revokeNoteShare(
  db: NexusDb,
  userId: string,
  shareId: string
): Promise<void> {
  const rows = await db
    .select()
    .from(noteShare)
    .where(eq(noteShare.id, shareId))
    .limit(1);
  const existing = rows[0];
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Share link not found');
  }
  await assertWorkspaceAccess(db, userId, existing.workspaceId, 'editor');
  await db
    .update(noteShare)
    .set({ revokedAt: Date.now() })
    .where(eq(noteShare.id, shareId));
}

async function resolveActiveShareByToken(db: NexusDb, token: string) {
  if (!token || token.length < 16 || token.length > 200) {
    throw new AppError(404, 'NOT_FOUND', 'Share link is invalid or expired');
  }
  const tokenHash = await hashShareToken(token);
  const rows = await db
    .select({
      share: noteShare,
      noteRow: note,
    })
    .from(noteShare)
    .innerJoin(note, eq(noteShare.noteId, note.id))
    .where(eq(noteShare.tokenHash, tokenHash))
    .limit(1);

  const match = rows[0];
  if (!match) {
    throw new AppError(404, 'NOT_FOUND', 'Share link is invalid or expired');
  }

  const now = Date.now();
  if (
    match.share.revokedAt !== null ||
    (match.share.expiresAt !== null && match.share.expiresAt <= now) ||
    match.noteRow.deletedAt !== null
  ) {
    throw new AppError(404, 'NOT_FOUND', 'Share link has expired or been revoked');
  }

  return match;
}

export async function getPublicSharedNote(db: NexusDb, token: string) {
  const { share, noteRow } = await resolveActiveShareByToken(db, token);
  return {
    note: {
      id: noteRow.id,
      title: noteRow.title,
      content: noteRow.content,
      revision: noteRow.revision,
      updatedAt: noteRow.updatedAt,
    },
    permission: share.permission,
    expiresAt: share.expiresAt,
  };
}

export async function updatePublicSharedNote(
  d1: D1Database,
  db: NexusDb,
  token: string,
  patch: { title?: string; content?: string; expectedRevision?: number }
) {
  const { share, noteRow } = await resolveActiveShareByToken(db, token);

  if (share.permission !== 'edit') {
    throw new AppError(403, 'FORBIDDEN', 'This shared link has read-only permission');
  }

  if (
    patch.expectedRevision !== undefined &&
    noteRow.revision !== patch.expectedRevision
  ) {
    throw new AppError(409, 'CONFLICT', 'Shared note was updated concurrently', {
      serverNote: {
        id: noteRow.id,
        title: noteRow.title,
        content: noteRow.content,
        revision: noteRow.revision,
        updatedAt: noteRow.updatedAt,
      },
    });
  }

  const now = Date.now();
  const nextTitle =
    patch.title !== undefined ? patch.title.trim() || 'Untitled' : noteRow.title;
  const nextContent = patch.content !== undefined ? patch.content : noteRow.content;
  const nextExcerpt =
    patch.content !== undefined ? computeExcerpt(nextContent) : noteRow.excerpt;
  const nextRevision = noteRow.revision + 1;

  await db
    .update(note)
    .set({
      title: nextTitle,
      content: nextContent,
      excerpt: nextExcerpt,
      revision: nextRevision,
      updatedAt: now,
    })
    .where(eq(note.id, noteRow.id));

  await db.insert(noteVersion).values({
    id: crypto.randomUUID(),
    noteId: noteRow.id,
    workspaceId: noteRow.workspaceId,
    editorId: share.createdBy,
    revision: nextRevision,
    title: nextTitle,
    content: nextContent,
    changeSummary: 'Edited via share link',
    createdAt: now,
  });

  const nextRow = {
    ...noteRow,
    title: nextTitle,
    content: nextContent,
    excerpt: nextExcerpt,
    revision: nextRevision,
    updatedAt: now,
  };

  await syncNoteWikiLinks(d1, db, nextRow);
  await syncNoteFts(d1, db, nextRow);

  return {
    note: {
      id: nextRow.id,
      title: nextRow.title,
      content: nextRow.content,
      revision: nextRow.revision,
      updatedAt: nextRow.updatedAt,
    },
  };
}
