import { en } from './en';
import { fr } from './fr';

/* Interface languages. The rules of a game have their own language, chosen per game. */
export const APP_LOCALES = ['fr', 'en'] as const;

export type AppLocale = (typeof APP_LOCALES)[number];

export const MESSAGES = { en, fr };

export function isAppLocale(value: string): value is AppLocale {
    return (APP_LOCALES as readonly string[]).includes(value);
}
