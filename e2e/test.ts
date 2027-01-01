import { readFileSync } from 'node:fs';
import { test as base, expect, type Page } from '@playwright/test';
import { packBundle } from '../packages/format/src/bundle.ts';

/*
 * The test function of the end-to-end tests. Every page fails its test when
 * it logs an error or a warning (a Vue warning is a bug too) or throws.
 */
export const test = base.extend<{ problems: string[] }>({
    problems: [
        async ({ context }, use) => {
            const problems: string[] = [];
            const watch = (page: Page): void => {
                page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
                page.on('console', (message) => {
                    if (message.type() === 'error' || message.type() === 'warning') {
                        problems.push(`${message.type()}: ${message.text()}`);
                    }
                });
            };
            context.pages().forEach(watch);
            context.on('page', watch);
            await use(problems);
            expect(problems, 'The pages logged problems').toEqual([]);
        },
        { auto: true },
    ],
});

export { expect };

/** The demo package of packages/format/fixtures: Orchard, 2 to 4 players, a "storm" variant. */
export const DEMO = {
    id: 'demo-orchard',
    title: 'Orchard (demo)',
};

/** Where a point of an element is, in relative coordinates (0–1) of its box. */
export async function pointIn(page: Page, selector: string, x: number, y: number) {
    const box = await page.locator(selector).first().boundingBox();
    if (box == null) {
        throw new Error(`${selector} is not visible`);
    }
    return { x: box.x + x * box.width, y: box.y + y * box.height };
}

const DEMO_FOLDER = new URL('../packages/format/fixtures/demo/', import.meta.url);

/** The demo package as a .ludex file, with another id and title, so it does not hide the demo of the source. */
export function demoBundle(): { name: string; mimeType: string; buffer: Buffer } {
    const manifest = JSON.parse(readFileSync(new URL('ludex.json', DEMO_FOLDER), 'utf8')) as {
        id: string;
        game: { title: Record<string, string> };
    };
    manifest.id = IMPORTED.id;
    manifest.game.title = { fr: IMPORTED.title, en: IMPORTED.title };
    const files = Object.fromEntries(
        ['assets/table.svg', 'assets/apple.svg'].map((path) => [
            path,
            readFileSync(new URL(path, DEMO_FOLDER)),
        ]),
    );
    return {
        name: 'imported-orchard.ludex',
        mimeType: 'application/zip',
        buffer: Buffer.from(packBundle(JSON.stringify(manifest), files)),
    };
}

export const IMPORTED = { id: 'imported-orchard', title: 'Imported orchard' };
