<template>
    <ul
        v-if="items.length > 0"
        class="component-strip"
    >
        <li
            v-for="item in items"
            :key="item.id"
        >
            <button
                type="button"
                class="component-strip__item"
                :class="{ 'component-strip__item--open': item.id === open }"
                :aria-pressed="item.id === open"
                @click="emit('select', item.id)"
            >
                <img
                    class="component-strip__image"
                    :src="item.image"
                    alt=""
                />
                <span :lang="lang">{{ item.name }}</span>
            </button>
        </li>
    </ul>
</template>

<script setup lang="ts">
/* Thumbnails of the components a step names: one click opens their card. */
import { computed } from 'vue';
import { localize, type Package } from '@ludex/format';
import { assetUrl, findAsset } from '@/reader/assets';

const props = defineProps<{
    pkg: Package;
    baseUrl: string;
    lang: string;
    ids: readonly string[];
    open: string | null;
}>();
const emit = defineEmits<{ select: [id: string] }>();

const items = computed(() =>
    props.ids.flatMap((id) => {
        const component = props.pkg.components?.find((candidate) => candidate.id === id);
        const asset = findAsset(props.pkg, component?.asset);
        if (component == null || asset == null) {
            return [];
        }
        return [
            {
                id,
                name: localize(component.name, props.lang, props.pkg.languages),
                image: assetUrl(asset, props.baseUrl, props.lang),
            },
        ];
    }),
);
</script>

<style scoped>
.component-strip {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
}

.component-strip__item {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    align-items: center;
    width: var(--size-thumbnail);
    padding: var(--space-2);
    font: inherit;
    font-size: var(--font-size-xs);
    line-height: var(--line-height-tight);
    color: var(--color-text);
    text-align: center;
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
    cursor: pointer;
    transition: box-shadow var(--transition-fast);
}

.component-strip__item--open {
    border-color: var(--color-highlight);
    box-shadow: var(--pressed-ring);
}

.component-strip__image {
    max-width: 100%;
    max-height: var(--size-thumbnail);
    object-fit: contain;
}
</style>
