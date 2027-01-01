import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Package } from './schema.ts';
import { validatePackage, type Issue } from './validate.ts';

const demo = JSON.parse(
    readFileSync(new URL('../fixtures/demo/ludex.json', import.meta.url), 'utf8'),
) as Package;

/** Validate a modified copy of the demo package. */
function issuesOf(change: (pkg: Package) => void, files?: string[]): Issue[] {
    const pkg = structuredClone(demo);
    change(pkg);
    const fileExists = files == null ? undefined : (path: string) => files.includes(path);
    return validatePackage(pkg, { fileExists }).issues;
}

function firstSection(pkg: Package): NonNullable<Package['sections'][number]> {
    const section = pkg.sections[0];
    if (section == null) {
        throw new Error('The demo package has no section.');
    }
    return section;
}

describe('validatePackage', () => {
    it('accepts the demo package', () => {
        const files = ['assets/table.svg', 'assets/apple.svg'];
        expect(
            validatePackage(demo, { fileExists: (path) => files.includes(path) }).issues,
        ).toEqual([]);
    });

    it('reports shape errors with their path', () => {
        const issues = issuesOf((pkg) => {
            Object.assign(pkg.game.players, { min: 'two' });
        });
        expect(issues).toMatchObject([{ severity: 'error', path: 'game.players.min' }]);
    });

    it('rejects unknown fields', () => {
        const issues = issuesOf((pkg) => {
            Object.assign(pkg.game, { colour: 'red' });
        });
        expect(issues).toMatchObject([{ severity: 'error', path: 'game' }]);
    });

    it('accepts a theme with dark enough colors', () => {
        const issues = issuesOf((pkg) => {
            pkg.theme = { accent: '#1f6f8b', highlight: '#e0a526' };
        });
        expect(issues).toEqual([]);
    });

    it('rejects a color that is not in hexadecimal', () => {
        const issues = issuesOf((pkg) => {
            pkg.theme = { accent: 'teal' };
        });
        expect(issues).toMatchObject([{ severity: 'error', path: 'theme.accent' }]);
    });

    it('warns about an accent too light for white text', () => {
        const issues = issuesOf((pkg) => {
            pkg.theme = { accent: '#f2cf7a' };
        });
        expect(issues).toMatchObject([{ severity: 'warning', path: 'theme.accent' }]);
    });

    it('reports duplicate ids', () => {
        const issues = issuesOf((pkg) => {
            pkg.glossary?.push({
                id: 'picker',
                name: { fr: 'A', en: 'A' },
                definition: { fr: 'A', en: 'A' },
            });
        });
        expect(issues).toMatchObject([
            {
                path: 'glossary[1].id',
                message: 'Duplicate term id "picker", already used at glossary[0].',
            },
        ]);
    });

    it('reports missing and undeclared languages', () => {
        const issues = issuesOf((pkg) => {
            pkg.game.title = { fr: 'Verger', de: 'Obstgarten' };
        });
        expect(issues).toEqual([
            { severity: 'error', path: 'game.title', message: 'Missing "en" text.' },
            {
                severity: 'error',
                path: 'game.title.de',
                message: 'Language "de" is not in "languages".',
            },
        ]);
    });

    it('reports unknown references in rich text', () => {
        const issues = issuesOf((pkg) => {
            firstSection(pkg).intro = { fr: '[x](@zone:barn)', en: '[x](@card:apple)' };
        });
        expect(issues).toEqual([
            {
                severity: 'error',
                path: 'sections[0].intro.fr',
                message: 'Unknown zone "barn" in scene "table".',
            },
            {
                severity: 'error',
                path: 'sections[0].intro.en',
                message: 'Unknown reference kind "@card:".',
            },
        ]);
    });

    it('checks zone references against the scene shown with the text', () => {
        const issues = issuesOf((pkg) => {
            pkg.scenes?.push({ id: 'close-up', asset: 'table', zones: [] });
            const step = firstSection(pkg).steps?.[0];
            if (step != null) {
                step.scene = 'close-up';
            }
            pkg.glossary?.push({
                id: 'grove',
                name: { fr: 'Bosquet', en: 'Grove' },
                definition: { fr: '[x](@zone:orchard)', en: '[x](@zone:grove)' },
            });
        });
        expect(issues.map((issue) => issue.message)).toEqual([
            'Unknown zone "grove".',
            'Unknown zone "supply" in scene "close-up".',
            'Unknown zone "supply" in scene "close-up".',
            'Unknown zone "market" in scene "close-up".',
            'Unknown zone "market" in scene "close-up".',
        ]);
    });

    it('checks each zone of a reference that names several zones', () => {
        const issues = issuesOf((pkg) => {
            const step = firstSection(pkg).steps?.[0];
            if (step != null) {
                step.text = { fr: '[x](@zone:supply,nowhere)', en: '[x](@zone:supply,market)' };
            }
            pkg.glossary?.push({
                id: 'grove',
                name: { fr: 'Bosquet', en: 'Grove' },
                definition: { fr: '[x](@comp:apple,pear)', en: '[x](@comp:apple)' },
            });
        });
        expect(issues.map((issue) => issue.message)).toEqual([
            'Unknown component "apple,pear".',
            'Unknown zone "nowhere" in scene "table".',
        ]);
    });

    it('rejects zone references on a step that shows an image', () => {
        const issues = issuesOf((pkg) => {
            const section = firstSection(pkg);
            section.intro = { fr: '[x](@zone:supply)', en: '[x](@zone:supply)' };
            const step = section.steps?.[0];
            if (step != null) {
                step.image = 'apple';
                step.scene = 'table';
                delete step.blocks;
            }
        });
        expect(issues.map((issue) => [issue.path, issue.message])).toEqual([
            ['sections[0].intro.fr', 'Zone "supply" has no scene to be shown on.'],
            ['sections[0].intro.en', 'Zone "supply" has no scene to be shown on.'],
            ['sections[0].steps[0].text.fr', 'Zone "supply" has no scene to be shown on.'],
            ['sections[0].steps[0].text.en', 'Zone "supply" has no scene to be shown on.'],
            ['sections[0].steps[0].scene', '"scene" has no effect on a step with an "image".'],
        ]);
    });

    it('allows the same zone id in two scenes', () => {
        const issues = issuesOf((pkg) => {
            const scene = pkg.scenes?.[0];
            if (scene != null) {
                pkg.scenes?.push({ ...structuredClone(scene), id: 'table-late' });
            }
            firstSection(pkg).scene = 'table-late';
        });
        expect(issues).toEqual([]);
    });

    it('reports unknown focus, images, scenes and modules', () => {
        const issues = issuesOf((pkg) => {
            const section = firstSection(pkg);
            section.when = { module: 'flood' };
            const step = section.steps?.[0];
            if (step != null) {
                step.focus = ['zone:barn'];
            }
            section.steps?.push({ id: 'barn', text: { fr: 'x', en: 'x' }, image: 'barn' });
            const gameplay = pkg.sections[1];
            if (gameplay != null) {
                gameplay.scene = 'board';
            }
        });
        expect(issues.map((issue) => issue.message)).toEqual([
            'Unknown module "flood".',
            'Unknown zone "barn" in scene "table".',
            'Unknown asset "barn".',
            'Unknown scene "board".',
        ]);
    });

    it('reports zones that open an unknown step', () => {
        const issues = issuesOf((pkg) => {
            const zone = pkg.scenes?.[0]?.zones[0];
            if (zone != null) {
                zone.step = 'barn';
            }
        });
        expect(issues).toMatchObject([
            { path: 'scenes[0].zones[0].step', message: 'Unknown step "barn".' },
        ]);
    });

    it('warns about "decidedBy" outside a branch', () => {
        const issues = issuesOf((pkg) => {
            firstSection(pkg).decidedBy = { fr: 'La carte', en: 'The card' };
        });
        expect(issues).toMatchObject([{ severity: 'warning', path: 'sections[0].decidedBy' }]);
    });

    it('reports player counts outside the game range', () => {
        const issues = issuesOf((pkg) => {
            firstSection(pkg).when = { not: { players: [5] } };
        });
        expect(issues).toMatchObject([
            { path: 'sections[0].when', message: '5 players is outside the game range (2–4).' },
        ]);
    });

    it('reports modules that are both required and incompatible', () => {
        const issues = issuesOf((pkg) => {
            pkg.modules?.push({
                id: 'hail',
                kind: 'variant',
                name: { fr: 'Grêle', en: 'Hail' },
                requires: ['storm'],
                incompatibleWith: ['storm', 'hail'],
            });
        });
        expect(issues.map((issue) => issue.message)).toEqual([
            'A module cannot refer to itself.',
            'Modules both required and incompatible: storm.',
        ]);
    });

    it('reports component cycles', () => {
        const issues = issuesOf((pkg) => {
            pkg.components?.push({
                id: 'fruit',
                name: { fr: 'Fruit', en: 'Fruit' },
                parent: 'apple',
            });
            const apple = pkg.components?.[0];
            if (apple != null) {
                apple.parent = 'fruit';
            }
        });
        expect(issues.map((issue) => issue.message)).toEqual([
            'Component "apple" is its own ancestor.',
            'Component "fruit" is its own ancestor.',
        ]);
    });

    it('reports rectangles that go past the image', () => {
        const issues = issuesOf((pkg) => {
            const zone = pkg.scenes?.[0]?.zones[0];
            if (zone != null && 'rect' in zone) {
                zone.rect.x = 0.9;
            }
        });
        expect(issues).toMatchObject([{ path: 'scenes[0].zones[0].rect' }]);
    });

    it('reports missing files and warns about unused assets', () => {
        const issues = issuesOf(
            (pkg) => {
                pkg.assets.push({ id: 'pear', path: 'assets/pear.webp', width: 10, height: 10 });
            },
            ['assets/table.svg', 'assets/apple.svg'],
        );
        expect(issues).toEqual([
            {
                severity: 'error',
                path: 'assets[2].path',
                message: 'File not found: assets/pear.webp.',
            },
            { severity: 'warning', path: 'assets[2]', message: 'Asset "pear" is not used.' },
        ]);
    });

    it('rejects asset paths that leave the package', () => {
        const issues = issuesOf((pkg) => {
            const asset = pkg.assets[0];
            if (asset != null) {
                asset.path = '../secret.png';
            }
        });
        expect(issues).toMatchObject([{ path: 'assets[0].path' }]);
    });
});
