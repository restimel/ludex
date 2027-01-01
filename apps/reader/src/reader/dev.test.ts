import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Package } from '@ludex/format';
import { linkIssues } from './dev';
import { visibleRules } from './rules';

const demo = JSON.parse(
    readFileSync(
        new URL('../../../../packages/format/fixtures/demo/ludex.json', import.meta.url),
        'utf8',
    ),
) as Package;

/** The link issues of a modified copy of the demo package, as `step ref problem`. */
function issuesOf(change: (pkg: Package) => void, modules: string[] = []): string[] {
    const pkg = structuredClone(demo);
    change(pkg);
    const rules = visibleRules(pkg, { players: [3], modules: new Set(modules) });
    return linkIssues(pkg, rules, 'en').map(
        (issue) => `${issue.step.step.id} ${issue.ref} ${issue.problem}`,
    );
}

function step(
    pkg: Package,
    id: string,
): NonNullable<NonNullable<Package['sections'][number]['steps']>[number]> {
    const sections = [...pkg.sections];
    for (const section of sections) {
        sections.push(...(section.children ?? []));
        const found = section.steps?.find((candidate) => candidate.id === id);
        if (found != null) {
            return found;
        }
    }
    throw new Error(`No step "${id}" in the demo package.`);
}

describe('linkIssues', () => {
    it('finds nothing in the demo package', () => {
        expect(issuesOf(() => undefined)).toEqual([]);
        expect(issuesOf(() => undefined, ['storm'])).toEqual([]);
    });

    it('reports zones of a step that shows an image', () => {
        const issues = issuesOf((pkg) => {
            step(pkg, 'setup-apples').image = 'apple';
        });
        expect(issues).toEqual([
            'setup-apples zone:supply no-scene',
            'setup-apples zone:market no-scene',
        ]);
    });

    it('reports zones that the shown scene does not have', () => {
        const issues = issuesOf((pkg) => {
            step(pkg, 'pick-apple').focus = ['zone:barn'];
        });
        expect(issues).toEqual(['pick-apple zone:barn not-on-scene']);
    });

    it('reports each missing zone of a link to several zones', () => {
        const issues = issuesOf((pkg) => {
            step(pkg, 'pick-apple').text = { fr: 'x', en: '[here](@zone:supply,barn)' };
        });
        expect(issues).toEqual(['pick-apple zone:barn not-on-scene']);
    });

    it('reports links to sections and steps hidden by the configuration', () => {
        const issues = issuesOf((pkg) => {
            step(pkg, 'pick-apple').text = {
                fr: 'x',
                en: '[Storm](@section:storm-phase), [drop](@step:storm-drop), [setup](@section:setup)',
            };
        });
        expect(issues).toEqual([
            'pick-apple section:storm-phase hidden',
            'pick-apple step:storm-drop hidden',
        ]);
    });
});
