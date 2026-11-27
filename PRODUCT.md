# Product

## Platform

web

## Users

Individual video game players managing a personal library across platforms and storefronts—tracking what they own, what they are currently playing, what sits in their backlog, what they have finished or dropped, and what is on their wishlist.

## Product Purpose

Provide a fast, private, offline-capable personal game library and backlog tracker. It exists so a player can log games, decide what to play next, and keep personal notes, playtime, and completion history without relying on storefront launchers, spreadsheets, or noisy social tracking sites. Success means capturing or looking up a game in seconds on desktop or mobile with zero account friction.

## Positioning

Local-first speed and genuine privacy by default: game data lives in browser IndexedDB with instant cross-tab sync and full offline use before any account exists, paired with optional private cloud sync backed by Cloudflare D1. Unlike social game-logging platforms or store clients, there are no social feeds, public profiles, ads, or discovery clutter.

## Operating Context

- **Desktop workflows:** Fast keyboard-driven game entry, editing, organizing, and browsing, with multiple open tabs kept synchronized automatically via `BroadcastChannel`.
- **Mobile web workflows:** Quick phone check-ins to glance at the backlog or wishlist, update a game's status, or jot down a short play note.
- **Core tracking rituals:** Moving titles across lifecycle statuses (`Playing`, `Backlog`, `Completed`, `Wishlist`, `Dropped`), recording platform/storefront ownership, logging personal notes, playtime, and completion dates, and organizing via search, filtering, sorting, and custom shelves/lists.

## Capabilities and Constraints

- **Confirmed capabilities:**
  - Manual entry first for games and their details: lifecycle status (`Playing`, `Backlog`, `Completed`, `Wishlist`, `Dropped`), platform/storefront ownership, personal notes, playtime in hours, and completion dates.
  - Search, filtering, sorting, and custom shelves/lists for navigating the library.
  - Local-first persistence in IndexedDB (`src/lib/storage.ts`, `src/lib/persisted-store.ts`, `src/components/games/games-store.tsx`) with cross-tab synchronization (`BroadcastChannel`) and full offline support.
- **Technical constraints:**
  - Static client SPA (`Solid 2.0` built-in Start mode with `ssr: false`, `Tailwind CSS v4`, `Vite 8`) emitting `dist/client`, paired with Solid `"use server"` server functions on Cloudflare Workers + D1 (`wrangler.jsonc`, Drizzle ORM 1.0 RC).
  - Interactive UI primitives are built with `@ui-sdk/solid` (`@ui-sdk/solid`, `@ui-sdk/core`).
  - The app must remain completely functional locally in the browser even when offline or disconnected from D1.
- **Deferred & explicitly undecided product facts:**
  - **Authentication scope:** Multi-user authentication for per-user D1 isolation remains open for a future milestone; local-first IndexedDB + single-profile D1 sync work immediately.
  - **Product name:** PlayerLog.
  - **External data & imports:** Third-party game database search/metadata APIs (e.g., IGDB, RAWG) and imports from external libraries/files (e.g., Steam, Playnite, CSV/JSON) remain open for future consideration.

## Evidence on Hand

- **Existing product foundation in repo:**
  - Implemented personal library and backlog workspace (`src/routes/index.tsx`, `src/components/games/`) built on `unstorage` + `idb-keyval` + `BroadcastChannel` (`src/lib/storage.ts`, `src/lib/persisted-store.ts`, `src/components/games/games-store.tsx`) using `@ui-sdk/solid` interactive primitives, with an optional built-in sample dataset (`SAMPLE_GAMES`) for first-run exploration.
  - Cloudflare D1 + Drizzle ORM 1.0 RC database schema, migrations, and `"use server"` sync/catalog RPC functions (`src/server/db/schema.ts`, `src/server/library.functions.ts`, `src/server/catalog.functions.ts`, `wrangler.jsonc`).
- **Absences future work must not fabricate:**
  - No external game catalog data, cover art assets, or third-party storefront/metadata integrations exist in the repository.
  - No finalized brand mark, custom assets beyond local UI icons, testimonials, user metrics, or live cloud sync claims exist and must not be invented.

## Product Principles

1. **Local-first by default, cloud strictly optional:** Every core library and backlog action works immediately offline in the browser with no sign-in wall; private Cloudflare D1 sync is an optional layer for multi-device convenience.
2. **Private personal utility over social noise:** Prioritize honest personal recall and backlog clarity—no social feeds, public profiles, ads, or algorithmic distractions.
3. **Low-friction capture across desktop and phone:** Support rapid keyboard-driven entry and navigation on desktop while staying effortless for quick check-ins on mobile web.
4. **Complete with manual data alone:** Core workflows must feel intentional and dependable using only user-entered game details, without assuming external metadata APIs or cover art are available.
5. **Static, isolated architecture:** Preserve zero-server static deployment (`dist/client`) and strict per-user data isolation when cloud sync is enabled.
