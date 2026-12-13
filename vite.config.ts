import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import themeColors from './src/ui/theme-colors.json' with { type: 'json' };

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
// The release workflow passes APP_VERSION and APP_COMMIT into the build (CI-03 step 7, APP-04).
const version = process.env.APP_VERSION ?? pkg.version;
const commit = process.env.APP_COMMIT ?? 'dev';

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commit),
  },
  build: { target: 'es2022', sourcemap: true },
  plugins: [
    preact(),
    {
      name: 'theme-color',
      transformIndexHtml: (html: string) => html.replace('%THEME_COLOR%', themeColors.paper),
    },
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'theme-init.js'],
      manifest: {
        name: 'Universal Plotting App',
        short_name: 'Plotting',
        description: 'A digital universal plotting sheet for celestial and traditional navigation.',
        theme_color: themeColors.paper,
        background_color: themeColors.paper,
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        navigateFallbackDenylist: [/^\/healthz/],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
