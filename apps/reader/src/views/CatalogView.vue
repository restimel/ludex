<template>
    <section class="catalog">
        <header class="catalog__header">
            <div>
                <h1 class="catalog__title">{{ t('catalog.title') }}</h1>
                <p class="catalog__tagline">{{ t('app.tagline') }}</p>
            </div>
            <UiButton
                :title="t('catalog.importHint')"
                :disabled="importing"
                @click="fileInput?.click()"
            >
                {{ t('catalog.import') }}
            </UiButton>
            <input
                ref="fileInput"
                type="file"
                :aria-label="t('catalog.import')"
                :accept="BUNDLE_EXTENSION"
                hidden
                @change="importFile"
            />
        </header>

        <UiNotice
            v-if="importing"
            class="catalog__import"
        >
            {{ t('catalog.importing') }}
        </UiNotice>
        <UiNotice
            v-else-if="importError"
            class="catalog__import"
            variant="error"
        >
            <template v-if="importError.status === 'unreadable'">
                {{ t(`catalog.importError.${importError.code}`) }}
            </template>
            <template v-else-if="importError.status === 'failed'">
                {{ t('catalog.importFailed', { message: importError.message }) }}
            </template>
            <template v-else>
                <p>{{ t('catalog.importInvalid') }}</p>
                <ul>
                    <li
                        v-for="(issue, index) in importError.issues"
                        :key="index"
                    >
                        <code>{{ issue.path }}</code> {{ issue.message }}
                    </li>
                </ul>
            </template>
        </UiNotice>

        <UiNotice v-if="state.status === 'loading'">{{ t('catalog.loading') }}</UiNotice>
        <UiNotice
            v-else-if="state.status === 'failed'"
            variant="error"
        >
            {{ t('catalog.failed', { message: state.message }) }}
        </UiNotice>
        <template v-else>
            <div
                v-if="state.catalog.entries.length > 0"
                class="catalog__filters"
                role="search"
            >
                <UiSearchField
                    class="catalog__search"
                    :model-value="filters.text"
                    :clear-label="t('reader.clearSearch')"
                    :aria-label="t('catalog.search')"
                    :placeholder="t('catalog.searchPlaceholder')"
                    @update:model-value="update({ text: $event })"
                />
                <UiSelect
                    :model-value="String(filters.players ?? '')"
                    :options="playerOptions"
                    :label="t('catalog.playersFilter')"
                    @update:model-value="update({ players: $event === '' ? null : Number($event) })"
                />
                <UiSelect
                    v-if="choices.publishers.length > 1"
                    :model-value="filters.publisher ?? ''"
                    :options="publisherOptions"
                    :label="t('catalog.publisherFilter')"
                    @update:model-value="update({ publisher: $event === '' ? null : $event })"
                />
                <span
                    class="catalog__count"
                    role="status"
                >
                    {{ t('catalog.count', { count: shown.length }, shown.length) }}
                </span>
                <UiButton
                    v-if="hasFilters(filters)"
                    variant="ghost"
                    @click="reset"
                >
                    {{ t('catalog.resetFilters') }}
                </UiButton>
            </div>

            <UiNotice v-if="state.catalog.entries.length === 0">{{ t('catalog.empty') }}</UiNotice>
            <UiNotice v-else-if="shown.length === 0">{{ t('catalog.noMatch') }}</UiNotice>
            <ul
                v-else
                class="catalog__list"
            >
                <li
                    v-for="entry in shown"
                    :key="entry.id"
                >
                    <GameCard :entry="entry" />
                </li>
            </ul>
            <UiNotice
                v-for="error in state.catalog.errors"
                :key="error.source + error.message"
                class="catalog__error"
                variant="error"
            >
                {{ t('catalog.sourceError', { ...error }) }}
            </UiNotice>
        </template>
    </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { BUNDLE_EXTENSION } from '@ludex/format';
import UiButton from '@ludex/ui/components/UiButton.vue';
import UiNotice from '@ludex/ui/components/UiNotice.vue';
import UiSearchField from '@ludex/ui/components/UiSearchField.vue';
import UiSelect from '@ludex/ui/components/UiSelect.vue';
import GameCard from '@/components/GameCard.vue';
import {
    filterCatalog,
    filterChoices,
    filtersFromQuery,
    filtersToQuery,
    hasFilters,
    type CatalogFilters,
} from '@/catalog/filter';
import type { Catalog } from '@/catalog/sources';
import { getCatalog, importBundle, type ImportResult } from '@/catalog/store';

type State =
    | { status: 'loading' }
    | { status: 'ready'; catalog: Catalog }
    | { status: 'failed'; message: string };

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const state = shallowRef<State>({ status: 'loading' });

const entries = computed(() => (state.value.status === 'ready' ? state.value.catalog.entries : []));
const filters = computed(() => filtersFromQuery(route.query));
const shown = computed(() => filterCatalog(entries.value, filters.value));
const choices = computed(() => filterChoices(entries.value));

const playerOptions = computed(() => [
    { value: '', label: t('catalog.anyPlayers') },
    ...choices.value.players.map((count) => ({
        value: String(count),
        label: t('catalog.playersOption', { count }, count),
    })),
]);

const publisherOptions = computed(() => [
    { value: '', label: t('catalog.anyPublisher') },
    ...choices.value.publishers.map((publisher) => ({ value: publisher, label: publisher })),
]);

/* Filters live in the URL; typing replaces the entry instead of piling up history. */
async function update(change: Partial<CatalogFilters>): Promise<void> {
    await router.replace({ query: filtersToQuery({ ...filters.value, ...change }) });
}

async function reset(): Promise<void> {
    await router.replace({ query: {} });
}

const fileInput = useTemplateRef('fileInput');
const importing = ref(false);
const importError = shallowRef<Exclude<ImportResult, { status: 'ok' }> | null>(null);

async function importFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    /* Picking the same file again must fire "change" again. */
    input.value = '';
    if (file == null) {
        return;
    }
    importing.value = true;
    importError.value = null;
    const result = await importBundle(file);
    importing.value = false;
    if (result.status === 'ok') {
        await router.push({ name: 'game', params: { gameId: result.game.pkg.id } });
    } else {
        importError.value = result;
    }
}

onMounted(async () => {
    try {
        state.value = { status: 'ready', catalog: await getCatalog() };
    } catch (error) {
        state.value = {
            status: 'failed',
            message: error instanceof Error ? error.message : String(error),
        };
    }
});
</script>

<style scoped>
.catalog__header {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: var(--space-6);
}

.catalog__import {
    margin-bottom: var(--space-6);
}

.catalog__title {
    margin: 0 0 var(--space-1);
    font-size: var(--font-size-xl);
}

.catalog__tagline {
    margin: 0;
    color: var(--color-text-muted);
}

.catalog__filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    align-items: center;
    margin-bottom: var(--space-6);
}

.catalog__search {
    flex: 1 1 var(--size-sidebar);
    max-width: var(--size-content);
}

.catalog__count {
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}

.catalog__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--size-card), 1fr));
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
}

.catalog__error {
    margin-top: var(--space-4);
}
</style>
