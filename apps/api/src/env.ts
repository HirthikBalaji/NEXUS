export interface AppEnv {
  DB: D1Database;
  ASSETS?: Fetcher;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL?: string;
  APP_ORIGIN?: string;
  ENVIRONMENT?: string;
}
