import { describe, expect, it } from 'vitest';
import type { Package } from '@ludex/format';
import { configFromQuery, configToQuery, normalizeConfig, type ReadingConfig } from './config';

const name = { fr: 'x', en: 'x' };
const pkg = {
    format: 1,
    id: 'test',
    languages: ['fr', 'en'],
    game: { title: name, players: { min: 2, max: 5 } },
    assets: [],
    sections: [{ id: 'main', title: name }],
    modules: [{ id: 'chef', kind: 'promo', name }],
} satisfies Package;

describe('normalizeConfig', () => {
    it('falls back to the first language and the minimum player count', () => {
        expect(normalizeConfig(pkg, { lang: 'de' })).toEqual({
            lang: 'fr',
            players: [2],
            modules: [],
        });
    });

    it('clamps the player count and drops unknown modules', () => {
        expect(
            normalizeConfig(pkg, { lang: 'en', players: [9], modules: ['chef', 'storm'] }),
        ).toEqual({
            lang: 'en',
            players: [5],
            modules: ['chef'],
        });
    });
});

describe('normalizeConfig with several player counts', () => {
    const grouped = {
        ...pkg,
        sections: [
            {
                id: 'play',
                type: 'gameplay',
                title: name,
                steps: [{ id: 'two', text: name, when: { players: [2] } }],
            },
        ],
    } satisfies Package;

    it('keeps a group of close rules', () => {
        expect(normalizeConfig(grouped, { players: [3, 4, 5] }).players).toEqual([3, 4, 5]);
    });

    it('keeps the first count of anything else', () => {
        expect(normalizeConfig(grouped, { players: [2, 3] }).players).toEqual([2]);
        expect(normalizeConfig(grouped, { players: [3, 4] }).players).toEqual([3]);
    });

    it('reads a configuration stored with a single number', () => {
        const stored = { players: 4 } as unknown as Partial<ReadingConfig>;
        expect(normalizeConfig(grouped, stored).players).toEqual([4]);
    });
});

describe('query', () => {
    it('round-trips through the URL query', () => {
        const config = { lang: 'fr', players: [4], modules: ['chef'] };
        expect(configFromQuery(configToQuery(config))).toEqual(config);
        expect(configToQuery({ ...config, modules: [] })).toEqual({ lang: 'fr', p: '4' });
    });

    it('writes a group of player counts', () => {
        const config = { lang: 'fr', players: [3, 4, 5], modules: [] };
        expect(configToQuery(config)).toEqual({ lang: 'fr', p: '3,4,5' });
        expect(configFromQuery(configToQuery(config))).toEqual(config);
    });

    it('needs a player count', () => {
        expect(configFromQuery({ lang: 'fr' })).toBeNull();
    });
});

describe('detail in the query', () => {
    it('round-trips a component or term card', async () => {
        const { detailFromQuery, detailToQuery } = await import('./detail');
        expect(detailFromQuery({ d: detailToQuery({ kind: 'comp', id: 'chef' }) })).toEqual({
            kind: 'comp',
            id: 'chef',
        });
        expect(detailFromQuery({ d: 'zone:saloon' })).toBeNull();
        expect(detailFromQuery({})).toBeNull();
    });
});
