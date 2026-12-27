import { Hono } from 'hono';
import { shareCreateSchema, shareUpdateNoteSchema } from '@nexus/shared';
import type { AppEnv } from '../env.js';
import { createDb } from '../db/index.js';
import { requireAuth, type AuthVariables } from '../middleware/auth.js';
import {
  createNoteShare,
  getPublicSharedNote,
  listNoteShares,
  revokeNoteShare,
  updatePublicSharedNote,
} from '../services/shareService.js';

export const shareProtectedRoutes = new Hono<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}>();

shareProtectedRoutes.get('/notes/:id/shares', requireAuth, async (c) => {
  const shares = await listNoteShares(c.get('db'), c.get('user').id, c.req.param('id'));
  return c.json({ shares });
});

shareProtectedRoutes.post('/notes/:id/share', requireAuth, async (c) => {
  const body = shareCreateSchema.parse(await c.req.json());
  const result = await createNoteShare(
    c.get('db'),
    c.get('user').id,
    c.req.param('id'),
    body
  );
  return c.json(result, 201);
});

shareProtectedRoutes.delete('/shares/:id', requireAuth, async (c) => {
  await revokeNoteShare(c.get('db'), c.get('user').id, c.req.param('id'));
  return c.json({ ok: true });
});

export const sharePublicRoutes = new Hono<{ Bindings: AppEnv }>();

sharePublicRoutes.get('/shares/:token', async (c) => {
  const db = createDb(c.env.DB);
  const data = await getPublicSharedNote(db, c.req.param('token'));
  return c.json(data);
});

sharePublicRoutes.patch('/shares/:token', async (c) => {
  const body = shareUpdateNoteSchema.parse(await c.req.json());
  const db = createDb(c.env.DB);
  const data = await updatePublicSharedNote(c.env.DB, db, c.req.param('token'), body);
  return c.json(data);
});
