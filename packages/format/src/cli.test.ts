import { execFileSync, spawnSync } from 'node:child_process';
import {
    cpSync,
    existsSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CLI = fileURLToPath(new URL('./cli.ts', import.meta.url));
const DEMO = fileURLToPath(new URL('../fixtures/demo', import.meta.url));

function run(...args: string[]) {
    const result = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
    return { status: result.status, output: result.stderr };
}

function copyOfDemo(): string {
    const source = mkdtempSync(join(tmpdir(), 'ludex-cli-'));
    cpSync(DEMO, join(source, 'demo'), { recursive: true });
    return source;
}

describe('ludex CLI', () => {
    it('validates a package', () => {
        expect(run('validate', DEMO)).toMatchObject({ status: 0 });
    });

    it('reports the problems of a package and fails', () => {
        const source = copyOfDemo();
        const manifest = join(source, 'demo', 'ludex.json');
        writeFileSync(
            manifest,
            readFileSync(manifest, 'utf8').replace('@zone:supply', '@zone:barn'),
        );
        const { status, output } = run('validate', join(source, 'demo'));
        expect(status).toBe(1);
        expect(output).toContain('Unknown zone "barn" in scene "table".');
    });

    it('writes the index of a source', () => {
        const source = copyOfDemo();
        execFileSync(process.execPath, [CLI, 'index', source], { stdio: 'pipe' });
        const index = JSON.parse(readFileSync(join(source, 'index.json'), 'utf8')) as {
            packages: { id: string; path: string; cover: string; designers: string[] }[];
        };
        expect(index.packages).toMatchObject([
            {
                id: 'demo-orchard',
                path: 'demo',
                cover: 'demo/assets/table.svg',
                designers: ['Ludex'],
            },
        ]);
    });

    it('packs a package in one file and unpacks it', () => {
        const source = copyOfDemo();
        /* A file that is not an asset stays out of the bundle. */
        writeFileSync(join(source, 'demo', 'notes.txt'), 'private');
        const bundle = join(source, 'demo.ludex');
        expect(run('pack', join(source, 'demo'), bundle)).toMatchObject({ status: 0 });
        const copy = join(source, 'copy');
        expect(run('unpack', bundle, copy)).toMatchObject({ status: 0 });
        expect(readdirSync(copy).sort()).toEqual(['assets', 'ludex.json']);
        expect(JSON.parse(readFileSync(join(copy, 'ludex.json'), 'utf8'))).toEqual(
            JSON.parse(readFileSync(join(DEMO, 'ludex.json'), 'utf8')),
        );
        expect(run('unpack', bundle, copy)).toMatchObject({ status: 1 });
    });

    it('does not pack a package with errors', () => {
        const source = copyOfDemo();
        rmSync(join(source, 'demo', 'assets'), { recursive: true });
        const { status, output } = run('pack', join(source, 'demo'), join(source, 'demo.ludex'));
        expect(status).toBe(1);
        expect(output).toContain('Bundle not written');
        expect(existsSync(join(source, 'demo.ludex'))).toBe(false);
    });

    it('does not unpack a file that is not a bundle', () => {
        const source = copyOfDemo();
        const { status, output } = run(
            'unpack',
            join(source, 'demo', 'ludex.json'),
            join(source, 'copy'),
        );
        expect(status).toBe(1);
        expect(output).toContain('not a Ludex bundle');
    });

    it('prints the usage for an unknown command', () => {
        expect(run('nope')).toMatchObject({ status: 2 });
    });
});
