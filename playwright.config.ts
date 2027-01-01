import { defineConfig } from '@playwright/test';

/*
 * End-to-end tests (npm run e2e). Each server runs on its own port with
 * LUDEX_SOURCES=fixtures, so the tests only use the packages committed in
 * packages/format/fixtures, never the private packages of games/.
 *
 * - reader: the dev server of the reader;
 * - reader-offline: the built reader with its service worker (vite preview).
 */
const READER = 'http://localhost:4317/';
const READER_BUILT = 'http://localhost:4319/';
const env = { LUDEX_SOURCES: 'fixtures' };
const reuseExistingServer = process.env.CI == null;

export default defineConfig({
    testDir: 'e2e',
    fullyParallel: true,
    forbidOnly: process.env.CI != null,
    retries: process.env.CI == null ? 0 : 1,
    reporter: process.env.CI == null ? 'list' : [['list'], ['html', { open: 'never' }]],
    use: {
        locale: 'en-US',
        viewport: { width: 1440, height: 1000 },
        trace: 'retain-on-failure',
    },
    projects: [
        {
            name: 'reader',
            testMatch: 'reader/**/*.spec.ts',
            testIgnore: 'reader/offline.spec.ts',
            use: { baseURL: READER },
        },
        {
            name: 'reader-offline',
            testMatch: 'reader/offline.spec.ts',
            use: { baseURL: READER_BUILT },
        },
    ],
    webServer: [
        {
            command: 'npx vite apps/reader --port 4317 --strictPort',
            url: `${READER}config.json`,
            env,
            reuseExistingServer,
        },
        {
            command:
                'npx vite build apps/reader --logLevel warn && npx vite preview apps/reader --port 4319 --strictPort',
            url: `${READER_BUILT}config.json`,
            env,
            reuseExistingServer,
            timeout: 120_000,
        },
    ],
});
