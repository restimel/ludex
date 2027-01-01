import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from './sources';
import {
    filterCatalog,
    filterChoices,
    filtersFromQuery,
    filtersToQuery,
    type CatalogFilters,
} from './filter';

function entry(id: string, extra: Partial<CatalogEntry>): CatalogEntry {
    return {
        id,
        path: id,
        title: { fr: id },
        languages: ['fr'],
        players: { min: 2, max: 4 },
        baseUrl: `https://host/${id}/`,
        coverUrl: null,
        source: 'games/',
        indexUrl: 'https://host/index.json',
        ...extra,
    };
}

const entries = [
    entry('lighthouse', {
        title: { fr: 'La Forêt et le Phare' },
        publisher: 'BRUME',
        designers: ['Ada Démo'],
        players: { min: 2, max: 5 },
        duration: { min: 20, max: 30 },
    }),
    entry('orchard', {
        title: { fr: 'Verger', en: 'Orchard' },
        publisher: 'Ludex',
        players: { min: 2, max: 4 },
        duration: { min: 45, max: 60 },
    }),
    entry('solo', { players: { min: 1, max: 1 } }),
];

const none: CatalogFilters = { text: '', players: null, publisher: null };
const ids = (filters: Partial<CatalogFilters>) =>
    filterCatalog(entries, { ...none, ...filters }).map((game) => game.id);

describe('filterCatalog', () => {
    it('matches the title in any language, the publisher and the designers, without accents', () => {
        expect(ids({ text: 'foret' })).toEqual(['lighthouse']);
        expect(ids({ text: 'orchard' })).toEqual(['orchard']);
        expect(ids({ text: 'ada demo' })).toEqual(['lighthouse']);
        expect(ids({ text: 'brume phare' })).toEqual(['lighthouse']);
    });

    it('filters by number of players and publisher', () => {
        expect(ids({ players: 5 })).toEqual(['lighthouse']);
        expect(ids({ players: 1 })).toEqual(['solo']);
        expect(ids({ publisher: 'Ludex' })).toEqual(['orchard']);
    });

    it('keeps everything without filters', () => {
        expect(ids({})).toEqual(['lighthouse', 'orchard', 'solo']);
    });
});

describe('filter choices and query', () => {
    it('offers the player counts and publishers of the catalog', () => {
        expect(filterChoices(entries)).toEqual({
            players: [1, 2, 3, 4, 5],
            publishers: ['BRUME', 'Ludex'],
        });
    });

    it('round-trips through the URL query', () => {
        const filters = { text: 'foret', players: 4, publisher: 'BRUME' };
        expect(filtersFromQuery(filtersToQuery(filters))).toEqual(filters);
        expect(filtersToQuery(none)).toEqual({});
        expect(filtersFromQuery({ players: 'abc' }).players).toBeNull();
    });
});
