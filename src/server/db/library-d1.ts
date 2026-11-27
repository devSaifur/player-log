import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import type { Game } from '../../components/games/types';
import { isLocalCoverUrl } from '../../lib/covers/cover-store';
import { normalizeGameSource } from '../../lib/db/schema';
import type { SyncableLibraryDoc, TombstoneMap } from '../../lib/sync/types';
import { getDb, type AppDatabase } from './index';
import {
  appSettings,
  deletedGames,
  games,
  gameShelves,
  shelves,
  type AppSettingsRow,
  type DeletedGameRow,
  type GameRow,
  type GameShelfRow,
  type NewDeletedGameRow,
  type NewGameRow,
  type NewGameShelfRow,
  type NewShelfRow,
  type ShelfRow,
} from './schema';

const SINGLETON_SETTINGS_ID = 1;

// Respect Cloudflare D1's 100-bound-parameter limit per SQL query and
// 50-statement free-tier batch ceiling.
const GAME_UPSERT_CHUNK = 7; // 7 * 14 cols = 98 params
const SHELF_UPSERT_CHUNK = 30; // 30 * 3 cols = 90 params
const PAIR_UPSERT_CHUNK = 45; // 45 * 2 cols = 90 params
const IN_CLAUSE_CHUNK = 90;
const D1_BATCH_STATEMENTS_LIMIT = 40;

export interface DrizzleLibraryRepositoryOptions {
  /** Optional Drizzle D1 database instance or lazy resolver (defaults to `getDb`). */
  db?: AppDatabase | (() => AppDatabase);
  /** Injectable clock for deterministic timestamps in tests. */
  now?: () => number;
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function runBatched(
  db: AppDatabase,
  statements: BatchItem<'sqlite'>[],
): Promise<void> {
  if (statements.length === 0) return;
  for (const group of chunkArray(statements, D1_BATCH_STATEMENTS_LIMIT)) {
    if (group.length === 1) {
      await group[0];
    } else {
      const [first, ...rest] = group;
      await db.batch([first, ...rest]);
    }
  }
}

function normalizeSourceSafe(
  source: Game['source'],
): { provider: string; externalId: string } | null {
  if (!source) return null;
  try {
    return normalizeGameSource(source);
  } catch {
    return null;
  }
}

function sanitizeRemoteCoverUrl(
  incoming: string | undefined,
  existingCoverUrl?: string,
): string {
  const trimmed = (incoming ?? '').trim();
  if (isLocalCoverUrl(trimmed)) {
    // Never write browser-only `local-cover://...` pointers into D1; preserve
    // any previously stored remote URL so other devices still see artwork.
    const fallback = (existingCoverUrl ?? '').trim();
    return fallback && !isLocalCoverUrl(fallback) ? fallback : '';
  }
  return trimmed;
}

function gameToRow(game: Game, existing?: GameRow): NewGameRow {
  const source = normalizeSourceSafe(game.source);
  return {
    id: game.id,
    title: game.title,
    status: game.status,
    platforms: [...game.platforms],
    playingOn: game.playingOn ?? '',
    playtimeHours: game.playtimeHours ?? null,
    completedAt: game.completedAt ?? '',
    releaseDate: game.releaseDate ?? '',
    notes: game.notes ?? '',
    coverUrl: sanitizeRemoteCoverUrl(game.coverUrl, existing?.coverUrl),
    sourceProvider: source?.provider ?? null,
    sourceExternalId: source?.externalId ?? null,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt,
  };
}

function gameRowChanged(prev: GameRow | undefined, next: NewGameRow): boolean {
  if (!prev) return true;
  return (
    prev.title !== next.title ||
    prev.status !== next.status ||
    prev.playingOn !== (next.playingOn ?? '') ||
    prev.playtimeHours !== (next.playtimeHours ?? null) ||
    prev.completedAt !== (next.completedAt ?? '') ||
    prev.releaseDate !== (next.releaseDate ?? '') ||
    prev.notes !== (next.notes ?? '') ||
    prev.coverUrl !== (next.coverUrl ?? '') ||
    prev.sourceProvider !== (next.sourceProvider ?? null) ||
    prev.sourceExternalId !== (next.sourceExternalId ?? null) ||
    prev.createdAt !== next.createdAt ||
    prev.updatedAt !== next.updatedAt ||
    JSON.stringify(prev.platforms) !== JSON.stringify(next.platforms)
  );
}

function rowToGame(row: GameRow, shelfList: string[]): Game {
  const safeCoverUrl = isLocalCoverUrl(row.coverUrl) ? '' : (row.coverUrl ?? '');
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    platforms: Array.isArray(row.platforms) ? [...row.platforms] : [],
    playingOn: row.playingOn ?? '',
    playtimeHours: row.playtimeHours ?? null,
    completedAt: row.completedAt ?? '',
    ...(row.releaseDate ? { releaseDate: row.releaseDate } : {}),
    notes: row.notes ?? '',
    shelves: shelfList,
    coverUrl: safeCoverUrl,
    ...(row.sourceProvider && row.sourceExternalId
      ? {
          source: {
            provider: row.sourceProvider,
            externalId: row.sourceExternalId,
          },
        }
      : {}),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function pairKey(gameId: string, shelfName: string): string {
  return `${gameId}\u0000${shelfName}`;
}

export function formatD1RepositoryError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('no such table')) {
    return new Error(
      'Cloudflare D1 tables are not initialized yet. Run `pnpm db:migrate:local` (or `pnpm db:migrate:remote` for production).',
    );
  }
  return err instanceof Error ? err : new Error(raw);
}

