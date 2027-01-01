<template>
    <section
        class="dev-panel"
        :aria-label="t('dev.title')"
    >
        <h2 class="dev-panel__heading">
            {{ t('dev.title') }}
            <UiBadge :variant="links.length + warnings.length > 0 ? 'accent' : 'neutral'">
                {{ links.length + warnings.length }}
            </UiBadge>
        </h2>
        <p
            v-if="links.length + warnings.length === 0"
            class="dev-panel__empty"
        >
            {{ t('dev.none') }}
        </p>
        <template v-if="links.length > 0">
            <h3 class="dev-panel__title">{{ t('dev.links') }}</h3>
            <ul class="dev-panel__list">
                <li
                    v-for="(issue, index) in links"
                    :key="index"
                >
                    <button
                        class="dev-panel__link"
                        type="button"
                        @click="emit('go', issue.step)"
                    >
                        {{ text(issue.step.step.title ?? issue.step.section.section.title) }}
                    </button>
                    <span
                        ><code>{{ issue.ref }}</code> {{ problemText(issue) }}</span
                    >
                </li>
            </ul>
        </template>
        <template v-if="warnings.length > 0">
            <h3 class="dev-panel__title">{{ t('dev.warnings') }}</h3>
            <ul class="dev-panel__list">
                <li
                    v-for="(issue, index) in warnings"
                    :key="index"
                >
                    <code>{{ issue.path }}</code>
                    <span>{{ issue.message }}</span>
                </li>
            </ul>
        </template>
        <p class="dev-panel__off">{{ t('dev.off') }}</p>
    </section>
</template>

<script setup lang="ts">
/*
 * Developer mode: the problems of the package for this configuration. The
 * links come from the visible steps; the warnings come from the validator.
 */
import { useI18n } from 'vue-i18n';
import { localize, type Issue, type LocalizedText, type Package } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import type { LinkIssue } from '@/reader/dev';
import type { VisibleStep } from '@/reader/rules';

const props = defineProps<{
    pkg: Package;
    lang: string;
    links: readonly LinkIssue[];
    warnings: readonly Issue[];
}>();
const emit = defineEmits<{ go: [step: VisibleStep] }>();

const { t } = useI18n();

function text(value: LocalizedText): string {
    return localize(value, props.lang, props.pkg.languages);
}

function problemText(issue: LinkIssue): string {
    return t(`dev.problem.${issue.problem}`, { scene: issue.scene ?? '' });
}
</script>

<style scoped>
.dev-panel {
    margin-bottom: var(--space-4);
    padding: var(--space-3) var(--space-4);
    font-size: var(--font-size-sm);
    background: var(--color-surface);
    border: var(--border-width) dashed var(--color-danger);
    border-radius: var(--radius-lg);
}

.dev-panel__heading {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    margin: 0 0 var(--space-2);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-bold);
}

.dev-panel__title {
    margin: var(--space-3) 0 var(--space-1);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: var(--letter-spacing-caps);
}

.dev-panel__list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-wrap: anywhere;
}

.dev-panel__list li {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
}

.dev-panel__link {
    padding: 0;
    font: inherit;
    font-weight: var(--font-weight-medium);
    color: var(--color-accent);
    background: none;
    border: none;
    cursor: pointer;
}

.dev-panel__link:hover {
    color: var(--color-accent-hover);
}

.dev-panel__empty,
.dev-panel__off {
    margin: 0;
    color: var(--color-text-muted);
}

.dev-panel__off {
    margin-top: var(--space-3);
    font-size: var(--font-size-xs);
}
</style>
