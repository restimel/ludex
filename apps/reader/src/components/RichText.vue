<template>
    <!--
        eslint-disable vue/no-v-html, vuejs-accessibility/click-events-have-key-events,
        vuejs-accessibility/no-static-element-interactions, vuejs-accessibility/mouse-events-have-key-events
        -- markdown-it escapes raw HTML (html: false). The handlers only catch events that
        bubble up from the references, which are buttons and links: the keyboard reaches
        them, and focusin/focusout mirror the mouse events.
    -->
    <div
        ref="root"
        class="rich-text"
        :lang="lang"
        @click="onClick"
        @mouseover="onEnter"
        @mouseout="onLeave"
        @focusin="onEnter"
        @focusout="onLeave"
        v-html="html"
    ></div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { localize, type LocalizedText } from '@ludex/format';
import { parseRef, refKeys, renderRichText } from '@/reader/markdown';
import type { RefEvent } from '@/reader/refEvent';

const props = defineProps<{
    text: LocalizedText;
    lang: string;
    fallbacks?: readonly string[];
    /** References to show as active, as `kind:id`, one per zone of a link to several zones. */
    activeRefs?: ReadonlySet<string>;
    /** Developer mode: references without a target, as `kind:id` (one per zone), with the reason. */
    brokenRefs?: ReadonlyMap<string, string>;
}>();
const emit = defineEmits<{
    ref: [event: RefEvent];
    refHover: [event: RefEvent | null];
}>();

const root = useTemplateRef<HTMLElement>('root');
const html = computed(() => renderRichText(localize(props.text, props.lang, props.fallbacks)));

function refAt(target: EventTarget | null): RefEvent | null {
    const element = target instanceof Element ? target.closest<HTMLElement>('[data-ref]') : null;
    const ref = parseRef(element?.dataset.ref ?? '');
    return element == null || ref == null ? null : { ...ref, element };
}

function onClick(event: MouseEvent): void {
    const ref = refAt(event.target);
    if (ref != null) {
        event.preventDefault();
        emit('ref', ref);
    }
}

function onEnter(event: Event): void {
    const ref = refAt(event.target);
    if (ref != null) {
        emit('refHover', ref);
    }
}

function onLeave(event: MouseEvent | FocusEvent): void {
    const from = refAt(event.target);
    /* Moving inside the same reference (onto its bold text, say) is not leaving it. */
    if (from != null && refAt(event.relatedTarget)?.element !== from.element) {
        emit('refHover', null);
    }
}

watch(
    [root, html, () => props.activeRefs, () => props.brokenRefs],
    () => {
        for (const element of root.value?.querySelectorAll<HTMLElement>('[data-ref]') ?? []) {
            /* A link to several zones is active when one of them is, broken when one of them is. */
            const keys = refKeys(element.dataset.ref ?? '');
            const active = keys.some((key) => props.activeRefs?.has(key) ?? false);
            element.classList.toggle('ref--active', active);
            const broken = keys.flatMap((key) => props.brokenRefs?.get(key) ?? []);
            element.classList.toggle('ref--broken', broken.length > 0);
            if (broken.length === 0) {
                element.removeAttribute('title');
            } else {
                element.title = [...new Set(broken)].join('\n');
            }
        }
    },
    { flush: 'post', immediate: true },
);
</script>

<style scoped>
.rich-text :deep(p) {
    margin: 0 0 var(--space-3);
}

.rich-text :deep(p:last-child) {
    margin-bottom: 0;
}

.rich-text :deep(ul),
.rich-text :deep(ol) {
    margin: 0 0 var(--space-3);
    padding-left: var(--space-6);
}

.rich-text :deep(.ref) {
    padding: 0 var(--space-1);
    font: inherit;
    font-weight: var(--font-weight-medium);
    color: var(--color-accent);
    background: var(--color-accent-soft);
    border: none;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition:
        background var(--transition-fast),
        color var(--transition-fast);
}

.rich-text :deep(.ref:hover) {
    color: var(--color-accent-hover);
}

.rich-text :deep(a.ref) {
    text-decoration: none;
}

.rich-text :deep(a.ref::after) {
    content: ' →' / '';
}

.rich-text :deep(.ref--zone::before) {
    content: '◎ ' / '';
}

.rich-text :deep(.ref--active) {
    color: var(--color-text);
    background: var(--color-highlight-soft);
    box-shadow: var(--underline-highlight);
}

.rich-text :deep(.ref.ref--broken) {
    text-decoration: wavy underline var(--color-danger);
    text-underline-offset: var(--space-1);
}

.rich-text :deep(.ref--unknown) {
    color: inherit;
    background: none;
    cursor: auto;
}
</style>
