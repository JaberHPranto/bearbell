import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': fromRoot('./src'),
      '@shared': fromRoot('./shared'),
      '@db': fromRoot('./db'),
    },
  },
  plugins: [
    // Must run before the React plugin so generated routes are picked up.
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
    }),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Bearbell',
        short_name: 'Bearbell',
        description: 'Personal strength training logger with Kuma.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FEF6EE',
        theme_color: '#F2701F',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Push and notification-click handlers for the reminders (the generated worker can't hold them).
        importScripts: ['push-sw.js'],
        // App shell and fonts are precached; Kuma art is cached on first use.
        globPatterns: ['**/*.{js,css,html,woff2}'],
        // Only precache the Latin font subsets; other scripts load on demand if ever needed.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,vietnamese,hebrew}-*.woff2'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/kuma/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'kuma-art',
              expiration: { maxEntries: 80 },
            },
          },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'shared/**/*.test.ts'],
    environment: 'node',
  },
});
