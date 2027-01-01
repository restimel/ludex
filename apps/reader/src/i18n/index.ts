import { createI18n } from 'vue-i18n';
import { MESSAGES, isAppLocale, type AppLocale } from './locales';

export type { AppLocale };
export { APP_LOCALES } from './locales';

const STORAGE_KEY = 'ludex.locale';

/** The stored choice, else the browser's language, else English. */
function initialLocale(): AppLocale {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored != null && isAppLocale(stored)) {
        return stored;
    }
    const browser = navigator.language.toLowerCase().split('-')[0] ?? '';
    return isAppLocale(browser) ? browser : 'en';
}

export const i18n = createI18n({
    legacy: false,
    locale: initialLocale(),
    fallbackLocale: 'en',
    missingWarn: import.meta.env.DEV,
    fallbackWarn: import.meta.env.DEV,
    messages: MESSAGES,
});

/** Change the interface language and remember it. */
export function setLocale(locale: AppLocale): void {
    i18n.global.locale.value = locale;
    localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.lang = locale;
}

document.documentElement.lang = i18n.global.locale.value;
