import { localize } from '@ludex/format';
import { normalize } from '@/reader/search';
import type { CatalogEntry } from './sources';
import type { Query } from '@/reader/config';

/*
 * Catalog filters: a text query (title, publisher, designers), a number of
 * players and a publisher. They live in the URL query
 * (`?q=foret&players=4&publisher=BRUME`) so a filtered list can be shared.
 */

export interface CatalogFilters {
    text: string;
    players: number | null;
    publisher: string | null;
}

export function filtersFromQuery(query: Query): CatalogFilters {
    const value = (key: string): string | null => {
        const raw = query[key];
        const item = Array.isArray(raw) ? raw[0] : raw;
        return item == null || item === '' ? null : item;
    };
    const number = (key: string): number | null => {
        const parsed = Number(value(key));
        return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    };
    return {
        text: value('q') ?? '',
        players: number('players'),
        publisher: value('publisher'),
    };
}

export function filtersToQuery(filters: CatalogFilters): Record<string, string> {
    const query: Record<string, string> = {};
    if (filters.text.trim() !== '') {
        query.q = filters.text;
    }
    if (filters.players != null) {
        query.players = String(filters.players);
    }
    if (filters.publisher != null) {
        query.publisher = filters.publisher;
    }
    return query;
}

export function hasFilters(filters: CatalogFilters): boolean {
    return Object.keys(filtersToQuery(filters)).length > 0;
}

/** Every text of an entry the query can match: titles in all languages, publisher, designers. */
function haystack(entry: CatalogEntry): string {
    return normalize(
        [...Object.values(entry.title), entry.publisher ?? '', ...(entry.designers ?? [])].join(
            ' ',
        ),
    );
}

export function filterCatalog(
    entries: readonly CatalogEntry[],
    filters: CatalogFilters,
): CatalogEntry[] {
    const words = normalize(filters.text).split(/\s+/).filter(Boolean);
    return entries.filter((entry) => {
        const text = haystack(entry);
        if (!words.every((word) => text.includes(word))) {
            return false;
        }
        const { players, publisher } = filters;
        if (players != null && (players < entry.players.min || players > entry.players.max)) {
            return false;
        }
        return publisher == null || entry.publisher === publisher;
    });
}

/** Choices offered by the filters: the player counts and publishers present in the catalog. */
export function filterChoices(entries: readonly CatalogEntry[]): {
    players: number[];
    publishers: string[];
} {
    const counts = new Set<number>();
    for (const entry of entries) {
        for (let count = entry.players.min; count <= entry.players.max; count += 1) {
            counts.add(count);
        }
    }
    const publishers = new Set(entries.flatMap((entry) => entry.publisher ?? []));
    return {
        players: [...counts].sort((first, second) => first - second),
        publishers: [...publishers].sort((first, second) => first.localeCompare(second)),
    };
}

/** Title of an entry in the interface language, if the game has it. */
export function entryTitle(entry: CatalogEntry, locale: string): string {
    return localize(entry.title, locale, entry.languages);
}
