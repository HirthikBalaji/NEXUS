import { Hono } from 'hono';
import { sql } from 'drizzle-orm';
import type { AppEnv } from '../env.js';
import { createDb } from '../db/index.js';

export const healthRoutes = new Hono<{ Bindings: AppEnv }>();

healthRoutes.get('/health', async (c) => {
  try {
    const db = createDb(c.env.DB);
    await db.run(sql`SELECT 1`);
    return c.json({
      ok: true,
      database: 'ok',
      environment: c.env.ENVIRONMENT ?? 'development',
      timestamp: Date.now(),
    });
  } catch (err) {
    return c.json(
      {
        ok: false,
        database: 'unavailable',
        message: err instanceof Error ? err.message : 'Database check failed',
        timestamp: Date.now(),
      },
      503
    );
  }
});
