import { describe, expect, it } from 'vitest';
import { languageName } from './languageName';

describe('languageName', () => {
    it('names a language in the interface language', () => {
        expect(languageName('fr', 'en')).toBe('French');
        expect(languageName('en', 'fr')).toBe('anglais');
    });

    it('falls back to the code', () => {
        expect(languageName('not a code', 'en')).toBe('not a code');
    });
});
