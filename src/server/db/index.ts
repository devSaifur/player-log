import { getRequestEvent } from '@solidjs/web';
import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

export { schema };

export type AppDatabase = DrizzleD1Database & {
  $client: D1Database;
};

interface CloudflareRequestEvent {
  cloudflare?: {
    env?: CloudflareEnv;
    ctx?: ExecutionContext;
  };
}

/**
 * Creates a Drizzle ORM 1.0 instance bound to a Cloudflare D1 database.
 */
export function createD1Database(d1: D1Database): AppDatabase {
  return drizzle(d1);
}

/**
 * Reads the Cloudflare D1 `DB` binding from the active Solid Start request event.
 */
export function getD1Binding(): D1Database {
  const event = getRequestEvent() as CloudflareRequestEvent | undefined;
  const db = event?.cloudflare?.env?.DB;
  if (!db) {
    throw new Error(
      'Cloudflare D1 binding "DB" is unavailable in the current request context. ' +
        'Ensure `wrangler.jsonc` defines the "DB" binding and run via `pnpm dev` or Cloudflare Workers.',
    );
  }
  return db;
}

/**
 * Returns a Drizzle ORM 1.0 client for the current Cloudflare D1 request.
 */
export function getDb(): AppDatabase {
  return createD1Database(getD1Binding());
}
