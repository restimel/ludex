import { shallowRef, watch, type Ref } from 'vue';
import { findRefs, type Package } from '@ludex/format';
import { focusRefs, stepTexts } from './highlight';
import type { VisibleRules, VisibleStep } from './rules';

/*
 * Developer mode: the reader shows the problems of the package to its
 * author. `?dev=1` turns it on and `?dev=0` turns it off. The choice is
 * stored, because the reader rewrites its URLs and drops the parameter.
 */

const STORAGE_KEY = 'ludex.dev';

let enabled: Ref<boolean> | null = null;

/** Whether developer mode is on, after reading `dev` in the URL query. */
export function useDevMode(dev: () => unknown): Ref<boolean> {
    enabled ??= shallowRef(localStorage.getItem(STORAGE_KEY) === '1');
    const state = enabled;
    watch(
        dev,
        (value) => {
            if (value === '1') {
                localStorage.setItem(STORAGE_KEY, '1');
                state.value = true;
            } else if (value === '0') {
                localStorage.removeItem(STORAGE_KEY);
                state.value = false;
            }
        },
        { immediate: true },
    );
    return state;
}

/*
 * Why a link of a step does nothing for this configuration:
 * - `no-scene`: a zone, but the step shows an image or nothing;
 * - `not-on-scene`: a zone that the shown scene does not have;
 * - `hidden`: a section or a step whose condition is false.
 * The validator cannot find `hidden`: it depends on the configuration.
 */
export type LinkProblem = 'no-scene' | 'not-on-scene' | 'hidden';

export interface LinkIssue {
    step: VisibleStep;
    /** The link, as `kind:id`: one issue per zone of a link to several zones. */
    ref: string;
    problem: LinkProblem;
    /** The scene shown with the step. */
    scene: string | null;
}

/** The links without a target in the visible steps, in reading order. */
export function linkIssues(pkg: Package, rules: VisibleRules, lang: string): LinkIssue[] {
    const issues: LinkIssue[] = [];
    for (const step of rules.steps) {
        const scene = step.step.image == null ? step.scene : null;
        const zones = new Set(
            pkg.scenes?.find((candidate) => candidate.id === scene)?.zones.map((zone) => zone.id),
        );
        const refs = new Set<string>();
        for (const text of stepTexts(step)) {
            for (const ref of findRefs(text[lang] ?? '')) {
                ref.ids.forEach((id) => refs.add(`${ref.kind}:${id}`));
            }
        }
        for (const id of focusRefs(step, 'zone')) {
            refs.add(`zone:${id}`);
        }
        for (const ref of refs) {
            const problem = linkProblem(ref, scene, zones, rules);
            if (problem != null) {
                issues.push({ step, ref, problem, scene });
            }
        }
    }
    return issues;
}

function linkProblem(
    ref: string,
    scene: string | null,
    zones: ReadonlySet<string>,
    rules: VisibleRules,
): LinkProblem | null {
    const [kind, id = ''] = ref.split(':');
    if (kind === 'zone') {
        if (scene == null) {
            return 'no-scene';
        }
        return zones.has(id) ? null : 'not-on-scene';
    }
    if (kind === 'section') {
        return rules.sectionById.has(id) ? null : 'hidden';
    }
    if (kind === 'step') {
        return rules.stepById.has(id) ? null : 'hidden';
    }
    return null;
}
