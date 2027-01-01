import { describe, expect, it } from 'vitest';
import { parseRef, refKeys, renderRichText } from './markdown';

describe('renderRichText', () => {
    it('turns references into buttons and links', () => {
        expect(renderRichText('Put [apples](@comp:apple) in the [supply](@zone:supply).')).toBe(
            '<p>Put <button type="button" class="ref ref--comp" data-ref="comp:apple">apples</button>' +
                ' in the <button type="button" class="ref ref--zone" data-ref="zone:supply">supply</button>.</p>\n',
        );
        expect(renderRichText('[Setup](@section:setup)')).toBe(
            '<p><a class="ref ref--section" href="#" data-ref="section:setup">Setup</a></p>\n',
        );
    });

    it('opens ordinary links in a new tab', () => {
        expect(renderRichText('[rules](https://example.org)')).toBe(
            '<p><a href="https://example.org" target="_blank" rel="noopener noreferrer">rules</a></p>\n',
        );
    });

    it('escapes raw HTML', () => {
        expect(renderRichText('<img src=x onerror=alert(1)>')).toBe(
            '<p>&lt;img src=x onerror=alert(1)&gt;</p>\n',
        );
    });

    it('renders unknown reference kinds as plain text', () => {
        expect(renderRichText('[x](@card:a)')).toBe(
            '<p><span class="ref ref--unknown">x</span></p>\n',
        );
    });
});

describe('parseRef', () => {
    it('splits the kind and the id', () => {
        expect(parseRef('zone:saloon')).toEqual({ kind: 'zone', id: 'saloon', ids: ['saloon'] });
        expect(parseRef('nothing')).toBeNull();
    });

    it('splits a zone reference that names several zones', () => {
        expect(parseRef('zone:plan,built')).toEqual({
            kind: 'zone',
            id: 'plan,built',
            ids: ['plan', 'built'],
        });
        expect(refKeys('zone:plan,built')).toEqual(['zone:plan', 'zone:built']);
        expect(refKeys('comp:a,b')).toEqual(['comp:a,b']);
    });
});
