import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Package } from '@ludex/format';
import { firstStepOf, modulesOf, sectionModules, sectionPath, visibleRules } from './rules';

const demo = JSON.parse(
    readFileSync(
        new URL('../../../../packages/format/fixtures/demo/ludex.json', import.meta.url),
        'utf8',
    ),
) as Package;

describe('visibleRules', () => {
    it('keeps only what matches the configuration', () => {
        const rules = visibleRules(demo, { players: [2], modules: new Set() });
        expect(rules.steps.map((entry) => entry.step.id)).toEqual(['setup-apples', 'pick-apple']);
        expect(rules.stepById.get('setup-apples')?.blocks).toEqual([]);
        expect(rules.sectionById.has('storm-phase')).toBe(false);
    });

    it('shows module content and player-count blocks when they apply', () => {
        const rules = visibleRules(demo, { players: [3], modules: new Set(['storm']) });
        expect(rules.steps.map((entry) => entry.step.id)).toEqual([
            'setup-apples',
            'pick-apple',
            'storm-drop',
        ]);
        expect(rules.stepById.get('setup-apples')?.blocks).toHaveLength(1);
    });

    it('gives each step the scene of its closest section', () => {
        const rules = visibleRules(demo, { players: [2], modules: new Set() });
        expect(rules.stepById.get('pick-apple')?.scene).toBe('table');
        expect(rules.stepById.get('pick-apple')?.order).toBe(1);
    });
});

describe('navigation helpers', () => {
    const rules = visibleRules(demo, { players: [2], modules: new Set(['storm']) });

    it('finds the first step of a section without steps', () => {
        const gameplay = rules.sectionById.get('gameplay');
        expect(gameplay && firstStepOf(gameplay)?.step.id).toBe('pick-apple');
    });

    it('lists a section and its ancestors', () => {
        const pick = rules.sectionById.get('pick');
        expect(pick && sectionPath(pick).map((entry) => entry.section.id)).toEqual([
            'gameplay',
            'pick',
        ]);
    });

    it('lists the modules a condition mentions', () => {
        expect(modulesOf({ not: { module: 'storm' } }, demo).map((module) => module.id)).toEqual([
            'storm',
        ]);
        expect(modulesOf({ players: [2] }, demo)).toEqual([]);
    });
});

describe('sectionModules', () => {
    const rules = visibleRules(demo, { players: [3], modules: new Set(['storm']) });
    const modulesOfSection = (id: string): string[] => {
        const section = rules.sectionById.get(id);
        return section == null ? [] : [...sectionModules(section)];
    };

    it('finds the modules that bring a section into the rules', () => {
        expect(modulesOfSection('storm-phase')).toEqual(['storm']);
    });

    it('ignores sections that no module changes, and player counts', () => {
        expect(modulesOfSection('setup')).toEqual([]);
        expect(modulesOfSection('pick')).toEqual([]);
        expect(modulesOfSection('gameplay')).toEqual([]);
    });

    it('finds the modules of the visible steps and blocks', () => {
        const pkg = structuredClone(demo);
        const block = pkg.sections[0]?.steps?.[0]?.blocks?.[0];
        if (block != null) {
            block.when = { module: 'storm' };
        }
        const setup = visibleRules(pkg, {
            players: [2],
            modules: new Set(['storm']),
        }).sectionById.get('setup');
        expect(setup && [...sectionModules(setup)]).toEqual(['storm']);
    });
});

describe('visibleRules for several player counts', () => {
    const text = { en: 'x' };
    const pkg = {
        ...demo,
        sections: [
            {
                id: 'two',
                title: text,
                when: { players: [2] },
                steps: [
                    { id: 'only-two', text },
                    { id: 'never', text, when: { players: [3] } },
                ],
            },
            {
                id: 'all',
                title: text,
                steps: [
                    {
                        id: 'step',
                        text,
                        blocks: [{ text, when: { players: [3, 4] } }, { text }],
                    },
                ],
            },
        ],
    } satisfies Package;
    const rules = visibleRules(pkg, { players: [2, 3, 4], modules: new Set() });

    it('shows an element when it and its parents match one of the counts', () => {
        expect(rules.steps.map((entry) => entry.step.id)).toEqual(['only-two', 'step']);
    });

    it('keeps the counts each element is shown for', () => {
        expect(rules.stepById.get('only-two')?.players).toEqual([2]);
        expect(rules.stepById.get('step')?.blocks.map((block) => block.players)).toEqual([
            [3, 4],
            [2, 3, 4],
        ]);
    });
});
