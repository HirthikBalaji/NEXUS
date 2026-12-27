import { Hono } from 'hono';
import { idSchema, tagCreateSchema, tagUpdateSchema } from '@nexus/shared';
import type { AppEnv } from '../env.js';
import { requireAuth, type AuthVariables } from '../middleware/auth.js';
import { createTag, deleteTag, listTags, updateTag } from '../services/tagService.js';

export const tagRoutes = new Hono<{
  Bindings: AppEnv;
  Variables: AuthVariables;
}>();

tagRoutes.use('*', requireAuth);

tagRoutes.get('/', async (c) => {
  const workspaceId = idSchema.parse(c.req.query('workspaceId'));
  const tags = await listTags(c.get('db'), c.get('user').id, workspaceId);
  return c.json({ tags });
});

tagRoutes.post('/', async (c) => {
  const body = tagCreateSchema.parse(await c.req.json());
  const created = await createTag(c.get('db'), c.get('user').id, body);
  return c.json({ tag: created }, 201);
});

tagRoutes.patch('/:id', async (c) => {
  const body = tagUpdateSchema.parse(await c.req.json());
  const updated = await updateTag(
    c.env.DB,
    c.get('db'),
    c.get('user').id,
    c.req.param('id'),
    body
  );
  return c.json({ tag: updated });
});

tagRoutes.delete('/:id', async (c) => {
  await deleteTag(c.env.DB, c.get('db'), c.get('user').id, c.req.param('id'));
  return c.json({ ok: true });
});
