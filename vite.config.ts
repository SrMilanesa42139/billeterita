/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

// = nombre del repositorio en GitHub Pages
const BASE = '/billeterita/';
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        name: 'Billeterita',
        short_name: 'Billeterita',
        description: 'Tus gastos, cuentas, cuotas y metas en pesos y dólares.',
        lang: 'es-AR',
        display: 'standalone',
        start_url: BASE,
        scope: BASE,
        theme_color: '#1D4ED8',
        background_color: '#F3F5FA',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Notificaciones de débitos (eventos push y clic), en public/push-sw.js.
        importScripts: ['push-sw.js'],
        // Solo la fuente latina (las demás no se usan en español).
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/inter-latin-*.woff2'],
        navigateFallback: `${BASE}index.html`,
        // Los datos van en IndexedDB: nunca cachear la API de Supabase ni la del dólar.
        navigateFallbackDenylist: [/^\/rest\//, /^\/auth\//],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
