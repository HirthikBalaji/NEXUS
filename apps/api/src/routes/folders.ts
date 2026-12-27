import { Hono } from 'hono';
import { folderCreateSchema, folderUpdateSchema, idSchema } from '@nexus/shared';
import type { AppEnv } from '../env.js';
import { requireAuth, type AuthVariables } from '../middleware/auth.js';
import {
  createFolder,
  deleteFolder,
  listFolders,
  updateFolder,
} from '../services/folderService.js';

export const folderRoutes = new Hono<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}>();

folderRoutes.use('*', requireAuth);

folderRoutes.get('/', async (c) => {
  const workspaceId = idSchema.parse(c.req.query('workspaceId'));
  const folders = await listFolders(c.get('db'), c.get('user').id, workspaceId);
  return c.json({ folders });
});

folderRoutes.post('/', async (c) => {
  const body = folderCreateSchema.parse(await c.req.json());
  const created = await createFolder(c.get('db'), c.get('user').id, body);
  return c.json({ folder: created }, 201);
});

folderRoutes.patch('/:id', async (c) => {
  const body = folderUpdateSchema.parse(await c.req.json());
  const updated = await updateFolder(c.get('db'), c.get('user').id, c.req.param('id'), body);
  return c.json({ folder: updated });
});

folderRoutes.delete('/:id', async (c) => {
  await deleteFolder(c.get('db'), c.get('user').id, c.req.param('id'));
  return c.json({ ok: true });
});
