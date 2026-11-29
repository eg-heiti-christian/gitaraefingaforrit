import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { alphaTab } from '@coderline/alphatab-vite';

export default defineConfig({
  // alphaTab: serves its worker and audio worklet, and copies its music font
  // and soundfont into public/ (font/, soundfont/; git-ignored).
  plugins: [react(), tailwindcss(), alphaTab()],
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
