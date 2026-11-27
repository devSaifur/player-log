import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { fileRoutes } from 'filesystem-routing/vite';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

const isTest = Boolean(process.env.VITEST);

export default defineConfig({
  // Solid 2.0 Start mode in client SPA mode (`ssr: false`) with `"use server"`
  // server functions hosted on Cloudflare Workers + D1 via @cloudflare/vite-plugin.
  // Static SPA pages stay on Cloudflare's free CDN; only `/_server` RPC calls
  // invoke the Worker and query D1.
  plugins: [
    solid({
      ssr: false,
      start: { devtools: false },
      serverFunctions: true,
      extensions: ['.jsx', '.tsx'],
      diagnostics: true,
    }),
    fileRoutes({ types: true }),
    tailwindcss(),
    ...(!isTest
      ? [
          {
            // Ensure the client bundle (and its Vite + server-function manifests)
            // builds before the Cloudflare Worker SSR bundle so Solid Start's
            // prerendered SPA shell and server-function registry are complete.
            name: 'solid-cloudflare-build-order',
            apply: 'build' as const,
            buildApp: {
              order: 'pre' as const,
              async handler(builder: {
                environments: Record<string, { isBuilt?: boolean }>;
                build(env: { isBuilt?: boolean }): Promise<unknown>;
              }) {
                const client = builder.environments.client;
                if (client && !client.isBuilt) {
                  await builder.build(client);
                }
              },
            },
          },
          cloudflare({ viteEnvironment: { name: 'ssr' } }),
        ]
      : []),
  ],
  server: {
    port: 3000,
  },
  optimizeDeps: {
    exclude: ['@ui-sdk/core'],
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./vitest-setup.ts'],
    isolate: false,
  },
  build: {
    target: 'esnext',
    assetsInlineLimit: 0,
  },
});
