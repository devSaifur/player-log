import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, test } from 'vitest';
import type { Game } from '../../components/games/types';
import type { SyncableLibraryDoc } from '../../lib/sync/types';
import { createD1Database } from './index';
import { DrizzleLibraryRepository } from './library-d1';

const D1_MAX_BOUND_PARAMS = 100;

/**
 * Real in-memory SQLite D1 test harness built on Node's `node:sqlite`.
 * Enforces SQLite foreign keys and Cloudflare D1's 100-bound-parameter limit.
 */
function createSqliteD1Harness() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');

  // Apply the exact Drizzle Kit generated migration SQL
  const drizzleDir = path.resolve(process.cwd(), 'drizzle');
  const migrationDirs = readdirSync(drizzleDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const dir of migrationDirs) {
    const sqlText = readFileSync(
      path.join(drizzleDir, dir, 'migration.sql'),
      'utf-8',
    );
    const statements = sqlText
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const stmt of statements) {
      sqlite.exec(stmt);
    }
  }

  let writeStatementsExecuted = 0;

  const normalizeParam = (value: unknown): SQLInputValue => {
    if (value === undefined || value === null) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'bigint' ||
      value instanceof Uint8Array
    ) {
      return value;
    }
    return JSON.stringify(value);
  };

  interface BoundQuery {
    sql: string;
    params: SQLInputValue[];
    bind(...values: unknown[]): BoundQuery;
    all(): Promise<{ results: Record<string, unknown>[]; success: true; meta: Record<string, unknown> }>;
    raw(): Promise<unknown[][]>;
    first(): Promise<Record<string, unknown> | null>;
    run(): Promise<{ results: []; success: true; meta: { changes: number } }>;
  }

  const makeStatement = (sqlText: string, boundParams: SQLInputValue[] = []): BoundQuery => {
    const assertParamLimit = (params: SQLInputValue[]) => {
      if (params.length > D1_MAX_BOUND_PARAMS) {
        throw new Error(
          `D1_ERROR: too many SQL variables (${params.length} > ${D1_MAX_BOUND_PARAMS}) in query: ${sqlText}`,
        );
      }
    };

    const isSelectLike = /^\s*select\b/i.test(sqlText);

    const execSelectObjects = (): Record<string, unknown>[] => {
      assertParamLimit(boundParams);
      const stmt = sqlite.prepare(sqlText);
      return stmt.all(...boundParams).map((row) => ({ ...(row as Record<string, unknown>) }));
    };

    const execWrite = () => {
      assertParamLimit(boundParams);
      writeStatementsExecuted += 1;
      const stmt = sqlite.prepare(sqlText);
      const res = stmt.run(...boundParams);
      return {
        results: [] as [],
        success: true as const,
        meta: { changes: Number(res.changes ?? 0) },
      };
    };

    return {
      sql: sqlText,
      params: boundParams,
      bind(...values: unknown[]) {
        return makeStatement(sqlText, values.map(normalizeParam));
      },
      async all() {
        if (!isSelectLike) {
          const res = execWrite();
          return { results: [], success: true, meta: res.meta };
        }
        return {
          results: execSelectObjects(),
          success: true,
          meta: {},
        };
      },
      async raw() {
        const rows = execSelectObjects();
        return rows.map((row) => Object.values(row));
      },
      async first() {
        const rows = execSelectObjects();
        return rows[0] ?? null;
      },
      async run() {
        return execWrite();
      },
    };
  };

  const d1 = {
    prepare(sqlText: string) {
      return makeStatement(sqlText);
    },
    async batch(statements: BoundQuery[]) {
      const results = [];
      for (const stmt of statements) {
        results.push(await stmt.all());
      }
      return results;
    },
  } as unknown as D1Database;

  return {
    sqlite,
    d1,
    db: createD1Database(d1),
    getWriteCount: () => writeStatementsExecuted,
    resetWriteCount: () => {
      writeStatementsExecuted = 0;
    },
    countRows: (table: string) => {
      const row = sqlite
        .prepare(`SELECT COUNT(*) AS cnt FROM ${table}`)
        .get() as { cnt: number };
      return Number(row.cnt);
    },
  };
}

function makeGame(id: string, title: string, overrides: Partial<Game> = {}): Game {
  return {
    id,
    title,
    status: overrides.status ?? 'playing',
    platforms: overrides.platforms ?? ['PC'],
    playingOn: overrides.playingOn ?? 'Steam',
    playtimeHours: overrides.playtimeHours ?? 12.5,
    completedAt: overrides.completedAt ?? '',
    releaseDate: overrides.releaseDate ?? '2023-08-03',
    notes: overrides.notes ?? 'Great RPG',
    shelves: overrides.shelves ?? ['Favorites'],
    coverUrl: overrides.coverUrl ?? 'https://media.rawg.io/media/resize/640/-/games/bg3.jpg',
    source: overrides.source ?? { provider: 'rawg', externalId: `ext-${id}` },
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 2000,
  };
}

