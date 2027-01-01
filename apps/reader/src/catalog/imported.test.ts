import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { packBundle } from '@ludex/format';
import { checkBundle } from './imported';

const DEMO = fileURLToPath(new URL('../../../../packages/format/fixtures/demo/', import.meta.url));
const manifest = readFileSync(`${DEMO}ludex.json`, 'utf8');
const assets = {
    'assets/table.svg': readFileSync(`${DEMO}assets/table.svg`),
    'assets/apple.svg': readFileSync(`${DEMO}assets/apple.svg`),
};

describe('checkBundle', () => {
    it('reads and validates the package of a bundle', () => {
        const check = checkBundle(packBundle(manifest, assets));
        expect(check.status).toBe('ok');
        if (check.status !== 'ok') {
            return;
        }
        expect(check.pkg.id).toBe('demo-orchard');
        expect(Object.keys(check.files).sort()).toEqual(['assets/apple.svg', 'assets/table.svg']);
        /* An SVG needs its type to show in an <img>. */
        expect(check.files['assets/table.svg']?.type).toBe('image/svg+xml');
    });

    it('refuses a package whose files are missing', () => {
        const check = checkBundle(packBundle(manifest, {}));
        expect(check.status).toBe('invalid');
        expect(check.status === 'invalid' && check.issues[0]?.message).toContain('File not found');
    });

    it('tells why a file is not a bundle', () => {
        expect(checkBundle(new TextEncoder().encode(manifest))).toEqual({
            status: 'unreadable',
            code: 'not-a-bundle',
        });
    });
});
