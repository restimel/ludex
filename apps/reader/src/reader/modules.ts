import { matches, type Module, type Package } from '@ludex/format';

/*
 * Which modules the reader can turn on, given the player counts and the
 * modules already on. A module is offered when its condition is true for
 * every player count. It can be turned on when its required modules are on
 * and no incompatible module is on.
 */

export interface ModuleOption {
    module: Module;
    /** Offered for these player counts (and the other active modules). */
    offered: boolean;
    active: boolean;
    /** Required modules that are not active. */
    missing: string[];
    /** Active modules that this one is incompatible with. */
    conflicts: string[];
}

function offered(
    module: Module,
    players: readonly number[],
    modules: ReadonlySet<string>,
): boolean {
    return players.every((count) => matches(module.when, { players: [count], modules }));
}

function incompatible(first: Module, second: Module): boolean {
    return (
        (first.incompatibleWith?.includes(second.id) ?? false) ||
        (second.incompatibleWith?.includes(first.id) ?? false)
    );
}

/**
 * Keep the wanted modules that can be active together, in package order.
 * When two wanted modules are incompatible, the first one in the package wins.
 */
export function activeModules(
    pkg: Package,
    players: readonly number[],
    wanted: Iterable<string>,
): string[] {
    const modules = pkg.modules ?? [];
    const wantedIds = new Set(wanted);
    let active = new Set<string>();
    /* Requirements can point to a later module: repeat until nothing changes. */
    for (let pass = 0; pass <= modules.length; pass += 1) {
        const next = new Set<string>();
        for (const module of modules) {
            if (!wantedIds.has(module.id)) {
                continue;
            }
            const ok =
                offered(module, players, active) &&
                (module.requires ?? []).every((id) => active.has(id)) &&
                !modules.some((other) => next.has(other.id) && incompatible(module, other));
            if (ok) {
                next.add(module.id);
            }
        }
        const stable = next.size === active.size && [...next].every((id) => active.has(id));
        active = next;
        if (stable) {
            break;
        }
    }
    return modules.filter((module) => active.has(module.id)).map((module) => module.id);
}

export function moduleOptions(
    pkg: Package,
    players: readonly number[],
    active: readonly string[],
): ModuleOption[] {
    const activeIds = new Set(active);
    const modules = pkg.modules ?? [];
    return modules.map((module) => ({
        module,
        offered: offered(module, players, activeIds),
        active: activeIds.has(module.id),
        missing: (module.requires ?? []).filter((id) => !activeIds.has(id)),
        conflicts: modules
            .filter((other) => activeIds.has(other.id) && incompatible(module, other))
            .map((other) => other.id),
    }));
}
