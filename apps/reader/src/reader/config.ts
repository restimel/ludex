import {
    groupOf,
    playerGroups,
    type Configuration,
    type Package,
    type PlayerGroups,
} from '@ludex/format';
import { activeModules } from './modules';

/*
 * What the reader chose for a game: language of the rules, number of
 * players, active modules. It lives in the URL query (`?lang=fr&p=4&m=chef`)
 * so a link opens the same rules, and the last choice per game is kept in
 * localStorage.
 *
 * The reader can also read for a group of player counts with close rules
 * (`p=3,4,5`): the rules then show what differs for each count.
 */

export interface ReadingConfig {
    lang: string;
    /** One player count, or a group of counts with close rules. */
    players: number[];
    modules: string[];
}

export type Query = Record<string, string | null | (string | null)[] | undefined>;

const STORAGE_PREFIX = 'ludex.game.';

function first(value: Query[string]): string | undefined {
    const item = Array.isArray(value) ? value[0] : value;
    return item ?? undefined;
}

/** How the rules change with the number of players, with these modules wanted. */
export function readingGroups(pkg: Package, modules: readonly string[]): PlayerGroups {
    return playerGroups(pkg, (players) => new Set(activeModules(pkg, [players], modules)));
}

/**
 * Make a configuration valid for the package: known language, player count
 * in range, compatible modules. Several player counts must be a group of
 * close rules, else only the first one is kept.
 */
export function normalizeConfig(pkg: Package, wanted: Partial<ReadingConfig>): ReadingConfig {
    const lang =
        wanted.lang != null && pkg.languages.includes(wanted.lang)
            ? wanted.lang
            : (pkg.languages[0] ?? '');
    const { min, max } = pkg.game.players;
    /* A configuration stored before groups has a single number. */
    const counts = [wanted.players ?? []]
        .flat()
        .filter((count): count is number => Number.isInteger(count));
    const first = counts[0] == null ? min : Math.min(max, Math.max(min, counts[0]));
    let players = [first];
    if (counts.length > 1) {
        const group = groupOf(readingGroups(pkg, wanted.modules ?? []).close, first);
        const wantedSet = new Set(counts);
        if (group.length === wantedSet.size && group.every((count) => wantedSet.has(count))) {
            players = group;
        }
    }
    return { lang, players, modules: activeModules(pkg, players, wanted.modules ?? []) };
}

export function configFromQuery(query: Query): Partial<ReadingConfig> | null {
    const players = first(query.p);
    if (players == null) {
        return null;
    }
    const modules = first(query.m);
    return {
        lang: first(query.lang),
        players: players.split(',').map(Number),
        modules: modules == null || modules === '' ? [] : modules.split(','),
    };
}

export function configToQuery(config: ReadingConfig): Record<string, string> {
    const query: Record<string, string> = { lang: config.lang, p: config.players.join(',') };
    if (config.modules.length > 0) {
        query.m = config.modules.join(',');
    }
    return query;
}

export function storedConfig(gameId: string): Partial<ReadingConfig> | null {
    try {
        const raw = localStorage.getItem(STORAGE_PREFIX + gameId);
        return raw == null ? null : (JSON.parse(raw) as Partial<ReadingConfig>);
    } catch {
        return null;
    }
}

export function storeConfig(gameId: string, config: ReadingConfig): void {
    localStorage.setItem(STORAGE_PREFIX + gameId, JSON.stringify(config));
}

export function toConfiguration(config: ReadingConfig): Configuration {
    return { players: config.players, modules: new Set(config.modules) };
}
