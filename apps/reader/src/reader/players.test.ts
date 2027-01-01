import { describe, expect, it } from 'vitest';
import { playerSegments, quantityText } from './players';

describe('quantityText', () => {
    const coins = [
        { players: [2, 3], count: 12 },
        { players: [4], count: 16 },
    ];

    it('gives one number when it does not change', () => {
        expect(quantityText(5, [2, 3])).toBe('5');
        expect(quantityText(coins, [2, 3])).toBe('12');
    });

    it('gives each quantity with its counts', () => {
        expect(quantityText(coins, [2, 3, 4])).toBe('12 (2–3) · 16 (4)');
        expect(quantityText(coins, [3, 5])).toBe('12 (3)');
    });

    it('gives nothing without a quantity', () => {
        expect(quantityText(undefined, [2])).toBeNull();
        expect(quantityText(coins, [5])).toBeNull();
    });
});

describe('playerSegments', () => {
    it('cuts the counts where the rules change', () => {
        expect(
            playerSegments({
                same: [[1], [2], [3, 4], [5]],
                close: [[1], [2, 3, 4, 5]],
            }),
        ).toEqual([[[1]], [[2], [3, 4], [5]]]);
    });

    it('cuts a group that is not a run', () => {
        expect(playerSegments({ same: [[2, 4], [3]], close: [[2, 4], [3]] })).toEqual([
            [[2]],
            [[3]],
            [[4]],
        ]);
    });
});
