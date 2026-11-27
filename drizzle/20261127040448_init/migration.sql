CREATE TABLE `app_settings` (
	`id` integer PRIMARY KEY DEFAULT 1,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `deleted_games` (
	`game_id` text PRIMARY KEY,
	`deleted_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `game_shelves` (
	`game_id` text NOT NULL,
	`shelf_name` text NOT NULL,
	CONSTRAINT `game_shelves_pk` PRIMARY KEY(`game_id`, `shelf_name`),
	CONSTRAINT `fk_game_shelves_game_id_games_id_fk` FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_game_shelves_shelf_name_shelves_name_fk` FOREIGN KEY (`shelf_name`) REFERENCES `shelves`(`name`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY,
	`title` text NOT NULL,
	`status` text NOT NULL,
	`platforms` text NOT NULL,
	`playing_on` text DEFAULT '' NOT NULL,
	`playtime_hours` real,
	`completed_at` text DEFAULT '' NOT NULL,
	`release_date` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`cover_url` text DEFAULT '' NOT NULL,
	`source_provider` text,
	`source_external_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shelves` (
	`name` text PRIMARY KEY,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
