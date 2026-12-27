import { Hono } from 'hono';
import {
  noteCreateSchema,
  notesQuerySchema,
  noteUpdateSchema,
  restoreVersionSchema,
} from '@nexus/shared';
import { z } from 'zod';
import type { AppEnv } from '../env.js';
import { requireAuth, type AuthVariables } from '../middleware/auth.js';
import {
  createManualNoteVersion,
  createNote,
  deleteNote,
  duplicateNote,
  getNoteWithLinks,
  listNotes,
  listNoteVersions,
  restoreNote,
  restoreNoteVersion,
  updateNote,
} from '../services/noteService.js';

export const noteRoutes = new Hono<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}>();

noteRoutes.use('*', requireAuth);

noteRoutes.get('/', async (c) => {
  const query = notesQuerySchema.parse(c.req.query());
  const db = c.get('db');
  const user = c.get('user');
  const notes = await listNotes(db, user.id, query);
  return c.json({ notes });
});

noteRoutes.post('/', async (c) => {
  const body = noteCreateSchema.parse(await c.req.json());
  const db = c.get('db');
  const user = c.get('user');
  const created = await createNote(c.env.DB, db, user.id, body);
  return c.json({ note: created }, 201);
});

noteRoutes.get('/:id', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const note = await getNoteWithLinks(db, user.id, c.req.param('id'));
  return c.json({ note });
});

noteRoutes.patch('/:id', async (c) => {
  const body = noteUpdateSchema.parse(await c.req.json());
  const db = c.get('db');
  const user = c.get('user');
  const updated = await updateNote(c.env.DB, db, user.id, c.req.param('id'), body);
  return c.json({ note: updated });
});

noteRoutes.delete('/:id', async (c) => {
  const permanent = c.req.query('permanent') === 'true';
  const db = c.get('db');
  const user = c.get('user');
  await deleteNote(c.env.DB, db, user.id, c.req.param('id'), permanent);
  return c.json({ ok: true });
});

noteRoutes.post('/:id/restore', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const restored = await restoreNote(c.env.DB, db, user.id, c.req.param('id'));
  return c.json({ note: restored });
});

noteRoutes.post('/:id/duplicate', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const duplicated = await duplicateNote(c.env.DB, db, user.id, c.req.param('id'));
  return c.json({ note: duplicated }, 201);
});

noteRoutes.get('/:id/versions', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const versions = await listNoteVersions(db, user.id, c.req.param('id'));
  return c.json({ versions });
});

noteRoutes.post('/:id/versions', async (c) => {
  const body = z
    .object({ changeSummary: z.string().trim().max(120).optional() })
    .parse(await c.req.json().catch(() => ({})));
  const db = c.get('db');
  const user = c.get('user');
  const version = await createManualNoteVersion(
    db,
    user.id,
    c.req.param('id'),
    body.changeSummary
  );
  return c.json({ version }, 201);
});

noteRoutes.post('/:id/restore-version', async (c) => {
  const body = restoreVersionSchema.parse(await c.req.json());
  const db = c.get('db');
  const user = c.get('user');
  const restored = await restoreNoteVersion(
    c.env.DB,
    db,
    user.id,
    c.req.param('id'),
    body.versionId
  );
  return c.json({ note: restored });
});
