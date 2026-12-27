import { Hono } from 'hono';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { searchQuerySchema, type SearchResultDTO, type TagDTO } from '@nexus/shared';
import type { AppEnv } from '../env.js';
import { note, noteTag, tag } from '../db/index.js';
import { requireAuth, type AuthVariables } from '../middleware/auth.js';
import { assertWorkspaceAccess } from '../services/workspaceService.js';

export const searchRoutes = new Hono<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}>();

searchRoutes.use('*', requireAuth);

function buildSafeFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((tok) => tok.replace(/[^\p{L}\p{N}_-]/gu, ''))
    .filter((tok) => tok.length > 0)
    .slice(0, 12);

  if (tokens.length === 0) return '';
  return tokens.map((tok) => `"${tok}"*`).join(' AND ');
}

searchRoutes.get('/', async (c) => {
  const query = searchQuerySchema.parse(c.req.query());
  const db = c.get('db');
  const user = c.get('user');

  await assertWorkspaceAccess(db, user.id, query.workspaceId, 'viewer');

  const includeArchived = query.includeArchived === 'true';
  const safeFts = buildSafeFtsQuery(query.q);

  let matchedRows: Array<{
    id: string;
    title: string;
    excerpt: string;
    folderId: string | null;
    updatedAt: number;
    isArchived: boolean;
    snippet: string;
    rank: number;
  }> = [];

  if (!safeFts) {
    const conditions = [eq(note.workspaceId, query.workspaceId), isNull(note.deletedAt)];
    if (!includeArchived) conditions.push(eq(note.isArchived, false));
    if (query.folderId) conditions.push(eq(note.folderId, query.folderId));

    const recent = await db
      .select()
      .from(note)
      .where(and(...conditions))
      .orderBy(desc(note.updatedAt))
      .limit(40);

    matchedRows = recent.map((n) => ({
      id: n.id,
      title: n.title,
      excerpt: n.excerpt,
      folderId: n.folderId,
      updatedAt: n.updatedAt,
      isArchived: n.isArchived,
      snippet: n.excerpt,
      rank: 0,
    }));
  } else {
    const binds: unknown[] = [safeFts, query.workspaceId];
    let extraSql = '';
    if (!includeArchived) {
      extraSql += ' AND n.is_archived = 0';
    }
    if (query.folderId) {
      extraSql += ' AND n.folder_id = ?';
      binds.push(query.folderId);
    }

    const stmt = c.env.DB.prepare(
      `SELECT
        n.id,
        n.title,
        n.excerpt,
        n.folder_id AS folderId,
        n.updated_at AS updatedAt,
        n.is_archived AS isArchived,
        snippet(note_fts, 3, '[[NEXUS_HL]]', '[[/NEXUS_HL]]', '…', 20) AS snippet,
        bm25(note_fts, 10.0, 2.0, 5.0) AS rank
      FROM note_fts
      INNER JOIN note n ON n.id = note_fts.note_id
      WHERE note_fts MATCH ?
        AND n.workspace_id = ?
        AND n.deleted_at IS NULL
        ${extraSql}
      ORDER BY rank ASC, n.updated_at DESC
      LIMIT 40`
    ).bind(...binds);

    const raw = await stmt.all<{
      id: string;
      title: string;
      excerpt: string;
      folderId: string | null;
      updatedAt: number;
      isArchived: number;
      snippet: string;
      rank: number;
    }>();

    matchedRows = (raw.results ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      excerpt: r.excerpt,
      folderId: r.folderId,
      updatedAt: r.updatedAt,
      isArchived: Boolean(r.isArchived),
      snippet: r.snippet || r.excerpt,
      rank: Number(r.rank),
    }));
  }

  if (matchedRows.length === 0) {
    return c.json({ results: [] satisfies SearchResultDTO[] });
  }

  const noteIds = matchedRows.map((m) => m.id);
  const tagLinks = await db
    .select({
      noteId: noteTag.noteId,
      tagRow: tag,
    })
    .from(noteTag)
    .innerJoin(tag, eq(noteTag.tagId, tag.id))
    .where(inArray(noteTag.noteId, noteIds));

  const tagsByNote = new Map<string, TagDTO[]>();
  for (const tl of tagLinks) {
    const arr = tagsByNote.get(tl.noteId) ?? [];
    arr.push(tl.tagRow);
    tagsByNote.set(tl.noteId, arr);
  }

  const results: SearchResultDTO[] = matchedRows
    .filter((m) => {
      if (!query.tagId) return true;
      return (tagsByNote.get(m.id) ?? []).some((t) => t.id === query.tagId);
    })
    .map((m) => ({
      noteId: m.id,
      title: m.title,
      excerpt: m.excerpt,
      snippet: m.snippet,
      folderId: m.folderId,
      updatedAt: m.updatedAt,
      isArchived: m.isArchived,
      tags: tagsByNote.get(m.id) ?? [],
      rank: m.rank,
    }));

  return c.json({ results });
});
