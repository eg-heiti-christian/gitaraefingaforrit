import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { alphaTab } from '@coderline/alphatab-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const background = '#18181b';

// alphaTab's version names the cache for its font and soundfont, so an upgrade
// that changes them starts a fresh cache. Its exports map hides package.json,
// so it's read from beside the resolved entry (dist/alphaTab.js).
const alphaTabEntry = createRequire(import.meta.url).resolve('@coderline/alphatab');
const alphaTabVersion = (
  JSON.parse(readFileSync(join(dirname(alphaTabEntry), '..', 'package.json'), 'utf8')) as {
    version: string;
  }
).version;
// The app deletes older ones (UpdateBanner).
const alphaTabCache = `alphatab-assets-${alphaTabVersion}`;

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // alphaTab: serves its worker and audio worklet, and copies its music font
    // and soundfont into public/ (font/, soundfont/; git-ignored).
    alphaTab(),
    // Installable app. The service worker (builds only, not `npm run dev`)
    // caches the app shell so it opens offline; data always comes from the
    // network, so nothing a user saw is left on the device after logout.
    VitePWA({
      // A new version waits until the user presses Reload (UpdateBanner):
      // taking over an open page would delete the old lazily loaded chunks
      // (alphaTab) it may still need. For the same reason, once it takes over,
      // every open window of the app reloads, saving its running timers first;
      // those timers then stop.
      registerType: 'prompt',
      injectRegister: false,
      // globPatterns below already precaches the icons.
      includeManifestIcons: false,
      manifest: {
        name: 'Practice Tracker',
        short_name: 'Practice',
        description: 'Weekly guitar practice routine, BPM progress and tab.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: background,
        background_color: background,
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico}'],
        // The music font and soundfont are large and only needed for tab, so
        // they're cached on first use (below) rather than up front.
        globIgnores: ['font/**', 'soundfont/**'],
        // alphaTab's core chunk is ~1.3 MB.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        // The API (Better Auth included) is never answered from the cache.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/font/') || url.pathname.startsWith('/soundfont/'),
            handler: 'CacheFirst',
            options: { cacheName: alphaTabCache },
          },
        ],
      },
    }),
  ],
  define: { __ALPHATAB_CACHE__: JSON.stringify(alphaTabCache) },
  // alphaTab's core is ~1.3 MB on its own; it's loaded lazily (TabPanel), so
  // only its size is over the default limit.
  build: { chunkSizeWarningLimit: 1500 },
  server: {
    // host: true exposes the dev server on your LAN so you can test on your phone.
    host: true,
    proxy: {
      // xfwd passes the client's address on, so the API rate-limits per device.
      '/api': { target: 'http://localhost:3001', xfwd: true },
    },
  },
});
