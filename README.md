# PlayerLog

> **Work in Progress:** PlayerLog is currently under active development — features, schema, and UI are still evolving.

A simple, fast, offline-first personal video game library and backlog tracker built with **Solid 2.0**, **Tailwind CSS v4**, **Drizzle ORM 1.0 RC**, and **Cloudflare D1**.

Track what you're playing, organize your backlog, wishlist, and custom shelves, and keep personal notes and playtime across devices — with instant local IndexedDB storage and optional self-hosted sync on Cloudflare's free tier (bring your own D1 database).

## Stack

- **Frontend:** Solid 2.0 + Vite 8 + Tailwind CSS v4 + `@ui-sdk/solid`
- **Local-First Storage:** `unstorage` + IndexedDB (`idb-keyval`) with cross-tab `BroadcastChannel` sync & 3-way conflict resolution
- **Backend / Database:** Solid 2.0 Start mode `"use server"` functions running on Cloudflare Workers + **Cloudflare D1** via **Drizzle ORM `1.0.0-rc`**
- **Normalized D1 Tables:** `games`, `shelves`, `game_shelves`, `deleted_games`, `app_settings` (see [`docs/database.md`](docs/database.md))

## Quick Start (Local Development)

```bash
pnpm install
cp .env.example .env.local   # Optional: add VITE_RAWG_API_KEY (CheapShark works with zero keys)
pnpm db:migrate:local        # Applies Drizzle SQL migrations to local D1
pnpm dev                     # Starts Vite + local Cloudflare Worker + local D1 on http://localhost:3000
```

## Self-Hosting on Cloudflare Free Tier

```bash
pnpm exec wrangler login
pnpm exec wrangler d1 create player-log-db
# Paste the returned database_id into wrangler.jsonc
pnpm db:migrate:remote
pnpm deploy
```

> **Tip:** Since this is a personal single-owner instance, you can optionally protect your deployed Worker URL using **Cloudflare Access (Zero Trust)** at the edge with zero app-level auth code.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run Vite dev server + local Cloudflare Worker & D1 (`http://localhost:3000`) |
| `pnpm build` | Build static SPA (`dist/client`) and Cloudflare Worker (`dist/server`) |
| `pnpm deploy` | Build and deploy to Cloudflare Workers with Static Assets + D1 |
| `pnpm db:generate` | Generate Drizzle ORM SQL migrations from `src/server/db/schema.ts` |
| `pnpm db:migrate:local` | Apply Drizzle migrations to the local D1 database |
| `pnpm db:migrate:remote` | Apply Drizzle migrations to your remote Cloudflare D1 database |
| `pnpm test` | Run Vitest suite |
| `pnpm lint` | Run `oxlint src` |
