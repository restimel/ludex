<template>
    <article
        class="step-content"
        :lang="lang"
    >
        <nav
            class="step-content__path"
            :aria-label="t('reader.contents')"
        >
            <span
                v-for="ancestor in path"
                :key="ancestor.section.id"
                class="step-content__ancestor"
            >
                {{ text(ancestor.section.title) }}
            </span>
        </nav>

        <header class="step-content__header">
            <h1 class="step-content__title">
                {{ text(entry.step.title ?? entry.section.section.title) }}
            </h1>
            <UiBadge
                v-for="module in modules"
                :key="module.id"
                variant="accent"
            >
                {{ text(module.name) }}
            </UiBadge>
            <UiBadge
                v-if="entry.players.length < players.length"
                :lang="locale"
            >
                {{ t('reader.forPlayers', { count: countsLabel(entry.players) }) }}
            </UiBadge>
        </header>

        <RichText
            v-if="entry.index === 0 && entry.section.section.intro"
            class="step-content__intro"
            :text="entry.section.section.intro"
            :lang="lang"
            :fallbacks="pkg.languages"
            :active-refs="activeRefs"
            :broken-refs="brokenRefs"
            @ref="emit('ref', $event)"
            @ref-hover="emit('refHover', $event)"
        />
        <RichText
            :text="entry.step.text"
            :lang="lang"
            :fallbacks="pkg.languages"
            :active-refs="activeRefs"
            :broken-refs="brokenRefs"
            @ref="emit('ref', $event)"
            @ref-hover="emit('refHover', $event)"
        />

        <div
            v-for="(block, index) in entry.blocks"
            :key="index"
            class="step-content__block"
            :class="`step-content__block--${block.kind ?? 'text'}`"
        >
            <p
                v-if="block.kind && block.kind !== 'text'"
                class="step-content__block-label"
                :lang="locale"
            >
                {{ t(`reader.block.${block.kind}`) }}
            </p>
            <UiBadge
                v-for="module in modulesOf(block.when, pkg)"
                :key="module.id"
                variant="accent"
            >
                {{ text(module.name) }}
            </UiBadge>
            <UiBadge
                v-if="block.players.length < entry.players.length"
                :lang="locale"
            >
                {{ t('reader.forPlayers', { count: countsLabel(block.players) }) }}
            </UiBadge>
            <RichText
                :text="block.text"
                :lang="lang"
                :fallbacks="pkg.languages"
                :active-refs="activeRefs"
                :broken-refs="brokenRefs"
                @ref="emit('ref', $event)"
                @ref-hover="emit('refHover', $event)"
            />
        </div>
    </article>
</template>

<script setup lang="ts">
/* The text of one step: where it is in the rules, its title, text and blocks. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { countsLabel, localize, type LocalizedText, type Package } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import RichText from '@/components/RichText.vue';
import type { RefEvent } from '@/reader/refEvent';
import { modulesOf, sectionPath, type VisibleStep } from '@/reader/rules';

const props = defineProps<{
    pkg: Package;
    entry: VisibleStep;
    lang: string;
    /** The player counts the reader reads for. A step or block shown for fewer counts says which. */
    players: readonly number[];
    activeRefs: ReadonlySet<string>;
    /** Developer mode: references without a target, with the reason. */
    brokenRefs?: ReadonlyMap<string, string>;
}>();
const emit = defineEmits<{ ref: [event: RefEvent]; refHover: [event: RefEvent | null] }>();

const { t, locale } = useI18n();

function text(value: LocalizedText): string {
    return localize(value, props.lang, props.pkg.languages);
}

const path = computed(() => sectionPath(props.entry.section));

/* Modules that bring this step or one of its sections into the rules. */
const modules = computed(() => {
    const conditions = [
        props.entry.step.when,
        ...path.value.map((section) => section.section.when),
    ];
    const found = new Map(
        conditions
            .flatMap((when) => modulesOf(when, props.pkg))
            .map((module) => [module.id, module]),
    );
    return [...found.values()];
});
</script>

<style scoped>
.step-content__path {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: var(--letter-spacing-caps);
}

.step-content__ancestor + .step-content__ancestor::before {
    margin-right: var(--space-2);
    content: '›' / '';
}

.step-content__header {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    margin: var(--space-2) 0 var(--space-4);
}

.step-content__title {
    margin: 0;
    font-size: var(--font-size-xl);
}

.step-content__intro {
    margin-bottom: var(--space-3);
    color: var(--color-text-muted);
}

.step-content__block {
    margin-top: var(--space-3);
}

.step-content__block--note,
.step-content__block--exception,
.step-content__block--tip {
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-md);
}

.step-content__block--note {
    background: var(--color-note-soft);
}

.step-content__block--exception {
    background: var(--color-exception-soft);
}

.step-content__block--tip {
    background: var(--color-tip-soft);
}

.step-content__block-label {
    margin: 0 0 var(--space-1);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    text-transform: uppercase;
    letter-spacing: var(--letter-spacing-caps);
}

.step-content__block--note .step-content__block-label {
    color: var(--color-note);
}

.step-content__block--exception .step-content__block-label {
    color: var(--color-exception);
}

.step-content__block--tip .step-content__block-label {
    color: var(--color-tip);
}
</style>
