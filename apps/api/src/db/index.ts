import { drizzle } from 'drizzle-orm/d1';
import * as authSchema from './auth-schema.js';
import * as appSchema from './schema.js';

export const fullSchema = {
  ...authSchema,
  ...appSchema,
};

export function createDb(d1: D1Database) {
  return drizzle(d1, { schema: fullSchema });
}

export type NexusDb = ReturnType<typeof createDb>;
export * from './auth-schema.js';
export * from './schema.js';
