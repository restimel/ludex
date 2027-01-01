import { countsLabel, type PlayerGroups, type Quantity } from '@ludex/format';
import { quantityFor } from './highlight';

/*
 * Player counts for a reader who reads for several counts at once: a
 * quantity per count, and the counts cut where the rules change.
 */

/**
 * The quantity of a component for these counts: "12" when it is the same
 * for all of them, else each quantity with its counts: "12 (2–3) · 16 (4)".
 */
export function quantityText(
    quantity: Quantity | undefined,
    players: readonly number[],
): string | null {
    const byCount = new Map<number, number[]>();
    for (const count of players) {
        const value = quantityFor(quantity, count);
        if (value != null) {
            byCount.set(value, [...(byCount.get(value) ?? []), count]);
        }
    }
    const entries = [...byCount];
    if (entries.length === 0) {
        return null;
    }
    if (entries.length === 1 && entries[0]?.[1].length === players.length) {
        return String(entries[0][0]);
    }
    return entries.map(([value, counts]) => `${value} (${countsLabel(counts)})`).join(' · ');
}

/**
 * The player counts in order, cut where the rules change: first into runs of
 * close rules, then each run into runs of the same rules.
 */
export function playerSegments(groups: PlayerGroups): number[][][] {
    const indexIn = (list: number[][], count: number): number =>
        list.findIndex((group) => group.includes(count));
    const counts = groups.same.flat().sort((first, second) => first - second);
    const segments: number[][][] = [];
    let previous: number | null = null;
    for (const count of counts) {
        const close = segments.at(-1);
        if (
            previous == null ||
            close == null ||
            indexIn(groups.close, previous) !== indexIn(groups.close, count)
        ) {
            segments.push([[count]]);
        } else if (indexIn(groups.same, previous) !== indexIn(groups.same, count)) {
            close.push([count]);
        } else {
            close.at(-1)?.push(count);
        }
        previous = count;
    }
    return segments;
}
