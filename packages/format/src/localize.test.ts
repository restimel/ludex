import { describe, expect, it } from 'vitest';
import { localize } from './localize.ts';

describe('localize', () => {
    const text = { fr: 'Mise en place', en: 'Setup' };

    it('returns the text in the requested language', () => {
        expect(localize(text, 'en')).toBe('Setup');
    });

    it('uses the first fallback that has the text', () => {
        expect(localize(text, 'de', ['it', 'fr'])).toBe('Mise en place');
    });

    it('returns an empty string when no language matches', () => {
        expect(localize(text, 'de')).toBe('');
    });
});
