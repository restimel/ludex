import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { BundleError, bundlePaths, packBundle, unpackBundle } from './bundle.ts';

const MANIFEST = JSON.stringify({
    id: 'demo',
    assets: [
        { id: 'board', path: 'assets/board.webp', localized: { en: 'assets/board-en.webp' } },
        { id: 'card', path: 'assets/card.png' },
        { id: 'again', path: 'assets/card.png' },
    ],
});

function codeOf(run: () => unknown): string | null {
    try {
        run();
        return null;
    } catch (error) {
        return error instanceof BundleError ? error.code : 'other';
    }
}

describe('bundlePaths', () => {
    it('lists ludex.json, then each asset file once', () => {
        expect(bundlePaths(JSON.parse(MANIFEST))).toEqual([
            'ludex.json',
            'assets/board.webp',
            'assets/board-en.webp',
            'assets/card.png',
        ]);
    });

    it('ignores what is not an asset path', () => {
        expect(bundlePaths(null)).toEqual(['ludex.json']);
        expect(bundlePaths({ assets: [{ path: 3 }, { localized: null }] })).toEqual(['ludex.json']);
    });
});

describe('packBundle and unpackBundle', () => {
    const files = {
        'assets/board.webp': new Uint8Array([1, 2, 3]),
        'assets/card.png': new Uint8Array([4, 5]),
    };

    it('give back the manifest and the files', () => {
        const { manifest, files: unpacked } = unpackBundle(packBundle(MANIFEST, files));
        expect(manifest).toEqual(JSON.parse(MANIFEST));
        expect(Object.fromEntries(unpacked)).toEqual(files);
    });

    it('always give the same bytes for the same package', () => {
        expect(packBundle(MANIFEST, files)).toEqual(packBundle(MANIFEST, files));
    });

    it('refuse to write a path outside the package', () => {
        expect(codeOf(() => packBundle(MANIFEST, { '../secret.txt': new Uint8Array() }))).toBe(
            'unsafe-path',
        );
    });
});

describe('unpackBundle', () => {
    it('refuses a file that is not a zip archive', () => {
        expect(codeOf(() => unpackBundle(strToU8('{"id": "demo"}')))).toBe('not-a-bundle');
        expect(codeOf(() => unpackBundle(new Uint8Array([0x50, 0x4b, 3, 4, 0])))).toBe(
            'not-a-bundle',
        );
    });

    it('refuses an archive without ludex.json', () => {
        expect(codeOf(() => unpackBundle(zipSync({ 'readme.txt': strToU8('hi') })))).toBe(
            'no-manifest',
        );
    });

    it('refuses a ludex.json that is not JSON', () => {
        expect(codeOf(() => unpackBundle(zipSync({ 'ludex.json': strToU8('{') })))).toBe(
            'invalid-manifest',
        );
    });

    it('refuses a path outside the package', () => {
        const archive = zipSync({ 'ludex.json': strToU8('{}'), '../evil.js': strToU8('') });
        expect(codeOf(() => unpackBundle(archive))).toBe('unsafe-path');
    });

    it('refuses an archive larger than the limit', () => {
        const archive = zipSync({ 'ludex.json': strToU8('{}'), 'a.bin': new Uint8Array(100) });
        expect(codeOf(() => unpackBundle(archive, 50))).toBe('too-large');
    });

    it('skips the folder entries', () => {
        const archive = zipSync({ 'ludex.json': strToU8('{}'), assets: {} });
        expect([...unpackBundle(archive).files.keys()]).toEqual([]);
    });
});
