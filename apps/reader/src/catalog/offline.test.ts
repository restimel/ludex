import { describe, expect, it } from 'vitest';
import type { Package } from '@ludex/format';
import { offlineUrls } from './offline';
import type { LoadedGame } from './sources';

const name = { fr: 'x' };

describe('offlineUrls', () => {
    it('lists the JSON files that lead to the game, then every image, once', () => {
        const pkg = {
            format: 1,
            id: 'orchard',
            languages: ['fr', 'en'],
            game: { title: name, players: { min: 2, max: 5 } },
            assets: [
                { id: 'a', path: 'assets/a.webp', width: 1, height: 1 },
                {
                    id: 'b',
                    path: 'assets/b.webp',
                    width: 1,
                    height: 1,
                    localized: { en: 'assets/b-en.webp' },
                },
                { id: 'c', path: 'assets/a.webp', width: 1, height: 1 },
            ],
            sections: [{ id: 'main', title: name }],
        } satisfies Package;
        const game = {
            pkg,
            warnings: [],
            entry: {
                id: 'orchard',
                path: 'orchard',
                title: name,
                languages: ['fr'],
                players: { min: 2, max: 5 },
                baseUrl: 'https://host/games/orchard/',
                coverUrl: null,
                source: 'games/',
                indexUrl: 'https://host/games/index.json',
            },
        } satisfies LoadedGame;
        expect(offlineUrls(game, 'https://host/config.json')).toEqual([
            'https://host/config.json',
            'https://host/games/index.json',
            'https://host/games/orchard/ludex.json',
            'https://host/games/orchard/assets/a.webp',
            'https://host/games/orchard/assets/b.webp',
            'https://host/games/orchard/assets/b-en.webp',
        ]);
    });
});
