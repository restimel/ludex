<template>
    <ul class="toc-tree">
        <li
            v-for="entry in sections"
            :key="entry.section.id"
            class="toc-tree__item"
        >
            <RouterLink
                class="toc-tree__link"
                :class="{
                    'toc-tree__link--open': isOpen(entry),
                    'toc-tree__link--marked': marks(entry).length > 0,
                }"
                :to="link(entry)"
                :aria-current="entry === current ? 'location' : undefined"
                :lang="lang"
            >
                {{ localize(entry.section.title, lang, fallbacks) }}
            </RouterLink>
            <span
                v-if="marks(entry).length > 0"
                class="toc-tree__marks"
            >
                <UiBadge
                    v-for="mark in marks(entry)"
                    :key="mark"
                    variant="accent"
                >
                    {{ mark }}
                </UiBadge>
            </span>
            <span
                v-if="entry.section.flow && entry.section.flow !== 'sequence'"
                class="toc-tree__flow"
            >
                <UiBadge>{{ t(`reader.flow.${entry.section.flow}`) }}</UiBadge>
                <span
                    v-if="flowText(entry)"
                    :lang="lang"
                >
                    {{ localize(flowText(entry)!, lang, fallbacks) }}
                </span>
            </span>
            <ol
                v-if="entry === current && entry.steps.length > 1"
                class="toc-tree__steps"
                :aria-label="t('reader.sectionSteps')"
            >
                <li
                    v-for="step in entry.steps"
                    :key="step.step.id"
                >
                    <RouterLink
                        class="toc-tree__step"
                        :to="stepLink(step)"
                        :aria-current="step === currentStep ? 'step' : undefined"
                        :lang="lang"
                    >
                        {{
                            step.step.title
                                ? localize(step.step.title, lang, fallbacks)
                                : t('reader.stepNumber', { number: step.index + 1 })
                        }}
                    </RouterLink>
                </li>
            </ol>
            <TocTree
                v-if="entry.children.length > 0"
                :sections="entry.children"
                :current="current"
                :current-step="currentStep"
                :lang="lang"
                :fallbacks="fallbacks"
                :link="link"
                :step-link="stepLink"
                :marks="marks"
            />
        </li>
    </ul>
</template>

<script setup lang="ts">
/*
 * The contents of the rules: every visible section, nested, the current one
 * marked. The current section lists its steps, so a long section (the
 * questions of a FAQ, the parts of a board) has its own contents. `marks`
 * gives the labels to show on a section, such as the modules that change
 * it; a section with labels is highlighted.
 */
import { useI18n } from 'vue-i18n';
import type { RouteLocationRaw } from 'vue-router';
import { localize, type LocalizedText } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import type { VisibleSection, VisibleStep } from '@/reader/rules';

const props = defineProps<{
    sections: VisibleSection[];
    current: VisibleSection | null;
    currentStep: VisibleStep | null;
    lang: string;
    fallbacks: readonly string[];
    link: (section: VisibleSection) => RouteLocationRaw;
    stepLink: (step: VisibleStep) => RouteLocationRaw;
    marks: (section: VisibleSection) => string[];
}>();

const { t } = useI18n();

/* What the badge needs: how many times a loop runs, what decides a branch. */
function flowText(entry: VisibleSection): LocalizedText | undefined {
    const { flow, repeat, decidedBy } = entry.section;
    return flow === 'branch' ? decidedBy : repeat;
}

/* The current section and its ancestors. */
function isOpen(entry: VisibleSection): boolean {
    for (let section = props.current; section != null; section = section.parent) {
        if (section === entry) {
            return true;
        }
    }
    return false;
}
</script>

<style scoped>
.toc-tree {
    margin: 0;
    padding: 0;
    list-style: none;
}

.toc-tree .toc-tree {
    margin-left: var(--space-3);
    padding-left: var(--space-2);
    border-left: var(--border-width) solid var(--color-border);
}

.toc-tree__item {
    margin: var(--space-px) 0;
}

.toc-tree__link {
    display: block;
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
    border-radius: var(--radius-sm);
    transition: background var(--transition-fast);
}

.toc-tree__link:hover {
    color: var(--color-text);
    text-decoration: none;
    background: var(--color-surface-hover);
}

.toc-tree__link--open {
    font-weight: var(--font-weight-medium);
    color: var(--color-text);
}

.toc-tree__link[aria-current='location'] {
    font-weight: var(--font-weight-bold);
    color: var(--color-accent);
    background: var(--color-accent-soft);
}

.toc-tree__link--marked {
    color: var(--color-text);
    background: var(--color-highlight-soft);
    box-shadow: var(--marker-highlight);
}

.toc-tree__marks {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2) 0;
}

.toc-tree__steps {
    margin: 0 0 var(--space-1) var(--space-3);
    padding-left: var(--space-2);
    list-style: none;
    border-left: var(--border-width) solid var(--color-accent-soft);
}

.toc-tree__step {
    display: block;
    padding: var(--space-px) var(--space-2);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
    border-radius: var(--radius-sm);
}

.toc-tree__step:hover {
    color: var(--color-text);
    text-decoration: none;
    background: var(--color-surface-hover);
}

.toc-tree__step[aria-current='step'] {
    font-weight: var(--font-weight-bold);
    color: var(--color-accent);
}

.toc-tree__flow {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    align-items: center;
    padding: 0 var(--space-2) var(--space-1);
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
}
</style>
