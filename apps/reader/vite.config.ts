import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';
import { ludexSources } from '../../scripts/vite-ludex-sources.ts';

/*
 * Offline reading. The app shell is precached. Package data (config.json,
 * index.json, ludex.json) goes to the network first, so a new version of the
 * rules shows up, and falls back to the cache offline. Images rarely change:
 * cache first. The patterns are inlined into the service worker, so they
 * cannot use variables of this file.
 */
const pwa = VitePWA({
    registerType: 'autoUpdate',
    injectRegister: 'auto',
    includeAssets: ['icons/*'],
    manifest: {
        name: 'Ludex',
        short_name: 'Ludex',
        description: 'Learn the rules of a board game, step by step.',
        lang: 'fr',
        start_url: '.',
        display: 'standalone',
        background_color: '#fbf8f3',
        theme_color: '#b3261e',
        icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
                src: 'icons/icon-maskable-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
            },
        ],
    },
    workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\.json$/, /^\/(games|fixtures|examples)\//],
        runtimeCaching: [
            {
                urlPattern: ({ url }) => /\/(config|index|ludex)\.json$/.test(url.pathname),
                handler: 'NetworkFirst',
                options: {
                    /* Also written by src/catalog/offline.ts. */
                    cacheName: 'ludex-data',
                    networkTimeoutSeconds: 4,
                    cacheableResponse: { statuses: [0, 200] },
                },
            },
            {
                urlPattern: ({ url }) => /\.(webp|png|jpe?g|gif|avif|svg)$/i.test(url.pathname),
                handler: 'CacheFirst',
                options: {
                    /* Also written by src/catalog/offline.ts. */
                    cacheName: 'ludex-images',
                    expiration: { maxEntries: 5000, maxAgeSeconds: 90 * 24 * 60 * 60 },
                    cacheableResponse: { statuses: [0, 200] },
                },
            },
        ],
    },
});

export default defineConfig({
    plugins: [vue(), ludexSources(), pwa],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
});
