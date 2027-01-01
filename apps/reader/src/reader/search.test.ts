import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Package } from '@ludex/format';
import { visibleRules } from './rules';
import { buildIndex, normalize, plainText, search } from './search';

const demo = JSON.parse(
    readFileSync(
        new URL('../../../../packages/format/fixtures/demo/ludex.json', import.meta.url),
        'utf8',
    ),
) as Package;

function indexFor(players: number, modules: string[], lang: string) {
    const config = { players: [players], modules: new Set(modules) };
    return buildIndex(demo, visibleRules(demo, config), config, lang);
}

describe('text helpers', () => {
    it('ignores accents and case', () => {
        expect(normalize('Shérif ÉLIXIR')).toBe('sherif elixir');
    });

    it('keeps the labels of links and drops the markup', () => {
        expect(plainText('Put **the** [apples](@comp:apple) in:\n\n- the *supply*')).toBe(
            'Put the apples in: the supply',
        );
    });
});

describe('search', () => {
    it('finds steps by their text, with a snippet', () => {
        const results = search(indexFor(2, [], 'en'), 'supply');
        expect(results.map((result) => [result.entry.kind, result.entry.id])).toEqual([
            ['step', 'setup-apples'],
        ]);
        expect(results[0]?.snippet).toBe('Put the apples in the supply.');
    });

    it('cuts long snippets between words', () => {
        const entry = {
            kind: 'step' as const,
            id: 'long',
            title: 'Long',
            context: '',
            text: `${'word '.repeat(30)}needle ${'word '.repeat(30)}`.trim(),
            normalizedTitle: 'long',
            normalizedText: '',
        };
        entry.normalizedText = entry.text;
        const [result] = search([entry], 'needle');
        expect(result?.snippet).toMatch(/^…word .* needle .* word…$/);
    });

    it('puts title matches first', () => {
        const results = search(indexFor(2, [], 'en'), 'apple');
        expect(results[0]?.entry).toMatchObject({ kind: 'comp', id: 'apple' });
    });

    it('needs every word, without accents', () => {
        expect(
            search(indexFor(2, [], 'fr'), 'reserve pommes').map((result) => result.entry.id),
        ).toEqual(['setup-apples']);
        expect(search(indexFor(2, [], 'fr'), 'reserve orage')).toEqual([]);
    });

    it('only finds what the configuration shows', () => {
        expect(search(indexFor(2, [], 'en'), 'storm')).toEqual([]);
        expect(
            search(indexFor(2, ['storm'], 'en'), 'storm').map((result) => result.entry.id),
        ).toEqual(['storm-phase', 'storm-drop']);
    });

    it('returns nothing for an empty query', () => {
        expect(search(indexFor(2, [], 'en'), '  ')).toEqual([]);
    });
});
