import type { Query } from './config';

/*
 * The steps the reader jumped away from, oldest first, kept in the URL query
 * as `from=setup.2,turn.1`. A jump (a link in the text, a search result, the
 * contents) adds the current step; Previous and Next keep the trail, so the
 * way back stays while the reader reads on; going back removes the last step.
 */

/** Steps kept: older ones are dropped. */
const MAX_LENGTH = 5;

export function trailFromQuery(query: Query): string[] {
    const raw = query.from;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return (value ?? '').split(',').filter((id) => id !== '');
}

export function trailToQuery(trail: readonly string[]): string | undefined {
    return trail.length === 0 ? undefined : trail.join(',');
}

/** The trail on arriving at `target`: a step already in it, and the steps after it, are done. */
export function trailTo(trail: readonly string[], target: string): string[] {
    const index = trail.indexOf(target);
    return index < 0 ? [...trail] : trail.slice(0, index);
}

/** The trail on jumping from `current` to `target`. */
export function trailOfJump(trail: readonly string[], current: string, target: string): string[] {
    const kept = trailTo(trail, target).filter((id) => id !== current);
    if (current === target) {
        return kept;
    }
    return [...kept, current].slice(-MAX_LENGTH);
}
