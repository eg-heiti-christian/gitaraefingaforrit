import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the favicon, install and home-screen icons into public/ from
// icon.svg. Run `npm run icons -w client` after changing the icon; the
// results are committed.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // The icon is already a rounded square on the app's background colour.
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#18181b' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#18181b' } },
  },
  images: ['public/icon.svg'],
});
