import type { ParentProps } from 'solid-js';
import { HydrationScript } from '@solidjs/web';

export default function Document(props: ParentProps) {
  return (
    <html lang="en" class="dark" data-theme="volt">
      <head>
        <meta charset="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
        />
        <meta name="color-scheme" content="dark" />
        <meta name="theme-color" content="#1f1f21" />
        <meta name="application-name" content="PlayerLog" />
        <meta name="apple-mobile-web-app-title" content="PlayerLog" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <link rel="icon" href="/favicon.ico" />
        <link
          rel="preload"
          href="/fonts/barlow-400-core.woff2"
          as="font"
          type="font/woff2"
          crossorigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/barlow-500-core.woff2"
          as="font"
          type="font/woff2"
          crossorigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/barlow-600-core.woff2"
          as="font"
          type="font/woff2"
          crossorigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/jetbrains-mono-core.woff2"
          as="font"
          type="font/woff2"
          crossorigin="anonymous"
        />
        <title>PlayerLog — Personal Library &amp; Backlog</title>
        <HydrationScript />
      </head>
      <body class="h-dvh overflow-hidden bg-[var(--bg-canvas)] text-[var(--ink-bone)] antialiased">
        {props.children}
      </body>
    </html>
  );
}
