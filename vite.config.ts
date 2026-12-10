import preact from '@preact/preset-vite'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    preact(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      injectManifest: {
        // App shell only; the place list is fetched on demand and not precached.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
      // The glob below already covers the icons.
      includeManifestIcons: false,
      manifest: {
        id: './',
        name: 'Taupunkt',
        short_name: 'Taupunkt',
        description: 'Lüften nach Taupunkt: wann das Fenster aufgehen sollte und wie lange.',
        lang: 'de',
        start_url: './#now',
        scope: './',
        display: 'standalone',
        background_color: '#ebe9e2',
        theme_color: '#ebe9e2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/sw.ts'],
      thresholds: { 'src/domain/**': { 100: true } },
    },
  },
})
