import { describe, expect, it } from 'vitest';
import { contrast, luminance } from './theme.ts';

describe('luminance', () => {
    it('goes from 0 for black to 1 for white', () => {
        expect(luminance('#000000')).toBe(0);
        expect(luminance('#ffffff')).toBe(1);
        expect(luminance('#FFFFFF')).toBe(1);
    });
});

describe('contrast', () => {
    it('is 21 for black and white, in any order', () => {
        expect(contrast('#000000', '#ffffff')).toBe(21);
        expect(contrast('#ffffff', '#000000')).toBe(21);
    });

    it('is 1 for the same color', () => {
        expect(contrast('#c2410c', '#c2410c')).toBe(1);
    });

    it('matches the WCAG value of the default accent on white', () => {
        expect(contrast('#c2410c', '#ffffff')).toBeCloseTo(5.18, 2);
    });
});
