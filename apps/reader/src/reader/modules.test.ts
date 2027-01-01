import { describe, expect, it } from 'vitest';
import type { Package } from '@ludex/format';
import { activeModules, moduleOptions } from './modules';

const name = { en: 'x' };
const pkg = {
    format: 1,
    id: 'test',
    languages: ['en'],
    game: { title: name, players: { min: 2, max: 5 } },
    assets: [],
    sections: [{ id: 'main', title: name }],
    modules: [
        { id: 'base-variant', kind: 'variant', name },
        { id: 'needs-base', kind: 'variant', name, requires: ['base-variant'] },
        { id: 'rival', kind: 'variant', name, incompatibleWith: ['base-variant'] },
        { id: 'big-games', kind: 'expansion', name, when: { players: [5] } },
    ],
} satisfies Package;

describe('activeModules', () => {
    it('drops modules whose requirements are off', () => {
        expect(activeModules(pkg, [3], ['needs-base'])).toEqual([]);
        expect(activeModules(pkg, [3], ['needs-base', 'base-variant'])).toEqual([
            'base-variant',
            'needs-base',
        ]);
    });

    it('keeps the first of two incompatible modules', () => {
        expect(activeModules(pkg, [3], ['rival', 'base-variant'])).toEqual(['base-variant']);
    });

    it('drops modules not offered for this player count', () => {
        expect(activeModules(pkg, [4], ['big-games'])).toEqual([]);
        expect(activeModules(pkg, [5], ['big-games'])).toEqual(['big-games']);
    });
});

describe('moduleOptions', () => {
    it('explains why a module cannot be turned on', () => {
        const options = moduleOptions(pkg, [4], ['base-variant']);
        expect(
            options.map(({ module, offered, active, missing, conflicts }) => [
                module.id,
                offered,
                active,
                missing,
                conflicts,
            ]),
        ).toEqual([
            ['base-variant', true, true, [], []],
            ['needs-base', true, false, [], []],
            ['rival', true, false, [], ['base-variant']],
            ['big-games', false, false, [], []],
        ]);
    });
});
