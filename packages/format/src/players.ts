import { matches, type Configuration } from './conditions.ts';
import type { Package, Quantity, Section } from './schema.ts';

/*
 * How the rules change with the number of players. Two player counts have
 * the same rules when every condition and quantity of the package gives the
 * same result for both. They have close rules when they differ only by the
 * setup and the components sections, the components, the scenes, the
 * glossary, the modules offered, and the elements marked `minor`.
 */

export interface PlayerGroups {
    /** Player counts with the same rules, from the smallest count. */
    same: number[][];
    /** Player counts with close rules. Each group is made of whole groups of `same`. */
    close: number[][];
}

/* Top-level sections whose differences are minor: they change before the game starts. */
const SETUP_TYPES = new Set<Section['type']>(['setup', 'components']);

function quantityFor(quantity: Quantity | undefined, players: number): number | null {
    if (quantity == null || typeof quantity === 'number') {
        return quantity ?? null;
    }
    return quantity.find((entry) => entry.players.includes(players))?.count ?? null;
}

/* What the package shows for one player count: every result, and the results of major differences. */
function signatures(pkg: Package, config: Configuration): { all: string; major: string } {
    const all: unknown[] = [];
    const major: unknown[] = [];
    const add = (value: unknown, minor: boolean): void => {
        all.push(value);
        if (!minor) {
            major.push(value);
        }
    };
    const players = config.players[0] ?? 0;

    for (const module of pkg.modules ?? []) {
        add(matches(module.when, config), true);
    }
    for (const component of pkg.components ?? []) {
        const shown = matches(component.when, config);
        add(shown ? quantityFor(component.quantity, players) : false, true);
    }
    for (const zone of (pkg.scenes ?? []).flatMap((scene) => scene.zones)) {
        add(matches(zone.when, config), true);
    }
    for (const term of pkg.glossary ?? []) {
        add(matches(term.when, config), true);
    }

    /* A hidden element hides its content: its content is not compared. */
    const visit = (section: Section, inherited: boolean): void => {
        const minor = inherited || section.minor === true;
        const shown = matches(section.when, config);
        add(shown, minor);
        if (!shown) {
            return;
        }
        for (const step of section.steps ?? []) {
            const stepMinor = minor || step.minor === true;
            const stepShown = matches(step.when, config);
            add(stepShown, stepMinor);
            if (stepShown) {
                for (const block of step.blocks ?? []) {
                    add(matches(block.when, config), stepMinor || block.minor === true);
                }
            }
        }
        for (const child of section.children ?? []) {
            visit(child, minor);
        }
    };
    for (const section of pkg.sections) {
        visit(section, SETUP_TYPES.has(section.type));
    }

    return { all: JSON.stringify(all), major: JSON.stringify(major) };
}

function partition(counts: number[], key: (players: number) => string): number[][] {
    const groups = new Map<string, number[]>();
    for (const players of counts) {
        const id = key(players);
        groups.set(id, [...(groups.get(id) ?? []), players]);
    }
    return [...groups.values()];
}

/**
 * Group the player counts of the game by how much their rules differ.
 * `modulesFor` gives the active modules for a player count: the modules
 * change what the rules show.
 */
export function playerGroups(
    pkg: Package,
    modulesFor: (players: number) => ReadonlySet<string> = () => new Set(),
): PlayerGroups {
    const { min, max } = pkg.game.players;
    const counts = Array.from({ length: max - min + 1 }, (_, index) => min + index);
    const results = new Map(
        counts.map((players) => [
            players,
            signatures(pkg, { players: [players], modules: modulesFor(players) }),
        ]),
    );
    return {
        same: partition(counts, (players) => results.get(players)?.all ?? ''),
        close: partition(counts, (players) => results.get(players)?.major ?? ''),
    };
}

/** The counts, with runs of consecutive counts as ranges: "2–4, 6". */
export function countsLabel(counts: readonly number[]): string {
    const sorted = [...new Set(counts)].sort((first, second) => first - second);
    const runs: number[][] = [];
    for (const count of sorted) {
        const run = runs.at(-1);
        if (run != null && run.at(-1) === count - 1) {
            run.push(count);
        } else {
            runs.push([count]);
        }
    }
    return runs
        .map((run) => (run.length === 1 ? String(run[0]) : `${run[0]}–${run.at(-1)}`))
        .join(', ');
}

/** The group that holds a player count, or the count alone. */
export function groupOf(groups: readonly number[][], players: number): number[] {
    return groups.find((group) => group.includes(players)) ?? [players];
}
