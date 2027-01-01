import { describe, expect, it } from 'vitest';
import { conditionTerms, matches, playersWhere, type Configuration } from './conditions.ts';

const config: Configuration = { players: [3], modules: new Set(['chef']) };

describe('matches', () => {
    it('is true without a condition', () => {
        expect(matches(undefined, config)).toBe(true);
    });

    it('checks the player count and the modules', () => {
        expect(matches({ players: [3, 4] }, config)).toBe(true);
        expect(matches({ players: [2] }, config)).toBe(false);
        expect(matches({ module: 'chef' }, config)).toBe(true);
        expect(matches({ module: 'storm' }, config)).toBe(false);
    });

    it('combines conditions', () => {
        expect(matches({ not: { module: 'chef' } }, config)).toBe(false);
        expect(matches({ all: [{ module: 'chef' }, { players: [3] }] }, config)).toBe(true);
        expect(matches({ all: [{ module: 'chef' }, { players: [2] }] }, config)).toBe(false);
        expect(matches({ any: [{ module: 'storm' }, { players: [3] }] }, config)).toBe(true);
    });
});

describe('several player counts', () => {
    const group: Configuration = { players: [2, 3, 4], modules: new Set() };

    it('matches when the condition is true for one of the counts', () => {
        expect(matches({ players: [2] }, group)).toBe(true);
        expect(matches({ players: [5] }, group)).toBe(false);
        expect(matches({ not: { players: [2] } }, group)).toBe(true);
    });

    it('lists the counts for which the condition is true', () => {
        expect(playersWhere(undefined, group)).toEqual([2, 3, 4]);
        expect(playersWhere({ not: { players: [2] } }, group)).toEqual([3, 4]);
        expect(playersWhere({ all: [{ players: [2, 3] }, { players: [3, 4] }] }, group)).toEqual([
            3,
        ]);
    });
});

describe('conditionTerms', () => {
    it('lists every module and player count in a nested condition', () => {
        const condition = { any: [{ not: { module: 'chef' } }, { all: [{ players: [2, 5] }] }] };
        expect(conditionTerms(condition)).toEqual({ modules: ['chef'], players: [2, 5] });
    });
});