/**
 * Normalized Cloudflare D1 repository for a personal self-hosted library.
 *
 * Uses 5 lean relational SQLite tables (`games`, `shelves`, `game_shelves`,
 * `deleted_games`, `app_settings`) with differential updates so adding or
 * editing 1 game writes only that 1 row plus the revision metadata row.
 */
export class DrizzleLibraryRepository {
  private readonly dbResolver: () => AppDatabase;
  private readonly now: () => number;

  constructor(options?: DrizzleLibraryRepositoryOptions) {
    const dbOption = options?.db;
    this.dbResolver =
      typeof dbOption === 'function'
        ? dbOption
        : dbOption
          ? () => dbOption
          : () => getDb();
    this.now = options?.now ?? (() => Date.now());
  }

  private getDbOrThrow(): AppDatabase {
    return this.dbResolver();
  }

  async checkConnection(): Promise<{ ok: true }> {
    try {
      const db = this.getDbOrThrow();
      await db
        .select({ id: appSettings.id })
        .from(appSettings)
        .limit(1);
      return { ok: true };
    } catch (err) {
      throw formatD1RepositoryError(err);
    }
  }

  async pull(): Promise<SyncableLibraryDoc | null> {
    try {
      const db = this.getDbOrThrow();
      const [settingsRows, gameRows, shelfRows, joinRows, deletedRows] =
        await db.batch([
          db
            .select()
            .from(appSettings)
            .where(eq(appSettings.id, SINGLETON_SETTINGS_ID))
            .limit(1),
          db
            .select()
            .from(games)
            .orderBy(desc(games.createdAt), asc(games.id)),
          db
            .select()
            .from(shelves)
            .orderBy(asc(shelves.sortOrder), asc(shelves.name)),
          db.select().from(gameShelves),
          db.select().from(deletedGames),
        ]);

      const settings: AppSettingsRow | undefined = settingsRows[0];
      if (
        !settings &&
        gameRows.length === 0 &&
        shelfRows.length === 0 &&
        deletedRows.length === 0
      ) {
        return null;
      }

      const shelfOrderIndex = new Map<string, number>();
      const shelfNames: string[] = [];
      for (const row of shelfRows as ShelfRow[]) {
        shelfOrderIndex.set(row.name, shelfNames.length);
        shelfNames.push(row.name);
      }

      const shelvesByGame = new Map<string, string[]>();
      for (const join of joinRows as GameShelfRow[]) {
        const list = shelvesByGame.get(join.gameId) ?? [];
        list.push(join.shelfName);
        shelvesByGame.set(join.gameId, list);
      }
      for (const list of shelvesByGame.values()) {
        list.sort(
          (a, b) =>
            (shelfOrderIndex.get(a) ?? Number.MAX_SAFE_INTEGER) -
            (shelfOrderIndex.get(b) ?? Number.MAX_SAFE_INTEGER),
        );
      }

      const assembledGames = (gameRows as GameRow[]).map((row) =>
        rowToGame(row, shelvesByGame.get(row.id) ?? []),
      );

      const tombstones: TombstoneMap = {};
      for (const row of deletedRows as DeletedGameRow[]) {
        tombstones[row.gameId] = row.deletedAt;
      }

      return {
        games: assembledGames,
        shelves: shelfNames,
        deletedGames: tombstones,
        updatedAt: settings?.updatedAt ?? 0,
        revision: settings?.revision ?? 0,
      };
    } catch (err) {
      throw formatD1RepositoryError(err);
    }
  }

