import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

/**
 * CLI-only Better Auth configuration used by @better-auth/cli to generate
 * the official Drizzle SQLite auth schema (`apps/api/src/db/auth-schema.ts`).
 */
export const auth = betterAuth({
  database: drizzleAdapter({} as any, {
    provider: 'sqlite',
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  advanced: {
    database: {
      generateId: 'uuid',
    },
  },
});
