<template>
    <RouterLink
        class="game-card"
        :to="{ name: 'game', params: { gameId: entry.id } }"
    >
        <img
            v-if="entry.coverUrl"
            class="game-card__cover"
            :src="entry.coverUrl"
            alt=""
        />
        <span class="game-card__body">
            <span class="game-card__title">
                {{ title }}
                <UiBadge v-if="entry.source === IMPORTED_SOURCE">{{
                    t('catalog.imported')
                }}</UiBadge>
            </span>
            <span
                v-if="byline"
                class="game-card__byline"
            >
                {{ byline }}
            </span>
            <span class="game-card__facts">
                <span>{{ players }}</span>
                <span v-if="duration">{{ duration }}</span>
            </span>
            <span class="game-card__languages">
                {{ t('catalog.languages') }}
                <UiBadge
                    v-for="lang in entry.languages"
                    :key="lang"
                >
                    {{ languageName(lang, locale) }}
                </UiBadge>
            </span>
        </span>
    </RouterLink>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { localize } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import { IMPORTED_SOURCE } from '@/catalog/imported';
import type { CatalogEntry } from '@/catalog/sources';
import { languageName } from '@/i18n/languageName';

const props = defineProps<{ entry: CatalogEntry }>();

const { t, locale } = useI18n();

/* The catalog is in the interface language when the game has it. */
const title = computed(() => localize(props.entry.title, locale.value, props.entry.languages));

function range(key: 'players' | 'duration', value: { min: number; max: number }): string {
    return value.min === value.max
        ? t(`catalog.${key}Exact`, { count: value.min })
        : t(`catalog.${key}`, value);
}

/* "BRUME · De Ada Démo" */
const byline = computed(() =>
    [
        props.entry.publisher,
        props.entry.designers?.length
            ? t('catalog.by', { names: props.entry.designers.join(', ') })
            : null,
    ]
        .filter(Boolean)
        .join(' · '),
);

const players = computed(() => range('players', props.entry.players));
const duration = computed(() =>
    props.entry.duration == null ? null : range('duration', props.entry.duration),
);
</script>

<style scoped>
.game-card {
    display: flex;
    gap: var(--space-4);
    height: 100%;
    padding: var(--space-4);
    color: var(--color-text);
    text-decoration: none;
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
    transition:
        box-shadow var(--transition-fast),
        border-color var(--transition-fast);
}

.game-card:hover {
    text-decoration: none;
    border-color: var(--color-border-strong);
    box-shadow: var(--shadow-md);
}

.game-card__cover {
    width: var(--size-cover);
    object-fit: contain;
    align-self: flex-start;
    border-radius: var(--radius-sm);
}

.game-card__body {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.game-card__title {
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-bold);
    line-height: var(--line-height-tight);
}

.game-card__byline {
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}

.game-card__facts {
    display: flex;
    flex-direction: column;
    color: var(--color-text-muted);
}

.game-card__languages {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    align-items: center;
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}
</style>
