<template>
    <aside
        v-if="item"
        class="detail-card"
        :lang="lang"
        :aria-label="item.name"
    >
        <img
            v-if="item.image"
            class="detail-card__image"
            :class="{ 'detail-card__image--icon': item.kind === 'term' }"
            :src="item.image"
            :alt="item.imageAlt"
        />
        <div class="detail-card__body">
            <header class="detail-card__header">
                <h2 class="detail-card__name">{{ item.name }}</h2>
                <UiBadge v-if="item.parent">{{ item.parent }}</UiBadge>
                <UiBadge
                    v-if="item.quantity != null"
                    :lang="locale"
                >
                    {{ t('reader.quantity', { count: item.quantity }) }}
                </UiBadge>
            </header>
            <RichText
                v-if="item.text"
                :text="item.text"
                :lang="lang"
                :fallbacks="pkg.languages"
                @ref="emit('ref', $event)"
            />
        </div>
        <UiButton
            class="detail-card__close"
            :aria-label="t('reader.close')"
            @click="emit('close')"
        />
    </aside>
</template>

<script setup lang="ts">
/* The card of a component or a glossary term, opened from a reference of the text. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { localize, type LocalizedText, type Package } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import UiButton from '@ludex/ui/components/UiButton.vue';
import RichText from '@/components/RichText.vue';
import { assetUrl, findAsset } from '@/reader/assets';
import { quantityText } from '@/reader/players';
import type { RefEvent } from '@/reader/refEvent';

const props = defineProps<{
    pkg: Package;
    baseUrl: string;
    lang: string;
    players: number[];
    detail: { kind: 'comp' | 'term'; id: string } | null;
}>();
const emit = defineEmits<{ close: []; ref: [event: RefEvent] }>();

const { t, locale } = useI18n();

function text(value: LocalizedText | undefined): string {
    return value == null ? '' : localize(value, props.lang, props.pkg.languages);
}

function image(id: string | undefined): { image: string | null; imageAlt: string } {
    const asset = findAsset(props.pkg, id);
    return {
        image: asset == null ? null : assetUrl(asset, props.baseUrl, props.lang),
        imageAlt: text(asset?.alt),
    };
}

const item = computed(() => {
    const detail = props.detail;
    if (detail?.kind === 'comp') {
        const component = props.pkg.components?.find((candidate) => candidate.id === detail.id);
        if (component == null) {
            return null;
        }
        const parent = props.pkg.components?.find((candidate) => candidate.id === component.parent);
        return {
            kind: 'comp' as const,
            name: text(component.name),
            parent: parent == null ? '' : text(parent.name),
            quantity: quantityText(component.quantity, props.players),
            text: component.description ?? null,
            ...image(component.asset),
        };
    }
    if (detail?.kind === 'term') {
        const term = props.pkg.glossary?.find((candidate) => candidate.id === detail.id);
        if (term == null) {
            return null;
        }
        return {
            kind: 'term' as const,
            name: text(term.name),
            parent: '',
            quantity: null,
            text: term.definition,
            ...image(term.asset),
        };
    }
    return null;
});
</script>

<style scoped>
.detail-card {
    position: relative;
    display: flex;
    gap: var(--space-4);
    align-items: flex-start;
    padding: var(--space-4);
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    border-top: var(--border-width-strong) solid var(--color-highlight);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
}

.detail-card__image {
    width: var(--size-cover);
    border-radius: var(--radius-sm);
}

.detail-card__image--icon {
    width: var(--space-8);
}

.detail-card__body {
    flex: 1;
}

.detail-card__header {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    margin-bottom: var(--space-2);
    padding-right: var(--space-8);
}

.detail-card__name {
    margin: 0;
    font-size: var(--font-size-lg);
}

.detail-card__close::before {
    content: '×';
}

.detail-card__close {
    position: absolute;
    top: var(--space-2);
    right: var(--space-2);
}
</style>
