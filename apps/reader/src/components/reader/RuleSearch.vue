<template>
    <div class="rule-search">
        <label
            class="rule-search__label"
            :for="inputId"
        >
            {{ t('search.label') }}
        </label>
        <UiSearchField
            :id="inputId"
            ref="input"
            v-model="query"
            :clear-label="t('reader.clearSearch')"
            role="combobox"
            autocomplete="off"
            aria-autocomplete="list"
            :aria-expanded="showResults"
            :aria-controls="listId"
            :aria-activedescendant="activeId"
            :placeholder="t('search.placeholder')"
            @keydown="onKey"
            @focus="open = true"
            @blur="open = false"
        />
        <!--
            eslint-disable vuejs-accessibility/click-events-have-key-events -- the
            keyboard drives the list from the text field (combobox pattern).
        -->
        <ul
            v-show="showResults"
            :id="listId"
            class="rule-search__results"
            role="listbox"
            :aria-label="t('search.label')"
        >
            <li
                v-for="(result, index) in results"
                :id="`${listId}-${index}`"
                :key="`${result.entry.kind}:${result.entry.id}`"
                class="rule-search__result"
                :class="{ 'rule-search__result--active': index === activeIndex }"
                role="option"
                tabindex="-1"
                :aria-selected="index === activeIndex"
                @mousedown.prevent
                @click="choose(result)"
            >
                <span class="rule-search__heading">
                    <UiBadge>{{ t(`search.kind.${result.entry.kind}`) }}</UiBadge>
                    <span
                        class="rule-search__title"
                        :lang="lang"
                    >
                        {{ result.entry.title }}
                    </span>
                </span>
                <span
                    v-if="result.entry.context"
                    class="rule-search__context"
                    :lang="lang"
                >
                    {{ result.entry.context }}
                </span>
                <span
                    v-if="result.snippet"
                    class="rule-search__snippet"
                    :lang="lang"
                >
                    {{ result.snippet }}
                </span>
            </li>
            <li
                v-if="results.length === 0"
                class="rule-search__empty"
                role="option"
                aria-disabled="true"
                aria-selected="false"
            >
                {{ t('search.none') }}
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
/* Search box of the reader: results drop down under it; arrows, Enter and Escape drive it. */
import { computed, ref, useId, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import UiSearchField from '@ludex/ui/components/UiSearchField.vue';
import { search, type SearchEntry, type SearchResult } from '@/reader/search';

const props = defineProps<{ entries: readonly SearchEntry[]; lang: string }>();
const emit = defineEmits<{ select: [entry: SearchEntry] }>();

const { t } = useI18n();
const inputId = useId();
const listId = useId();
const input = useTemplateRef<InstanceType<typeof UiSearchField>>('input');

const query = ref('');
const open = ref(false);
const activeIndex = ref(0);

const results = computed<SearchResult[]>(() => search(props.entries, query.value));
const showResults = computed(() => open.value && query.value.trim() !== '');
const activeId = computed(() =>
    showResults.value && results.value.length > 0 ? `${listId}-${activeIndex.value}` : undefined,
);

watch(results, () => {
    activeIndex.value = 0;
});

function choose(result: SearchResult): void {
    emit('select', result.entry);
    open.value = false;
}

function onKey(event: KeyboardEvent): void {
    const count = results.value.length;
    if (event.key === 'ArrowDown' && count > 0) {
        event.preventDefault();
        open.value = true;
        activeIndex.value = (activeIndex.value + 1) % count;
    } else if (event.key === 'ArrowUp' && count > 0) {
        event.preventDefault();
        activeIndex.value = (activeIndex.value - 1 + count) % count;
    } else if (event.key === 'Enter') {
        const result = results.value[activeIndex.value];
        if (showResults.value && result != null) {
            event.preventDefault();
            choose(result);
        }
    } else if (event.key === 'Escape') {
        event.stopPropagation();
        if (showResults.value) {
            open.value = false;
        } else {
            query.value = '';
        }
    } else {
        open.value = true;
    }
}

function focus(): void {
    input.value?.focus();
}

defineExpose({ focus });
</script>

<style scoped>
.rule-search {
    position: relative;
    margin-bottom: var(--space-4);
}

.rule-search__label {
    display: block;
    margin-bottom: var(--space-1);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}

.rule-search__results {
    position: absolute;
    top: 100%;
    left: 0;
    z-index: var(--z-popover);
    width: 100%;
    max-height: var(--size-popover-height);
    margin: var(--space-1) 0 0;
    padding: var(--space-1);
    overflow-y: auto;
    list-style: none;
    background: var(--color-bg);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-raised);
}

.rule-search__result {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2);
    border-radius: var(--radius-sm);
    cursor: pointer;
}

.rule-search__result--active {
    background: var(--color-surface);
    box-shadow: var(--pressed-ring);
}

.rule-search__heading {
    display: flex;
    gap: var(--space-2);
    align-items: center;
}

.rule-search__title {
    font-weight: var(--font-weight-bold);
}

.rule-search__context,
.rule-search__snippet {
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}

.rule-search__empty {
    padding: var(--space-2);
    color: var(--color-text-muted);
}
</style>
