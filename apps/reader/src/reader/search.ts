import {
    localize,
    matches,
    type Configuration,
    type LocalizedText,
    type Package,
} from '@ludex/format';
import { sectionPath, type VisibleRules } from './rules';

/*
 * Search in the rules of one game, as the reader sees them: visible
 * sections, steps (with their visible blocks), components and terms.
 * Accents and case are ignored, and every word of the query must match.
 */

export type SearchKind = 'section' | 'step' | 'comp' | 'term';

export interface SearchEntry {
    kind: SearchKind;
    id: string;
    title: string;
    /** Where the entry is: the path of sections, or the type of a component. */
    context: string;
    /** Plain text, without Markdown. */
    text: string;
    normalizedTitle: string;
    normalizedText: string;
}

export interface SearchResult {
    entry: SearchEntry;
    /** Part of the text around the first match, or empty when only the title matches. */
    snippet: string;
}

/** Lowercase, without accents: "Shérif" → "sherif". */
export function normalize(value: string): string {
    return value
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();
}

/** Markdown to plain text: keep the labels of links, drop the markup. */
export function plainText(markdown: string): string {
    return markdown
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[*_`#>]/g, '')
        .replace(/^\s*(?:[-+]|\d+\.)\s+/gm, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function buildIndex(
    pkg: Package,
    rules: VisibleRules,
    config: Configuration,
    lang: string,
): SearchEntry[] {
    const text = (value: LocalizedText | undefined): string =>
        value == null ? '' : localize(value, lang, pkg.languages);
    const entries: SearchEntry[] = [];
    const add = (entry: Omit<SearchEntry, 'normalizedTitle' | 'normalizedText'>): void => {
        entries.push({
            ...entry,
            normalizedTitle: normalize(entry.title),
            normalizedText: normalize(entry.text),
        });
    };

    for (const section of rules.sectionById.values()) {
        add({
            kind: 'section',
            id: section.section.id,
            title: text(section.section.title),
            context: sectionPath(section)
                .slice(0, -1)
                .map((ancestor) => text(ancestor.section.title))
                .join(' › '),
            text: plainText(text(section.section.intro)),
        });
    }
    for (const step of rules.steps) {
        add({
            kind: 'step',
            id: step.step.id,
            title: text(step.step.title ?? step.section.section.title),
            context: sectionPath(step.section)
                .map((ancestor) => text(ancestor.section.title))
                .join(' › '),
            text: [step.step.text, ...step.blocks.map((block) => block.text)]
                .map((value) => plainText(text(value)))
                .join(' '),
        });
    }
    const components = pkg.components ?? [];
    for (const component of components) {
        if (!matches(component.when, config)) {
            continue;
        }
        const parent = components.find((candidate) => candidate.id === component.parent);
        add({
            kind: 'comp',
            id: component.id,
            title: text(component.name),
            context: text(parent?.name),
            text: plainText(text(component.description)),
        });
    }
    for (const term of pkg.glossary ?? []) {
        if (matches(term.when, config)) {
            add({
                kind: 'term',
                id: term.id,
                title: text(term.name),
                context: '',
                text: plainText(text(term.definition)),
            });
        }
    }
    return entries;
}

const SNIPPET_RADIUS = 60;

function snippet(entry: SearchEntry, words: string[]): string {
    /* Normalizing keeps the length of the text, so positions carry over. */
    const positions = words
        .map((word) => entry.normalizedText.indexOf(word))
        .filter((position) => position >= 0);
    if (positions.length === 0 || entry.normalizedText.length !== entry.text.length) {
        return positions.length === 0 ? '' : entry.text.slice(0, SNIPPET_RADIUS * 2);
    }
    const first = Math.min(...positions);
    let start = Math.max(0, first - SNIPPET_RADIUS);
    let end = Math.min(entry.text.length, first + SNIPPET_RADIUS);
    /* Cut between words. */
    if (start > 0) {
        const space = entry.text.indexOf(' ', start);
        start = space >= 0 && space < first ? space + 1 : start;
    }
    if (end < entry.text.length) {
        const space = entry.text.lastIndexOf(' ', end);
        end = space > first ? space : end;
    }
    return `${start > 0 ? '…' : ''}${entry.text.slice(start, end).trim()}${end < entry.text.length ? '…' : ''}`;
}

const KIND_ORDER: Record<SearchKind, number> = { term: 0, comp: 1, section: 2, step: 3 };

/** Entries that contain every word of the query, best first. */
export function search(index: readonly SearchEntry[], query: string, limit = 20): SearchResult[] {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) {
        return [];
    }
    const scored: { entry: SearchEntry; score: number }[] = [];
    for (const entry of index) {
        let score = 0;
        let all = true;
        for (const word of words) {
            if (entry.normalizedTitle.startsWith(word)) {
                score += 4;
            } else if (entry.normalizedTitle.includes(word)) {
                score += 3;
            } else if (entry.normalizedText.includes(word)) {
                score += 1;
            } else {
                all = false;
                break;
            }
        }
        if (all) {
            scored.push({ entry, score });
        }
    }
    scored.sort(
        (first, second) =>
            second.score - first.score ||
            KIND_ORDER[first.entry.kind] - KIND_ORDER[second.entry.kind],
    );
    return scored.slice(0, limit).map(({ entry }) => ({ entry, snippet: snippet(entry, words) }));
}
