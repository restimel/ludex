import type { Condition } from './schema.ts';

/**
 * What the reader chose before reading: the player counts and the active
 * modules. Most of the time there is one player count. There are several
 * when the reader reads for a group of counts whose rules are close.
 */
export interface Configuration {
    players: readonly number[];
    modules: ReadonlySet<string>;
}

function matchesCount(
    condition: Condition,
    players: number,
    modules: ReadonlySet<string>,
): boolean {
    if ('players' in condition) {
        return condition.players.includes(players);
    }
    if ('module' in condition) {
        return modules.has(condition.module);
    }
    if ('not' in condition) {
        return !matchesCount(condition.not, players, modules);
    }
    if ('all' in condition) {
        return condition.all.every((part) => matchesCount(part, players, modules));
    }
    return condition.any.some((part) => matchesCount(part, players, modules));
}

/**
 * Whether an element with this condition is shown: its condition is true for
 * at least one of the player counts. No condition means always.
 */
export function matches(condition: Condition | undefined, config: Configuration): boolean {
    return playersWhere(condition, config).length > 0;
}

/** The player counts of the configuration for which the condition is true. */
export function playersWhere(condition: Condition | undefined, config: Configuration): number[] {
    return config.players.filter(
        (players) => condition == null || matchesCount(condition, players, config.modules),
    );
}

/** Every module id and player count that a condition mentions. */
export function conditionTerms(condition: Condition): { modules: string[]; players: number[] } {
    const modules: string[] = [];
    const players: number[] = [];
    const visit = (part: Condition): void => {
        if ('players' in part) {
            players.push(...part.players);
        } else if ('module' in part) {
            modules.push(part.module);
        } else if ('not' in part) {
            visit(part.not);
        } else {
            ('all' in part ? part.all : part.any).forEach(visit);
        }
    };
    visit(condition);
    return { modules, players };
}
