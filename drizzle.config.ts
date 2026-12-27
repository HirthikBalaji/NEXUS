import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: ['./apps/api/src/db/auth-schema.ts', './apps/api/src/db/schema.ts'],
  out: './migrations',
});
