import { Hono } from 'hono';
import { workspaceCreateSchema, workspaceUpdateSchema } from '@nexus/shared';
import type { AppEnv } from '../env.js';
import { requireAuth, type AuthVariables } from '../middleware/auth.js';
import {
  assertWorkspaceAccess,
  createWorkspaceForUser,
  deleteWorkspaceForUser,
  exportWorkspaceData,
  listUserWorkspaces,
  renameWorkspaceForUser,
} from '../services/workspaceService.js';

export const workspaceRoutes = new Hono<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}>();

workspaceRoutes.use('*', requireAuth);

workspaceRoutes.get('/', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const workspaces = await listUserWorkspaces(db, user.id);
  return c.json({ workspaces });
});

workspaceRoutes.post('/', async (c) => {
  const body = workspaceCreateSchema.parse(await c.req.json());
  const db = c.get('db');
  const user = c.get('user');
  const created = await createWorkspaceForUser(db, user.id, body.name);
  return c.json({ workspace: created }, 201);
});

workspaceRoutes.get('/:id', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const { workspace, role } = await assertWorkspaceAccess(
    db,
    user.id,
    c.req.param('id'),
    'viewer'
  );
  return c.json({ workspace: { ...workspace, role } });
});

workspaceRoutes.patch('/:id', async (c) => {
  const body = workspaceUpdateSchema.parse(await c.req.json());
  const db = c.get('db');
  const user = c.get('user');
  const updated = await renameWorkspaceForUser(
    db,
    user.id,
    c.req.param('id'),
    body.name
  );
  return c.json({ workspace: updated });
});

workspaceRoutes.delete('/:id', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  await deleteWorkspaceForUser(db, user.id, c.req.param('id'));
  return c.json({ ok: true });
});

workspaceRoutes.get('/:id/export', async (c) => {
  const db = c.get('db');
  const user = c.get('user');
  const data = await exportWorkspaceData(db, user.id, c.req.param('id'));
  return c.json(data);
});
