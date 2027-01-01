import { describe, expect, it } from 'vitest';
import { applyTheme, type ThemeTarget } from './theme';

/* A root element that records its attributes and style properties. */
function fakeRoot(): ThemeTarget & { values: Map<string, string> } {
    const values = new Map<string, string>();
    return {
        values,
        setAttribute: (name, value) => values.set(name, value),
        removeAttribute: (name) => values.delete(name),
        style: {
            setProperty: (name, value) => values.set(name, value ?? ''),
            removeProperty: (name) => {
                values.delete(name);
                return '';
            },
        },
    };
}

describe('applyTheme', () => {
    it('sets the colors of the theme', () => {
        const root = fakeRoot();
        applyTheme(root, { accent: '#1f6f8b', highlight: '#e0a526' });
        expect(Object.fromEntries(root.values)).toEqual({
            '--theme-accent': '#1f6f8b',
            'data-theme-accent': '',
            '--theme-highlight': '#e0a526',
            'data-theme-highlight': '',
        });
    });

    it('keeps the default highlight when the theme has none', () => {
        const root = fakeRoot();
        applyTheme(root, { accent: '#1f6f8b' });
        expect([...root.values.keys()]).toEqual(['--theme-accent', 'data-theme-accent']);
    });

    it('goes back to the default colors without a theme', () => {
        const root = fakeRoot();
        applyTheme(root, { accent: '#1f6f8b', highlight: '#e0a526' });
        applyTheme(root, undefined);
        expect(root.values.size).toBe(0);
    });
});
