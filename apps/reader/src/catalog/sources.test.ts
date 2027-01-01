import { describe, expect, it } from 'vitest';
import { loadCatalog, type Fetcher } from './sources';

const entry = (id: string) => ({
    id,
    path: id,
    title: { fr: id },
    languages: ['fr'],
    players: { min: 2, max: 4 },
    cover: `${id}/cover.webp`,
});

function fetcher(files: Record<string, unknown>): Fetcher {
    return (url) =>
        url in files ? Promise.resolve(files[url]) : Promise.reject(new Error('HTTP 404'));
}

describe('loadCatalog', () => {
    it('merges the sources and resolves URLs against each index', async () => {
        const catalog = await loadCatalog(
            'https://host/app/config.json',
            fetcher({
                'https://host/app/config.json': {
                    sources: ['games/', 'https://other/ludex/', 'missing/'],
                },
                'https://host/app/games/index.json': { format: 1, packages: [entry('orchard')] },
                'https://other/ludex/index.json': {
                    format: 1,
                    packages: [entry('orchard'), entry('demo')],
                },
            }),
        );
        expect(catalog.entries.map((game) => [game.id, game.baseUrl, game.coverUrl])).toEqual([
            [
                'orchard',
                'https://host/app/games/orchard/',
                'https://host/app/games/orchard/cover.webp',
            ],
            ['demo', 'https://other/ludex/demo/', 'https://other/ludex/demo/cover.webp'],
        ]);
        expect(catalog.errors).toEqual([
            { source: 'https://other/ludex/', message: 'Duplicate game "orchard".' },
            { source: 'missing/', message: 'HTTP 404' },
        ]);
    });
});
