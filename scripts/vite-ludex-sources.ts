import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Connect, Plugin } from 'vite';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/*
 * Development and preview only: serve the Ludex sources that live outside
 * the app. `games/` holds the private packages (ignored by git), `fixtures/`
 * the small demo package of the tests and `examples/` the showcase package.
 * In production, config.json lists wherever the packages are deployed.
 */
const ALL_SOURCES: Record<string, string> = {
    '/games/': resolve(ROOT, 'games'),
    '/fixtures/': resolve(ROOT, 'packages/format/fixtures'),
    '/examples/': resolve(ROOT, 'examples'),
};

/*
 * LUDEX_SOURCES picks the sources, comma-separated (`fixtures`, or
 * `games,fixtures,examples`, the default). The end-to-end tests use `fixtures` only,
 * so they do not depend on the private packages of games/.
 */
const DEV_SOURCES = Object.fromEntries(
    Object.entries(ALL_SOURCES).filter(([prefix]) =>
        (process.env.LUDEX_SOURCES ?? 'games,fixtures,examples')
            .split(',')
            .some((name) => prefix === `/${name.trim()}/`),
    ),
);

const DEV_CONFIG = JSON.stringify({
    sources: Object.keys(DEV_SOURCES).map((prefix) => prefix.slice(1)),
});

const CONTENT_TYPES: Record<string, string> = {
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
};

const serveSources: Connect.NextHandleFunction = (request, response, next) => {
    const url = decodeURIComponent((request.url ?? '').split('?')[0] ?? '');
    if (url === '/config.json') {
        response.setHeader('Content-Type', 'application/json');
        response.end(DEV_CONFIG);
        return;
    }
    const prefix = Object.keys(DEV_SOURCES).find((key) => url.startsWith(key));
    if (prefix == null) {
        next();
        return;
    }
    const folder = DEV_SOURCES[prefix] ?? '';
    const file = resolve(folder, url.slice(prefix.length));
    /* Never serve a file outside the source folder. */
    if (!file.startsWith(folder + sep) || !existsSync(file) || !statSync(file).isFile()) {
        response.statusCode = 404;
        response.end();
        return;
    }
    response.setHeader('Content-Type', CONTENT_TYPES[extname(file)] ?? 'application/octet-stream');
    createReadStream(file).pipe(response);
};

export function ludexSources(): Plugin {
    return {
        name: 'ludex-dev-sources',
        configureServer(server) {
            server.middlewares.use(serveSources);
        },
        configurePreviewServer(server) {
            server.middlewares.use(serveSources);
        },
    };
}
