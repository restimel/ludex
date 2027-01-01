import type { Theme } from '@ludex/format';

/*
 * The colors of the open game. tokens.css derives the other accent and
 * highlight colors, and the dark theme, from the two variables set here.
 */
const COLORS = ['accent', 'highlight'] as const;

/** The part of the root element that the theme changes. */
export type ThemeTarget = Pick<Element, 'setAttribute' | 'removeAttribute'> & {
    style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>;
};

/** Show `root` with the colors of `theme`, or with the default colors without one. */
export function applyTheme(root: ThemeTarget, theme: Theme | undefined): void {
    for (const name of COLORS) {
        const color = theme?.[name];
        if (color == null) {
            root.style.removeProperty(`--theme-${name}`);
            root.removeAttribute(`data-theme-${name}`);
        } else {
            root.style.setProperty(`--theme-${name}`, color);
            root.setAttribute(`data-theme-${name}`, '');
        }
    }
}
