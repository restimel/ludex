import { describe, expect, it } from 'vitest';
import { trailFromQuery, trailOfJump, trailTo, trailToQuery } from './trail';

describe('trail query', () => {
    it('reads and writes a list of step ids', () => {
        expect(trailFromQuery({ from: 'a,b' })).toEqual(['a', 'b']);
        expect(trailFromQuery({})).toEqual([]);
        expect(trailFromQuery({ from: ['a', 'b'] })).toEqual(['a']);
        expect(trailToQuery(['a', 'b'])).toBe('a,b');
        expect(trailToQuery([])).toBeUndefined();
    });
});

describe('trailTo', () => {
    it('keeps the trail for a step not in it', () => {
        expect(trailTo(['a', 'b'], 'c')).toEqual(['a', 'b']);
    });

    it('cuts the trail at a step in it', () => {
        expect(trailTo(['a', 'b', 'c'], 'b')).toEqual(['a']);
    });
});

describe('trailOfJump', () => {
    it('adds the current step', () => {
        expect(trailOfJump(['a'], 'b', 'x')).toEqual(['a', 'b']);
    });

    it('does not add a step twice', () => {
        expect(trailOfJump(['a', 'b'], 'a', 'x')).toEqual(['b', 'a']);
    });

    it('cuts the trail when jumping back to a step in it', () => {
        expect(trailOfJump(['a', 'b'], 'c', 'a')).toEqual(['c']);
    });

    it('adds nothing for a jump to the current step', () => {
        expect(trailOfJump(['a'], 'b', 'b')).toEqual(['a']);
    });

    it('keeps the last steps only', () => {
        expect(trailOfJump(['1', '2', '3', '4', '5'], '6', 'x')).toEqual(['2', '3', '4', '5', '6']);
    });
});
