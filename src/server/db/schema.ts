import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';
import type { GameStatus } from '../../components/games/types';

/**
 * Personal game library — one normalized SQL row per tracked game.
 * Custom uploaded cover images live strictly in browser IndexedDB and never sync to D1.
 */
export const games = sqliteTable('games', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  status: text('status').$type<GameStatus>().notNull(),
  platforms: text('platforms', { mode: 'json' }).$type<string[]>().notNull(),
  playingOn: text('playing_on').notNull().default(''),
  playtimeHours: real('playtime_hours'),
  completedAt: text('completed_at').notNull().default(''),
  releaseDate: text('release_date').notNull().default(''),
  notes: text('notes').notNull().default(''),
  coverUrl: text('cover_url').notNull().default(''),
  sourceProvider: text('source_provider'),
  sourceExternalId: text('source_external_id'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

/**
 * Custom library shelves / collections.
 */
export const shelves = sqliteTable('shelves', {
  name: text('name').primaryKey(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

/**
 * Many-to-many join table linking games to custom shelves.
 */
export const gameShelves = sqliteTable(
  'game_shelves',
  {
    gameId: text('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    shelfName: text('shelf_name')
      .notNull()
      .references(() => shelves.name, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.gameId, table.shelfName] })],
);

/**
 * Deletion tombstones used by the offline-first 3-way merge sync engine
 * to propagate deletions and detect edit-delete conflicts across devices.
 */
export const deletedGames = sqliteTable('deleted_games', {
  gameId: text('game_id').primaryKey(),
  deletedAt: integer('deleted_at').notNull(),
});

/**
 * Singleton library sync metadata (`id = 1`).
 */
export const appSettings = sqliteTable('app_settings', {
  id: integer('id').primaryKey().default(1),
  revision: integer('revision').notNull().default(0),
  updatedAt: integer('updated_at').notNull().default(0),
});

export type GameRow = typeof games.$inferSelect;
export type NewGameRow = typeof games.$inferInsert;

export type ShelfRow = typeof shelves.$inferSelect;
export type NewShelfRow = typeof shelves.$inferInsert;

export type GameShelfRow = typeof gameShelves.$inferSelect;
export type NewGameShelfRow = typeof gameShelves.$inferInsert;

export type DeletedGameRow = typeof deletedGames.$inferSelect;
export type NewDeletedGameRow = typeof deletedGames.$inferInsert;

export type AppSettingsRow = typeof appSettings.$inferSelect;
export type NewAppSettingsRow = typeof appSettings.$inferInsert;
