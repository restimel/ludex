import { describe, expect, it } from 'vitest';
import { findRefs } from './refs.ts';

describe('findRefs', () => {
    it('finds every reference with its label, kind and id', () => {
        const text = 'Put [apples](@comp:apple) in the [supply](@zone:supply).';
        expect(findRefs(text)).toEqual([
            { label: 'apples', kind: 'comp', id: 'apple', ids: ['apple'], start: 4, end: 25 },
            { label: 'supply', kind: 'zone', id: 'supply', ids: ['supply'], start: 33, end: 55 },
        ]);
    });

    it('splits a zone reference that names several zones, and only a zone reference', () => {
        expect(findRefs('[value](@zone:plan,built) [x](@comp:a,b)')).toMatchObject([
            { kind: 'zone', id: 'plan,built', ids: ['plan', 'built'] },
            { kind: 'comp', id: 'a,b', ids: ['a,b'] },
        ]);
    });

    it('ignores ordinary Markdown links', () => {
        expect(findRefs('See [the rules](https://example.org).')).toEqual([]);
    });

    it('keeps unknown kinds, so the validator can report them', () => {
        expect(findRefs('[x](@card:sheriff)')).toMatchObject([{ kind: 'card', id: 'sheriff' }]);
    });
});
