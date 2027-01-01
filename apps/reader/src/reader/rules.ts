import {
    conditionTerms,
    playersWhere,
    type Block,
    type Condition,
    type Configuration,
    type Module,
    type Package,
    type Section,
    type Step,
} from '@ludex/format';

/*
 * The rules as one reader sees them: only the sections, steps and blocks
 * whose condition is true for the chosen number of players and modules,
 * with each step's scene resolved and the reading order computed.
 *
 * When the reader reads for several player counts, an element is shown when
 * it and its parents are true for at least one of them. Each element keeps
 * the counts it is shown for.
 */

export interface VisibleSection {
    section: Section;
    parent: VisibleSection | null;
    depth: number;
    /** The player counts the section is shown for. */
    players: number[];
    /** Scene shown by the section: its own, else its parent's. */
    scene: string | null;
    steps: VisibleStep[];
    children: VisibleSection[];
}

export interface VisibleStep {
    step: Step;
    section: VisibleSection;
    /** Position in the section, from 0. */
    index: number;
    /** Position in the whole reading order, from 0. */
    order: number;
    /** The player counts the step is shown for. */
    players: number[];
    scene: string | null;
    blocks: VisibleBlock[];
}

export type VisibleBlock = Block & {
    /** The player counts the block is shown for. */
    players: number[];
};

export interface VisibleRules {
    sections: VisibleSection[];
    /** Every step, in reading order: a section's steps, then its children. */
    steps: VisibleStep[];
    sectionById: ReadonlyMap<string, VisibleSection>;
    stepById: ReadonlyMap<string, VisibleStep>;
}

export function visibleRules(pkg: Package, config: Configuration): VisibleRules {
    const steps: VisibleStep[] = [];
    const sectionById = new Map<string, VisibleSection>();
    const stepById = new Map<string, VisibleStep>();

    /* The counts for which an element and its parents are all true. */
    const within = (players: readonly number[], when: Condition | undefined): number[] =>
        playersWhere(when, { players, modules: config.modules });

    const visit = (section: Section, parent: VisibleSection | null): VisibleSection | null => {
        const players = within(parent?.players ?? config.players, section.when);
        if (players.length === 0) {
            return null;
        }
        const visible: VisibleSection = {
            section,
            parent,
            depth: parent == null ? 0 : parent.depth + 1,
            players,
            scene: section.scene ?? parent?.scene ?? null,
            steps: [],
            children: [],
        };
        for (const step of section.steps ?? []) {
            const stepPlayers = within(players, step.when);
            if (stepPlayers.length === 0) {
                continue;
            }
            const entry: VisibleStep = {
                step,
                section: visible,
                index: visible.steps.length,
                order: steps.length,
                players: stepPlayers,
                scene: step.scene ?? visible.scene,
                blocks: (step.blocks ?? [])
                    .map((block) => ({ ...block, players: within(stepPlayers, block.when) }))
                    .filter((block) => block.players.length > 0),
            };
            visible.steps.push(entry);
            steps.push(entry);
            stepById.set(step.id, entry);
        }
        for (const child of section.children ?? []) {
            const visibleChild = visit(child, visible);
            if (visibleChild != null) {
                visible.children.push(visibleChild);
            }
        }
        sectionById.set(section.id, visible);
        return visible;
    };

    const sections = pkg.sections
        .map((section) => visit(section, null))
        .filter((section): section is VisibleSection => section != null);
    return { sections, steps, sectionById, stepById };
}

/** The first step to show for a section: its own first step, else its first descendant's. */
export function firstStepOf(section: VisibleSection): VisibleStep | null {
    if (section.steps[0] != null) {
        return section.steps[0];
    }
    for (const child of section.children) {
        const step = firstStepOf(child);
        if (step != null) {
            return step;
        }
    }
    return null;
}

/** The section and its ancestors, from the top level down. */
export function sectionPath(section: VisibleSection): VisibleSection[] {
    const path: VisibleSection[] = [];
    for (let current: VisibleSection | null = section; current != null; current = current.parent) {
        path.unshift(current);
    }
    return path;
}

/** Module ids that a condition mentions, in the order of the package's modules. */
export function modulesOf(condition: Condition | undefined, pkg: Package): Module[] {
    if (condition == null) {
        return [];
    }
    const ids = new Set(conditionTerms(condition).modules);
    return (pkg.modules ?? []).filter((module) => ids.has(module.id));
}

/**
 * Ids of the modules that change what a section shows: its condition or an
 * ancestor's, and the conditions of its visible steps and blocks. Its
 * children are not included: they are in the contents too.
 */
export function sectionModules(section: VisibleSection): Set<string> {
    const conditions = [
        ...sectionPath(section).map((entry) => entry.section.when),
        ...section.steps.flatMap((entry) => [
            entry.step.when,
            ...entry.blocks.map((block) => block.when),
        ]),
    ];
    return new Set(
        conditions.flatMap((when) => (when == null ? [] : conditionTerms(when).modules)),
    );
}
