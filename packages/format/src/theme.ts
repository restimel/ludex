import type { Color } from './schema.ts';

/*
 * Color checks for the theme of a package, with the WCAG formulas.
 * Text needs a contrast of at least 4.5 with its background.
 */

export const MIN_TEXT_CONTRAST = 4.5;

/** The relative luminance of a color: 0 for black, 1 for white. */
export function luminance(color: Color): number {
    const channels = [1, 3, 5].map((start) => {
        const value = parseInt(color.slice(start, start + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    const [red = 0, green = 0, blue = 0] = channels;
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The contrast ratio of two colors, from 1 (same color) to 21 (black and white). */
export function contrast(first: Color, second: Color): number {
    const one = luminance(first);
    const other = luminance(second);
    return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}
