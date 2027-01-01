import {
    findRefs,
    matches,
    type Component,
    type Configuration,
    type LocalizedText,
    type Package,
    type Quantity,
    type Scene,
} from '@ludex/format';
import type { VisibleStep } from './rules';

/* What a step shows next to its text: the zones and components it names. */

/** Every text of a step, as shown: the section intro on its first step, the text, the blocks. */
export function stepTexts(entry: VisibleStep): LocalizedText[] {
    const texts: LocalizedText[] = [];
    if (entry.index === 0 && entry.section.section.intro != null) {
        texts.push(entry.section.section.intro);
    }
    texts.push(entry.step.text, ...entry.blocks.map((block) => block.text));
    return texts;
}

/** Ids of a kind referenced by the step, in its language, then from its focus list. */
export function stepRefs(entry: VisibleStep, kind: 'zone' | 'comp', lang: string): string[] {
    const ids = new Set<string>();
    for (const text of stepTexts(entry)) {
        for (const ref of findRefs(text[lang] ?? '')) {
            if (ref.kind === kind) {
                ref.ids.forEach((id) => ids.add(id));
            }
        }
    }
    return [...ids];
}

export function focusRefs(entry: VisibleStep, kind: 'zone' | 'comp'): string[] {
    return (entry.step.focus ?? [])
        .filter((ref) => ref.startsWith(`${kind}:`))
        .map((ref) => ref.slice(kind.length + 1));
}

/** Zones of a scene that do not apply to this configuration, such as unused locations. */
export function inactiveZones(scene: Scene, config: Configuration): Set<string> {
    return new Set(
        scene.zones.filter((zone) => !matches(zone.when, config)).map((zone) => zone.id),
    );
}

/** The quantity of a component for this number of players, if the package gives one. */
export function quantityFor(quantity: Quantity | undefined, players: number): number | null {
    if (quantity == null) {
        return null;
    }
    if (typeof quantity === 'number') {
        return quantity;
    }
    return quantity.find((entry) => entry.players.includes(players))?.count ?? null;
}

/** The components shown in the glossary: top-level ones first, each followed by its children. */
export function componentTree(
    pkg: Package,
    config: Configuration,
): { component: Component; depth: number }[] {
    const visible = (pkg.components ?? []).filter((component) => matches(component.when, config));
    const ids = new Set(visible.map((component) => component.id));
    const result: { component: Component; depth: number }[] = [];
    const visit = (parent: string | undefined, depth: number): void => {
        for (const component of visible) {
            const effectiveParent =
                component.parent != null && ids.has(component.parent)
                    ? component.parent
                    : undefined;
            if (effectiveParent === parent) {
                result.push({ component, depth });
                visit(component.id, depth + 1);
            }
        }
    };
    visit(undefined, 0);
    return result;
}
