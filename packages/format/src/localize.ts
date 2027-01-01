import type { Lang, LocalizedText } from './schema.ts';

/**
 * Return the text in `lang`, or in the first fallback language that has it.
 * Return an empty string if no language matches.
 */
export function localize(text: LocalizedText, lang: Lang, fallbacks: readonly Lang[] = []): string {
    for (const candidate of [lang, ...fallbacks]) {
        const value = text[candidate];
        if (value != null) {
            return value;
        }
    }
    return '';
}
