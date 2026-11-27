# Database Architecture — Personal Self-Hosted Cloudflare D1 + Drizzle ORM 1.0 RC

This is an open-source, **personal single-owner game library tracker**. Each user deploys their own instance to Cloudflare's free tier and connects their own **Cloudflare D1** SQLite database—no shared multi-tenant accounts or external auth provider required.

The stack uses **Solid 2.0 Start mode** (`ssr: false` + `"use server"` RPC functions), **Cloudflare Workers with Static Assets**, **Cloudflare D1**, **Drizzle ORM 1.0 RC**, and **local-first browser IndexedDB** (`unstorage`) with 3-way conflict merging.

- Static SPA pages are served from Cloudflare's free CDN (`ssr: false`).
- Only `"use server"` RPC calls (`/_server`) invoke the Worker and query your D1 database.
- Browser-only preferences & media stay strictly on-device (never synced to D1):
  - **UI Theme** (`localStorage`)
  - **Sample onboarding banner state (`sampleMode`)** (browser IndexedDB)
  - **Custom uploaded cover images** (`game-cover-override:*` + `cover-asset:*` in IndexedDB; remote `https://` artwork URLs remain intact in D1 for your other devices)
  - **View/filter/sidebar state** (URL query params + `localStorage`)

---

## Relational Table Layout (`src/server/db/schema.ts`)

```text
Cloudflare D1 (SQLite)
├── games               # One row per game in your personal library
├── shelves             # Custom shelf / collection definitions
├── game_shelves        # Many-to-many join table (games <-> shelves, ON DELETE CASCADE)
├── deleted_games       # Deletion tombstones for cross-device 3-way merge conflict resolution
└── app_settings        # Singleton sync metadata (revision, updated_at)
```

### `games`
One normalized SQL row per tracked game (14 core columns, no redundant search-index or sort-order churn).
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `TEXT PRIMARY KEY` | Game UUID. |
| `title` | `TEXT NOT NULL` | Display title. |
| `status` | `TEXT NOT NULL` | `playing`, `backlog`, `completed`, `wishlist`, `dropped`. |
| `platforms` | `TEXT (JSON)` | Normalized `string[]` of available platforms. |
| `playing_on` | `TEXT NOT NULL` | Storefront / hardware (e.g. `Steam`, `PS5`, `Steam Deck`, `Emulation`). |
| `playtime_hours` | `REAL` | Nullable playtime in hours (supports decimals like `4.5`). |
| `completed_at` | `TEXT NOT NULL` | Completion date (`YYYY-MM-DD`) or `''`. |
| `release_date` | `TEXT NOT NULL` | Release date (`YYYY-MM-DD`) or `''`. |
| `notes` | `TEXT NOT NULL` | Personal play notes. |
| `cover_url` | `TEXT NOT NULL` | Remote `https://` artwork URL (device-local uploads stay in IndexedDB). |
| `source_provider` / `source_external_id` | `TEXT` | Upstream API provenance (`rawg`, `cheapshark`, etc.). |
| `created_at` / `updated_at` | `INTEGER NOT NULL` | Unix epoch ms (`pull()` orders by `created_at DESC, id ASC`). |

### `shelves` & `game_shelves`
- **`shelves`**: `name` (PK), `sort_order`, `created_at`.
- **`game_shelves`**: composite PK `(game_id, shelf_name)` with foreign keys cascading on game or shelf deletion.

### `deleted_games` & `app_settings`
- **`deleted_games`**: `game_id` (PK), `deleted_at` — preserves tombstones for offline-first 3-way merge across desktop and phone.
- **`app_settings`**: singleton row (`id = 1`) storing sync `revision` and `updated_at`.

---

## Differential Sync & Free-Tier Efficiency

[`DrizzleLibraryRepository`](../src/server/db/library-d1.ts) diffs incoming sync snapshots against existing D1 rows before writing:
- Adding 1 game or editing 1 game's status, playtime, or notes writes **only that 1 row** in `games` + the `app_settings` revision row (2 SQL statements total).
- Bulk upserts and deletes are automatically chunked to stay strictly within Cloudflare D1's **100-bound-parameter** per-query limit and **50-statement** free-tier invocation limit.

---

## Local Development Workflow

1. Generate SQL migrations whenever `src/server/db/schema.ts` changes:
   ```bash
   pnpm db:generate
   ```
2. Apply migrations to your local D1 SQLite database (managed automatically by Miniflare / Wrangler):
   ```bash
   pnpm db:migrate:local
   ```
3. Start the app (runs Vite + local Cloudflare Workers + local D1 in one command):
   ```bash
   pnpm dev
   ```

---

## Self-Hosting on Cloudflare Free Tier (Bring Your Own D1)

1. Install dependencies and log in to your Cloudflare account:
   ```bash
   pnpm install
   pnpm exec wrangler login
   ```
2. Create your personal D1 database:
   ```bash
   pnpm exec wrangler d1 create player-log-db
   ```
3. Copy the returned `database_id` into `wrangler.jsonc` (`d1_databases[0].database_id`).
4. Apply the Drizzle schema migrations to your remote D1 database:
   ```bash
   pnpm db:migrate:remote
   ```
5. Build and deploy:
   ```bash
   pnpm deploy
   ```
6. *(Optional)* Put your deployed `*.workers.dev` URL or custom domain behind **Cloudflare Zero Trust / Access** (free for up to 50 users) if you want login protection in front of your personal instance.
