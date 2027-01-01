import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findRefs, matches, type Package } from '@ludex/format';
import { linkIssues } from './dev';
import { activeModules } from './modules';
import { stepTexts } from './highlight';
import { visibleRules } from './rules';

/*
 * The showcase package (examples/demo-ex-machina) must read well in every
 * configuration: no link without a target, for every player count and every
 * set of modules that the reader can turn on.
 */

const showcase = JSON.parse(
    readFileSync(
        new URL('../../../../examples/demo-ex-machina/ludex.json', import.meta.url),
        'utf8',
    ),
) as Package;

function configurations(pkg: Package): { players: number; modules: string[] }[] {
    const ids = (pkg.modules ?? []).map((module) => module.id);
    const found = new Map<string, { players: number; modules: string[] }>();
    for (let players = pkg.game.players.min; players <= pkg.game.players.max; players += 1) {
        for (let mask = 0; mask < 1 << ids.length; mask += 1) {
            const wanted = ids.filter((_, index) => (mask & (1 << index)) !== 0);
            const modules = activeModules(pkg, [players], wanted);
            found.set(`${players} ${modules.join(',')}`, { players, modules });
        }
    }
    return [...found.values()];
}

describe('the showcase package', () => {
    const all = configurations(showcase);

    it('has several configurations', () => {
        expect(all.length).toBeGreaterThan(10);
    });

    it.each(all)('has no link without a target ($players players, $modules)', (config) => {
        const modules = new Set(config.modules);
        const rules = visibleRules(showcase, { players: [config.players], modules });
        const problems: string[] = [];
        for (const lang of showcase.languages) {
            for (const issue of linkIssues(showcase, rules, lang)) {
                problems.push(`${lang} ${issue.step.step.id} ${issue.ref} ${issue.problem}`);
            }
            /* A zone whose condition is false is not drawn: its links show nothing. */
            for (const step of rules.steps) {
                const scene = showcase.scenes?.find((candidate) => candidate.id === step.scene);
                for (const text of stepTexts(step)) {
                    for (const ref of findRefs(text[lang] ?? '')) {
                        const zone = scene?.zones.find((candidate) => candidate.id === ref.id);
                        if (
                            ref.kind === 'zone' &&
                            zone != null &&
                            !matches(zone.when, { players: [config.players], modules })
                        ) {
                            problems.push(`${lang} ${step.step.id} zone:${ref.id} hidden zone`);
                        }
                    }
                }
            }
        }
        expect(problems).toEqual([]);
    });
});
