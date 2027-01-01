import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

/*
 * One test run for the whole monorepo. Tests sit next to the code they cover
 * (`*.test.ts`). Node by default; a file that needs a DOM asks for it with
 * `// @vitest-environment jsdom`.
 */
export default defineConfig({
    plugins: [vue()],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./apps/reader/src', import.meta.url)),
        },
    },
    test: {
        include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts'],
        environment: 'node',
        /* npm run test:coverage. Only the TypeScript logic: the views are covered by the e2e tests. */
        coverage: {
            provider: 'v8',
            include: ['packages/*/src/**/*.ts', 'apps/*/src/**/*.ts'],
            exclude: ['**/*.test.ts', '**/*.d.ts', '**/i18n/locales/**'],
            reporter: ['text-summary', 'html'],
        },
    },
});
