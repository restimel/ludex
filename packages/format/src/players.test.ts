import { describe, expect, it } from 'vitest';
import { countsLabel, groupOf, playerGroups } from './players.ts';
import type { Package, Section } from './schema.ts';

function pkg(sections: Section[], extra: Partial<Package> = {}): Package {
    return {
        format: 1,
        id: 'game',
        languages: ['en'],
        game: { title: { en: 'Game' }, players: { min: 2, max: 5 } },
        assets: [],
        sections,
        ...extra,
    };
}

const step = (id: string, extra: object = {}) => ({ id, text: { en: id }, ...extra });

describe('playerGroups', () => {
    it('puts every count together without conditions', () => {
        const groups = playerGroups(
            pkg([{ id: 'play', title: { en: 'Play' }, steps: [step('a')] }]),
        );
        expect(groups).toEqual({ same: [[2, 3, 4, 5]], close: [[2, 3, 4, 5]] });
    });

    it('sees setup differences as minor', () => {
        const groups = playerGroups(
            pkg([
                {
                    id: 'setup',
                    type: 'setup',
                    title: { en: 'Setup' },
                    steps: [step('two', { when: { players: [2] } })],
                },
                { id: 'play', type: 'gameplay', title: { en: 'Play' }, steps: [step('a')] },
            ]),
        );
        expect(groups).toEqual({ same: [[2], [3, 4, 5]], close: [[2, 3, 4, 5]] });
    });

    it('sees gameplay differences as major, unless marked minor', () => {
        const gameplay = (minor?: boolean): Section => ({
            id: 'play',
            type: 'gameplay',
            title: { en: 'Play' },
            steps: [
                step('a', {
                    blocks: [
                        { text: { en: 'solo' }, when: { players: [2, 3] }, minor },
                        { text: { en: 'big' }, when: { players: [4, 5] }, minor },
                    ],
                }),
            ],
        });
        expect(playerGroups(pkg([gameplay()])).close).toEqual([
            [2, 3],
            [4, 5],
        ]);
        expect(playerGroups(pkg([gameplay(true)])).close).toEqual([[2, 3, 4, 5]]);
    });

    it('applies minor to the content of a section', () => {
        const groups = playerGroups(
            pkg([
                {
                    id: 'end',
                    type: 'end',
                    title: { en: 'End' },
                    minor: true,
                    steps: [step('a', { when: { players: [2] } })],
                },
            ]),
        );
        expect(groups.close).toEqual([[2, 3, 4, 5]]);
        expect(groups.same).toEqual([[2], [3, 4, 5]]);
    });

    it('compares quantities and the content of active modules', () => {
        const sections: Section[] = [
            {
                id: 'play',
                title: { en: 'Play' },
                steps: [step('a', { when: { all: [{ module: 'solo' }, { players: [5] }] } })],
            },
        ];
        const components = [
            {
                id: 'coin',
                name: { en: 'Coin' },
                quantity: [
                    { players: [2, 3], count: 10 },
                    { players: [4, 5], count: 15 },
                ],
            },
        ];
        expect(playerGroups(pkg(sections, { components })).same).toEqual([
            [2, 3],
            [4, 5],
        ]);
        expect(playerGroups(pkg(sections), () => new Set(['solo'])).close).toEqual([
            [2, 3, 4],
            [5],
        ]);
    });
});

describe('groupOf', () => {
    it('finds the group of a count', () => {
        expect(groupOf([[2], [3, 4]], 4)).toEqual([3, 4]);
        expect(groupOf([[2]], 6)).toEqual([6]);
    });
});

describe('countsLabel', () => {
    it('writes runs of counts as ranges', () => {
        expect(countsLabel([3])).toBe('3');
        expect(countsLabel([5, 3, 4])).toBe('3–5');
        expect(countsLabel([1, 2, 4, 5, 6])).toBe('1–2, 4–6');
    });
});
