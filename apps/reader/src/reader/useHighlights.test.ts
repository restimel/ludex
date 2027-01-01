import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nextTick, ref, shallowRef } from 'vue';
import type { Package } from '@ludex/format';
import type { ReadingConfig } from './config';
import type { Detail } from './detail';
import { visibleRules, type VisibleStep } from './rules';
import { useHighlights } from './useHighlights';

const demo = JSON.parse(
    readFileSync(
        new URL('../../../../packages/format/fixtures/demo/ludex.json', import.meta.url),
        'utf8',
    ),
) as Package;

function setup(players: number, stepId: string) {
    const config = ref<ReadingConfig>({ lang: 'en', players: [players], modules: [] });
    const rules = visibleRules(demo, { players: [players], modules: new Set() });
    const current = shallowRef<VisibleStep | null>(rules.stepById.get(stepId) ?? null);
    const detail = shallowRef<Detail | null>(null);
    const highlights = useHighlights(ref(demo), config, current, detail);
    return { highlights, current, rules, detail };
}

const element = {} as HTMLElement;

describe('useHighlights', () => {
    it('outlines the zones the step names, and darkens the unused ones', () => {
        const { highlights } = setup(2, 'setup-apples');
        expect([...highlights.related.value]).toEqual(['supply']);
        expect([...highlights.inactive.value]).toEqual(['market']);
        expect([...highlights.active.value]).toEqual([]);
    });

    it('lights and labels the zone under the pointer, used or not', () => {
        const { highlights } = setup(2, 'setup-apples');
        highlights.hoveredRef.value = { kind: 'zone', id: 'supply', ids: ['supply'], element };
        expect([...highlights.active.value]).toEqual(['supply']);
        expect([...highlights.labelled.value]).toEqual(['supply']);
        expect([...highlights.activeRefs.value]).toEqual(['zone:supply']);
        highlights.hoveredZone.value = 'market';
        expect([...highlights.labelled.value]).toEqual(['supply', 'market']);
    });

    it('links pinned zones to their first reference, and resets pins on a new step', async () => {
        const { highlights, current, rules } = setup(2, 'setup-apples');
        highlights.togglePin('supply');
        highlights.togglePin('nowhere');
        const found: string[] = [];
        const links = highlights.links((id) => {
            found.push(id);
            return element;
        });
        expect([...links.keys()]).toEqual(['supply']);
        expect(found).toEqual(['supply']);

        current.value = rules.stepById.get('pick-apple') ?? null;
        await nextTick();
        expect([...highlights.active.value]).toEqual([]);
        expect(highlights.components.value).toEqual(['apple']);
    });

    it('lights, links and pins every zone of a link to several zones', () => {
        const { highlights } = setup(2, 'setup-apples');
        highlights.hoveredRef.value = {
            kind: 'zone',
            id: 'supply,market,nowhere',
            ids: ['supply', 'market', 'nowhere'],
            element,
        };
        expect([...highlights.active.value]).toEqual(['supply', 'market']);
        expect([...highlights.links(() => null).keys()]).toEqual(['supply', 'market']);
        highlights.hoveredRef.value = null;

        highlights.togglePin('supply');
        highlights.togglePin('supply', 'market');
        expect([...highlights.active.value]).toEqual(['supply', 'market']);
        highlights.togglePin('supply', 'market');
        expect([...highlights.active.value]).toEqual([]);
    });

    it('marks the reference of the open card', () => {
        const { highlights, detail } = setup(2, 'setup-apples');
        detail.value = { kind: 'comp', id: 'apple' };
        expect(highlights.activeRefs.value.has('comp:apple')).toBe(true);
    });
});
