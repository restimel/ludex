<template>
    <header class="app-header">
        <div class="app-header__inner">
            <div class="app-header__start">
                <RouterLink
                    class="app-header__name"
                    :to="{ name: 'catalog' }"
                >
                    {{ t('app.name') }}
                </RouterLink>
                <nav :aria-label="t('app.navigation')">
                    <RouterLink
                        class="app-header__link"
                        :to="{ name: 'catalog' }"
                    >
                        {{ t('app.allGames') }}
                    </RouterLink>
                </nav>
            </div>
            <span
                v-if="gameTitle"
                class="app-header__game"
                :lang="gameTitle.lang"
            >
                {{ gameTitle.text }}
            </span>
            <div class="app-header__end">
                <UiBadge
                    v-if="preview"
                    variant="accent"
                >
                    {{ t('preview.badge') }}
                </UiBadge>
                <LocaleSwitcher />
            </div>
        </div>
    </header>
    <main class="app-main">
        <RouterView />
    </main>
</template>

<script setup lang="ts">
import { computed, onMounted, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { localize } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import LocaleSwitcher from '@/components/LocaleSwitcher.vue';
import { preview, startPreview } from '@/catalog/preview';
import { useGame } from '@/catalog/useGame';
import { applyTheme } from '@/reader/theme';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();

/* The pages of a game show its title, in the language of the rules when the URL has one. */
const game = useGame(computed(() => String(route.params.gameId ?? '')));

const gameTitle = computed(() => {
    if (route.params.gameId == null || game.value.status !== 'ready') {
        return null;
    }
    const { pkg } = game.value.game;
    const wanted = typeof route.query.lang === 'string' ? route.query.lang : locale.value;
    const lang = pkg.languages.includes(wanted) ? wanted : (pkg.languages[0] ?? '');
    return { lang, text: localize(pkg.game.title, lang, pkg.languages) };
});

/* The pages of a game show its colors. The catalog keeps the default ones. */
watchEffect(() => {
    const state = game.value;
    const open = route.params.gameId != null && state.status === 'ready';
    applyTheme(document.documentElement, open ? state.game.pkg.theme : undefined);
});

/* A window opened by the studio's Preview button asks it for the package, even after a reload. */
onMounted(() => startPreview(router));
</script>

<style scoped>
.app-header {
    position: sticky;
    top: 0;
    z-index: var(--z-header);
    background: var(--color-header-bg);
    border-bottom: var(--border-width) solid var(--color-border);
    backdrop-filter: blur(8px);
}

/* Three columns, the outer ones of equal width, so the title of the game is centered. */
.app-header__inner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: var(--space-6);
    align-items: center;
    max-width: var(--size-page);
    margin: 0 auto;
    padding: var(--space-3) var(--space-6);
}

.app-header__name {
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-bold);
    letter-spacing: var(--letter-spacing-tight);
    color: var(--color-accent);
}

.app-header__name:hover {
    text-decoration: none;
}

.app-header__start,
.app-header__end {
    display: flex;
    gap: var(--space-6);
    align-items: center;
}

.app-header__end {
    grid-column: 3;
    gap: var(--space-3);
    justify-content: flex-end;
}

.app-header__game {
    max-width: var(--size-content);
    overflow: hidden;
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-bold);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.app-header__link {
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-muted);
}

.app-header__link:hover,
.app-header__link.router-link-exact-active {
    color: var(--color-text);
    text-decoration: none;
}

.app-main {
    max-width: var(--size-page);
    margin: 0 auto;
    padding: var(--space-8) var(--space-6);
}
</style>
