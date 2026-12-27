import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { ZodError } from 'zod';
import type { AppEnv } from './env.js';
import { createAuth } from './auth/auth.js';
import { folderRoutes } from './routes/folders.js';
import { healthRoutes } from './routes/health.js';
import { noteRoutes } from './routes/notes.js';
import { searchRoutes } from './routes/search.js';
import { shareProtectedRoutes, sharePublicRoutes } from './routes/shares.js';
import { syncRoutes } from './routes/sync.js';
import { tagRoutes } from './routes/tags.js';
import { workspaceRoutes } from './routes/workspaces.js';
import { AppError, jsonError } from './utils/errors.js';

export function createApp() {
  const app = new Hono<{ Bindings: AppEnv }>();

  app.use(
    '/api/*',
    secureHeaders({
      xFrameOptions: 'DENY',
      xContentTypeOptions: 'nosniff',
      referrerPolicy: 'strict-origin-when-cross-origin',
    })
  );

  app.use('/api/*', async (c, next) => {
    const origin = c.req.header('Origin');
    const requestOrigin = new URL(c.req.url).origin;
    const allowedOrigin = c.env.APP_ORIGIN || 'http://localhost:5173';
    if (!origin) {
      return next();
    }
    const corsMiddleware = cors({
      origin: (reqOrigin) => {
        if (
          reqOrigin === requestOrigin ||
          reqOrigin === allowedOrigin ||
          reqOrigin === c.env.BETTER_AUTH_URL ||
          reqOrigin.startsWith('http://localhost:') ||
          reqOrigin.startsWith('http://127.0.0.1:')
        ) {
          return reqOrigin;
        }
        return '';
      },
      credentials: true,
      allowHeaders: ['Content-Type', 'Authorization'],
      allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    });
    return corsMiddleware(c, next);
  });

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return jsonError(c, err.status, err.code, err.message, err.details);
    }
    if (err instanceof ZodError) {
      return jsonError(c, 400, 'VALIDATION_ERROR', 'Invalid request payload', err.flatten());
    }
    const msg = err instanceof Error ? err.message : 'Unexpected server error';
    if (msg.includes('D1_') || msg.toLowerCase().includes('quota')) {
      return jsonError(
        c,
        503,
        'QUOTA_EXCEEDED',
        'Database capacity or free-tier limit reached. Local edits remain safe in browser storage.'
      );
    }
    console.error('[NEXUS API Error]', msg);
    return jsonError(c, 500, 'INTERNAL_ERROR', 'Internal server error');
  });

  app.route('/api', healthRoutes);

  app.on(['GET', 'POST'], '/api/auth/*', (c) => {
    const auth = createAuth(c.env, c.req.raw);
    return auth.handler(c.req.raw);
  });

  app.route('/api/workspaces', workspaceRoutes);
  app.route('/api/folders', folderRoutes);
  app.route('/api/notes', noteRoutes);
  app.route('/api/tags', tagRoutes);
  app.route('/api/search', searchRoutes);
  app.route('/api/sync', syncRoutes);
  app.route('/api', shareProtectedRoutes);
  app.route('/api', sharePublicRoutes);

  app.notFound((c) => {
    if (c.req.path.startsWith('/api/')) {
      return jsonError(c, 404, 'NOT_FOUND', 'API endpoint not found');
    }
    if (c.env.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.text('Not Found', 404);
  });

  return app;
}

const app = createApp();
export default app;