describe('Normalized D1 repository (Drizzle ORM 1.0 + real SQLite migrations)', () => {
  test('stores lean library tables, strips local-cover pointers, and writes only changed/added rows', async () => {
    const harness = createSqliteD1Harness();
    let clock = 10_000;
    const repo = new DrizzleLibraryRepository({
      db: harness.db,
      now: () => (clock += 100),
    });

    await expect(repo.checkConnection()).resolves.toEqual({ ok: true });
    expect(await repo.pull()).toBeNull();

    // Verify catalog_games table was removed by migrations
    const tables = harness.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as { name: string }[];
    expect(tables.map((t) => t.name)).not.toContain('catalog_games');

    const initialDoc: SyncableLibraryDoc = {
      games: [
        makeGame('g1', "Baldur's Gate 3", {
          platforms: ['PC', 'PS5'],
          shelves: ['Favorites', '2026 Priorities'],
          source: { provider: 'rawg', externalId: '324997' },
          createdAt: 2000,
        }),
        makeGame('g2', 'Hollow Knight', {
          status: 'completed',
          playtimeHours: 48,
          completedAt: '2025-11-12',
          shelves: ['Favorites'],
          coverUrl: 'https://media.rawg.io/media/resize/640/-/games/hk.jpg',
          source: { provider: 'rawg', externalId: '9767' },
          createdAt: 1000,
        }),
      ],
      shelves: ['Favorites', '2026 Priorities', 'Cozy Weekends'],
      deletedGames: { 'old-deleted-id': 5000 },
      updatedAt: 2000,
      revision: 1,
    };

    await repo.push(initialDoc);

    // Lean 5 normalized tables populated cleanly
    expect(harness.countRows('games')).toBe(2);
    expect(harness.countRows('shelves')).toBe(3);
    expect(harness.countRows('game_shelves')).toBe(3);
    expect(harness.countRows('deleted_games')).toBe(1);
    expect(harness.countRows('app_settings')).toBe(1);

    // Pull reconstructs the exact SyncableLibraryDoc ordered by createdAt DESC
    expect(await repo.pull()).toEqual(initialDoc);

    // Pushing a legacy local-cover:// pointer never overwrites the remote HTTPS cover URL in D1
    const withLocalCover = structuredClone(initialDoc);
    withLocalCover.games[1]!.coverUrl = 'local-cover://cov_hk_device_only';
    withLocalCover.revision = 2;
    const pushedWithLocal = await repo.push(withLocalCover);
    expect(pushedWithLocal.games[1]?.coverUrl).toBe(
      'https://media.rawg.io/media/resize/640/-/games/hk.jpg',
    );
    expect((await repo.pull())?.games[1]?.coverUrl).toBe(
      'https://media.rawg.io/media/resize/640/-/games/hk.jpg',
    );

    // Differential update: editing only 1 game's notes executes minimal writes
    harness.resetWriteCount();
    const updatedDoc = structuredClone(initialDoc);
    updatedDoc.games[0]!.notes = 'Finished Act 3!';
    updatedDoc.games[0]!.updatedAt = 9000;
    updatedDoc.updatedAt = 9000;
    updatedDoc.revision = 3;

    await repo.push(updatedDoc);
    // Only 1 game upsert + 1 app_settings upsert = 2 SQL write statements!
    expect(harness.getWriteCount()).toBe(2);
    expect((await repo.pull())?.games[0]?.notes).toBe('Finished Act 3!');

    // Adding 1 new game to the front of the list must NOT rewrite existing games (no sort_order churn)
    harness.resetWriteCount();
    const withAddedGame = structuredClone(updatedDoc);
    withAddedGame.games.unshift(
      makeGame('g3', 'Hades II', {
        shelves: [],
        createdAt: 3000,
        updatedAt: 10_000,
      }),
    );
    withAddedGame.updatedAt = 10_000;
    withAddedGame.revision = 4;

    await repo.push(withAddedGame);
    // Only 1 game insert (g3) + 1 app_settings upsert = 2 SQL write statements!
    expect(harness.getWriteCount()).toBe(2);
    expect((await repo.pull())?.games.map((g) => g.id)).toEqual(['g3', 'g1', 'g2']);

    // Deleting a shelf and removing games cascades game_shelves cleanly
    const prunedDoc: SyncableLibraryDoc = {
      games: [updatedDoc.games[0]!],
      shelves: ['Favorites'],
      deletedGames: { 'old-deleted-id': 5000, g2: 12_000, g3: 12_000 },
      updatedAt: 12_000,
      revision: 5,
    };
    prunedDoc.games[0]!.shelves = ['Favorites'];

    await repo.push(prunedDoc);
    expect(harness.countRows('games')).toBe(1);
    expect(harness.countRows('shelves')).toBe(1);
    expect(harness.countRows('game_shelves')).toBe(1);
    expect(harness.countRows('deleted_games')).toBe(3);
    expect(await repo.pull()).toEqual(prunedDoc);

    // Clear resets library tables
    await repo.clear();
    expect(await repo.pull()).toBeNull();
    expect(harness.countRows('games')).toBe(0);
    expect(harness.countRows('game_shelves')).toBe(0);
  });

  test('chunks large library pushes cleanly under D1 100-bound-parameter limit', async () => {
    const harness = createSqliteD1Harness();
    const repo = new DrizzleLibraryRepository({ db: harness.db });

    const manyGames = Array.from({ length: 24 }, (_, i) =>
      makeGame(`g-${i}`, `Game ${i}`, {
        shelves: ['All Games'],
        source: { provider: 'rawg', externalId: String(1000 + i) },
        createdAt: 10_000 - i,
      }),
    );

    const doc: SyncableLibraryDoc = {
      games: manyGames,
      shelves: ['All Games'],
      deletedGames: {},
      updatedAt: 5000,
      revision: 1,
    };

    await repo.push(doc);
    expect(harness.countRows('games')).toBe(24);
    expect(harness.countRows('game_shelves')).toBe(24);

    const pulled = await repo.pull();
    expect(pulled?.games).toHaveLength(24);
    expect(pulled?.games[0]?.id).toBe('g-0');
    expect(pulled?.games[23]?.id).toBe('g-23');
  });
});
