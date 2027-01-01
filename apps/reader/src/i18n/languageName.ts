/** The name of a language, in the interface language: "fr" → "français". */
export function languageName(code: string, displayLocale: string): string {
    try {
        return new Intl.DisplayNames([displayLocale], { type: 'language' }).of(code) ?? code;
    } catch {
        return code;
    }
}