  async push(payload: SyncableLibraryDoc): Promise<SyncableLibraryDoc> {
    const copy = structuredClone(payload);
    const ts = this.now();

    try {
      const db = this.getDbOrThrow();

      // 1. Read existing normalized rows in one batch so we only write diffs.
      const [
        existingGamesRows,
        existingShelvesRows,
        existingJoinRows,
        existingDeletedRows,
      ] = await db.batch([
        db.select().from(games),
        db.select().from(shelves),
        db.select().from(gameShelves),
        db.select().from(deletedGames),
      ]);

      const existingGamesMap = new Map<string, GameRow>(
        (existingGamesRows as GameRow[]).map((r) => [r.id, r]),
      );
      const existingShelvesMap = new Map<string, ShelfRow>(
        (existingShelvesRows as ShelfRow[]).map((r) => [r.name, r]),
      );
      const existingDeletedMap = new Map<string, number>(
        (existingDeletedRows as DeletedGameRow[]).map((r) => [
          r.gameId,
          r.deletedAt,
        ]),
      );
      const existingJoinsSet = new Set<string>(
        (existingJoinRows as GameShelfRow[]).map((r) =>
          pairKey(r.gameId, r.shelfName),
        ),
      );

      // 2. Collect canonical shelf list (explicit shelves + any shelf referenced on a game).
      const canonicalShelves: string[] = [];
      const seenShelves = new Set<string>();
      for (const name of copy.shelves) {
        const trimmed = name.trim();
        if (trimmed && !seenShelves.has(trimmed)) {
          seenShelves.add(trimmed);
          canonicalShelves.push(trimmed);
        }
      }
      for (const game of copy.games) {
        for (const name of game.shelves) {
          const trimmed = name.trim();
          if (trimmed && !seenShelves.has(trimmed)) {
            seenShelves.add(trimmed);
            canonicalShelves.push(trimmed);
          }
        }
      }

      // 3. Compute diffs for shelves, games, game_shelves, deleted_games.
      const shelvesToUpsert: NewShelfRow[] = [];
      canonicalShelves.forEach((name, idx) => {
        const prev = existingShelvesMap.get(name);
        if (!prev || prev.sortOrder !== idx) {
          shelvesToUpsert.push({
            name,
            sortOrder: idx,
            createdAt: prev?.createdAt ?? ts,
          });
        }
      });
      const shelvesToDelete = [...existingShelvesMap.keys()].filter(
        (name) => !seenShelves.has(name),
      );

      const nextGameIds = new Set<string>();
      const gamesToUpsert: NewGameRow[] = [];
      const desiredJoinPairs = new Map<string, NewGameShelfRow>();

      for (const game of copy.games) {
        nextGameIds.add(game.id);
        const existingGame = existingGamesMap.get(game.id);
        const nextRow = gameToRow(game, existingGame);
        game.coverUrl = nextRow.coverUrl ?? '';
        if (gameRowChanged(existingGame, nextRow)) {
          gamesToUpsert.push(nextRow);
        }
        for (const shelfName of game.shelves) {
          const trimmed = shelfName.trim();
          if (!trimmed) continue;
          desiredJoinPairs.set(pairKey(game.id, trimmed), {
            gameId: game.id,
            shelfName: trimmed,
          });
        }
      }

      const gamesToDelete = [...existingGamesMap.keys()].filter(
        (id) => !nextGameIds.has(id),
      );
      const deletedGamesSet = new Set(gamesToDelete);
      const deletedShelvesSet = new Set(shelvesToDelete);

      const joinsToInsert: NewGameShelfRow[] = [];
      for (const [key, pair] of desiredJoinPairs) {
        if (!existingJoinsSet.has(key)) {
          joinsToInsert.push(pair);
        }
      }

      // Only explicitly delete joins whose parent game & shelf still exist
      // (others disappear automatically via ON DELETE CASCADE).
      const joinsToDelete: GameShelfRow[] = [];
      for (const existingJoin of existingJoinRows as GameShelfRow[]) {
        const key = pairKey(existingJoin.gameId, existingJoin.shelfName);
        if (
          !desiredJoinPairs.has(key) &&
          !deletedGamesSet.has(existingJoin.gameId) &&
          !deletedShelvesSet.has(existingJoin.shelfName)
        ) {
          joinsToDelete.push(existingJoin);
        }
      }

      const deletedToUpsert: NewDeletedGameRow[] = [];
      for (const [gameId, deletedAt] of Object.entries(copy.deletedGames)) {
        if (existingDeletedMap.get(gameId) !== deletedAt) {
          deletedToUpsert.push({ gameId, deletedAt });
        }
      }
      const deletedToRemove = [...existingDeletedMap.keys()].filter(
        (id) => !(id in copy.deletedGames),
      );

      // 4. Build ordered batch statements respecting FK dependencies:
      //    shelves -> games -> game_shelves -> deletions -> app_settings
      const statements: BatchItem<'sqlite'>[] = [];

      for (const chunk of chunkArray(shelvesToUpsert, SHELF_UPSERT_CHUNK)) {
        statements.push(
          db
            .insert(shelves)
            .values(chunk)
            .onConflictDoUpdate({
              target: shelves.name,
              set: {
                sortOrder: sql`excluded.sort_order`,
              },
            }),
        );
      }

      for (const chunk of chunkArray(gamesToUpsert, GAME_UPSERT_CHUNK)) {
        statements.push(
          db
            .insert(games)
            .values(chunk)
            .onConflictDoUpdate({
              target: games.id,
              set: {
                title: sql`excluded.title`,
                status: sql`excluded.status`,
                platforms: sql`excluded.platforms`,
                playingOn: sql`excluded.playing_on`,
                playtimeHours: sql`excluded.playtime_hours`,
                completedAt: sql`excluded.completed_at`,
                releaseDate: sql`excluded.release_date`,
                notes: sql`excluded.notes`,
                coverUrl: sql`excluded.cover_url`,
                sourceProvider: sql`excluded.source_provider`,
                sourceExternalId: sql`excluded.source_external_id`,
                createdAt: sql`excluded.created_at`,
                updatedAt: sql`excluded.updated_at`,
              },
            }),
        );
      }

      for (const chunk of chunkArray(joinsToInsert, PAIR_UPSERT_CHUNK)) {
        statements.push(
          db.insert(gameShelves).values(chunk).onConflictDoNothing(),
        );
      }

      for (const join of joinsToDelete) {
        statements.push(
          db
            .delete(gameShelves)
            .where(
              and(
                eq(gameShelves.gameId, join.gameId),
                eq(gameShelves.shelfName, join.shelfName),
              ),
            ),
        );
      }

      for (const chunk of chunkArray(gamesToDelete, IN_CLAUSE_CHUNK)) {
        statements.push(db.delete(games).where(inArray(games.id, chunk)));
      }

      for (const chunk of chunkArray(shelvesToDelete, IN_CLAUSE_CHUNK)) {
        statements.push(db.delete(shelves).where(inArray(shelves.name, chunk)));
      }

      for (const chunk of chunkArray(deletedToUpsert, PAIR_UPSERT_CHUNK)) {
        statements.push(
          db
            .insert(deletedGames)
            .values(chunk)
            .onConflictDoUpdate({
              target: deletedGames.gameId,
              set: {
                deletedAt: sql`excluded.deleted_at`,
              },
            }),
        );
      }

      for (const chunk of chunkArray(deletedToRemove, IN_CLAUSE_CHUNK)) {
        statements.push(
          db.delete(deletedGames).where(inArray(deletedGames.gameId, chunk)),
        );
      }

      statements.push(
        db
          .insert(appSettings)
          .values({
            id: SINGLETON_SETTINGS_ID,
            revision: copy.revision,
            updatedAt: copy.updatedAt,
          })
          .onConflictDoUpdate({
            target: appSettings.id,
            set: {
              revision: copy.revision,
              updatedAt: copy.updatedAt,
            },
          }),
      );

      await runBatched(db, statements);

      return copy;
    } catch (err) {
      throw formatD1RepositoryError(err);
    }
  }

  async clear(): Promise<void> {
    try {
      const db = this.getDbOrThrow();
      await db.batch([
        db.delete(gameShelves),
        db.delete(games),
        db.delete(shelves),
        db.delete(deletedGames),
        db.delete(appSettings),
      ]);
    } catch (err) {
      throw formatD1RepositoryError(err);
    }
  }
}
