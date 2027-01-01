import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Package } from '@ludex/format';
import { visibleRules } from './rules';
import { componentTree, focusRefs, inactiveZones, quantityFor, stepRefs } from './highlight';

const demo = JSON.parse(
    readFileSync(
        new URL('../../../../packages/format/fixtures/demo/ludex.json', import.meta.url),
        'utf8',
    ),
) as Package;

describe('step references', () => {
    it('lists the zones and components named by the text and the visible blocks', () => {
        const rules = visibleRules(demo, { players: [3], modules: new Set() });
        const step = rules.stepById.get('setup-apples');
        expect(step && stepRefs(step, 'zone', 'en')).toEqual(['supply', 'market']);
        expect(step && stepRefs(step, 'comp', 'fr')).toEqual(['apple']);
    });

    it('ignores the blocks hidden for this player count', () => {
        const rules = visibleRules(demo, { players: [2], modules: new Set() });
        const step = rules.stepById.get('setup-apples');
        expect(step && stepRefs(step, 'zone', 'en')).toEqual(['supply']);
    });

    it('reads the focus list', () => {
        const rules = visibleRules(demo, { players: [2], modules: new Set() });
        const step = rules.stepById.get('pick-apple');
        expect(step && focusRefs(step, 'comp')).toEqual(['apple']);
        expect(step && focusRefs(step, 'zone')).toEqual([]);
    });
});

describe('inactiveZones', () => {
    it('lists the zones whose condition is false', () => {
        const scene = demo.scenes?.[0];
        expect(scene && [...inactiveZones(scene, { players: [2], modules: new Set() })]).toEqual([
            'market',
        ]);
        expect(scene && [...inactiveZones(scene, { players: [4], modules: new Set() })]).toEqual(
            [],
        );
    });
});

describe('quantityFor', () => {
    it('reads a fixed or per-player quantity', () => {
        expect(quantityFor(5, 3)).toBe(5);
        expect(quantityFor([{ players: [2], count: 20 }], 2)).toBe(20);
        expect(quantityFor([{ players: [2], count: 20 }], 3)).toBeNull();
        expect(quantityFor(undefined, 3)).toBeNull();
    });
});

describe('componentTree', () => {
    it('puts children after their parent', () => {
        const pkg = {
            ...demo,
            components: [
                { id: 'token', name: { fr: 'J', en: 'T' } },
                { id: 'gold', name: { fr: 'O', en: 'G' }, parent: 'token' },
                { id: 'card', name: { fr: 'C', en: 'C' } },
            ],
        };
        expect(
            componentTree(pkg, { players: [2], modules: new Set() }).map(
                ({ component, depth }) => `${component.id}:${depth}`,
            ),
        ).toEqual(['token:0', 'gold:1', 'card:0']);
    });
});
