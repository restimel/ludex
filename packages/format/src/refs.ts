/*
 * References in rich text. A reference is a Markdown link whose target starts
 * with `@`: `[Saloon](@zone:saloon)`. The reader turns it into a highlight,
 * a component card, a definition or a link to another part of the rules.
 * A zone reference can name several zones, separated by commas:
 * `[value](@zone:plan-value,built-value)`.
 */

export const REF_KINDS = ['zone', 'comp', 'term', 'section', 'step'] as const;

export type RefKind = (typeof REF_KINDS)[number];

export interface TextRef {
    /** The kind as written. It may be unknown: the validator reports it. */
    kind: string;
    /** The target as written: `saloon`, or `plan-value,built-value` for a zone reference. */
    id: string;
    /** The ids of the target: several for a zone reference that names several zones. */
    ids: string[];
    label: string;
    /** Position of the whole link in the text. */
    start: number;
    end: number;
}

const REF_PATTERN = /\[([^\]]*)\]\(@([^:)\s]*):([^)\s]*)\)/g;

export function isRefKind(kind: string): kind is RefKind {
    return (REF_KINDS as readonly string[]).includes(kind);
}

/** The ids of a reference target. Only zone references name several ids. */
export function refIds(kind: string, target: string): string[] {
    return kind === 'zone' ? target.split(',') : [target];
}

/** Find every `[label](@kind:id)` reference in a Markdown text, in order. */
export function findRefs(markdown: string): TextRef[] {
    return Array.from(markdown.matchAll(REF_PATTERN), (match) => {
        const kind = match[2] ?? '';
        const id = match[3] ?? '';
        return {
            label: match[1] ?? '',
            kind,
            id,
            ids: refIds(kind, id),
            start: match.index,
            end: match.index + match[0].length,
        };
    });
}
