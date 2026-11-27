/// <reference types="vite/client" />
/// <reference types="@cloudflare/workers-types" />
/// <reference types="@solidjs/vite-plugin/virtual-modules" />
/// <reference types="../file-routes.d.ts" />

interface CloudflareEnv {
  readonly DB: D1Database;
}

interface ImportMetaEnv {
  readonly VITE_RAWG_API_KEY?: string;
  readonly VITE_USE_SIMULATED_SYNC?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
