<template>
    <GameState :state="state">
        <template #default="{ game: ready }">
            <div
                v-if="view"
                class="reader"
            >
                <aside class="reader__contents">
                    <div class="reader__settings">
                        <span>
                            {{ t('reader.summary', { count: countsLabel(view.config.players) }) }}
                            <UiBadge
                                v-for="module in activeModules"
                                :key="module.id"
                                variant="accent"
                            >
                                {{ text(module.name) }}
                            </UiBadge>
                        </span>
                        <RouterLink :to="{ name: 'game', params: { gameId: ready.pkg.id } }">
                            {{ t('reader.settings') }}
                        </RouterLink>
                        <RouterLink :to="glossaryLink">
                            {{ t('reader.glossary') }}
                        </RouterLink>
                    </div>
                    <DevPanel
                        v-if="dev"
                        :pkg="ready.pkg"
                        :lang="view.config.lang"
                        :links="devLinks"
                        :warnings="ready.warnings"
                        @go="go"
                    />
                    <RuleSearch
                        ref="ruleSearch"
                        :entries="searchIndex"
                        :lang="view.config.lang"
                        @select="onSearch"
                    />
                    <nav :aria-label="t('reader.contents')">
                        <h2 class="reader__heading">{{ t('reader.contents') }}</h2>
                        <div
                            v-if="activeModules.length > 0"
                            class="reader__changes"
                            role="group"
                            :aria-label="t('reader.showChanges')"
                        >
                            <span class="reader__changes-label">{{ t('reader.showChanges') }}</span>
                            <UiButton
                                v-for="module in activeModules"
                                :key="module.id"
                                :aria-pressed="highlighted.has(module.id)"
                                @click="toggleHighlight(module.id)"
                            >
                                {{ text(module.name) }}
                            </UiButton>
                        </div>
                        <TocTree
                            :sections="view.rules.sections"
                            :current="view.current?.section ?? null"
                            :current-step="view.current"
                            :lang="view.config.lang"
                            :fallbacks="ready.pkg.languages"
                            :link="sectionLink"
                            :step-link="stepLink"
                            :marks="sectionMarks"
                        />
                    </nav>
                </aside>

                <div class="reader__step">
                    <template v-if="view.current">
                        <UiButton
                            v-if="back"
                            class="reader__back"
                            variant="ghost"
                            aria-keyshortcuts="Backspace"
                            @click="goBack"
                        >
                            {{ t('reader.backTo', { title: stepTitle(back.step) }) }}
                        </UiButton>
                        <div ref="stepBox">
                            <StepContent
                                :pkg="ready.pkg"
                                :entry="view.current"
                                :lang="view.config.lang"
                                :players="view.config.players"
                                :active-refs="highlights.activeRefs.value"
                                :broken-refs="brokenRefs"
                                @ref="onRef"
                                @ref-hover="highlights.hoveredRef.value = $event"
                            />
                        </div>
                        <RouterLink
                            v-if="inComponentsSection"
                            class="reader__sheet-link"
                            :to="glossaryLink"
                        >
                            {{ t('reader.componentsSheet') }}
                        </RouterLink>
                        <DetailCard
                            class="reader__detail"
                            :pkg="ready.pkg"
                            :base-url="ready.entry.baseUrl"
                            :lang="view.config.lang"
                            :players="view.config.players"
                            :detail="detail"
                            @close="setDetail(null)"
                            @ref="onRef"
                        />
                        <footer class="reader__nav">
                            <UiButton
                                :disabled="previous == null"
                                @click="go(previous)"
                            >
                                {{ t('reader.previous') }}
                            </UiButton>
                            <span class="reader__position">
                                {{
                                    t('reader.stepOf', {
                                        current: view.current.index + 1,
                                        total: view.current.section.steps.length,
                                    })
                                }}
                            </span>
                            <UiButton
                                variant="primary"
                                :disabled="next == null"
                                @click="go(next)"
                            >
                                {{ t('reader.next') }}
                            </UiButton>
                        </footer>
                        <UiNotice
                            v-if="next == null"
                            class="reader__end"
                        >
                            {{ t('reader.end') }}
                        </UiNotice>
                    </template>
                    <UiNotice v-else>{{ t('reader.empty') }}</UiNotice>
                </div>

                <div class="reader__scene">
                    <SceneView
                        ref="sceneView"
                        :pkg="ready.pkg"
                        :base-url="ready.entry.baseUrl"
                        :scene="view.current?.scene ?? null"
                        :image="view.current?.step.image ?? null"
                        :lang="view.config.lang"
                        :related="highlights.related.value"
                        :active="highlights.active.value"
                        :labelled="highlights.labelled.value"
                        :inactive="highlights.inactive.value"
                        :zone-steps="zoneStepTitles"
                        :players="view.config.players"
                        @hover-zone="highlights.hoveredZone.value = $event"
                        @click-zone="onZoneClick"
                        @layout="connectorLayer?.redraw()"
                    />
                    <ComponentStrip
                        :pkg="ready.pkg"
                        :base-url="ready.entry.baseUrl"
                        :lang="view.config.lang"
                        :ids="highlights.components.value"
                        :open="detail?.kind === 'comp' ? detail.id : null"
                        @select="toggleDetail({ kind: 'comp', id: $event })"
                    />
                </div>
                <ConnectorLayer
                    ref="connectorLayer"
                    :connectors="connectors"
                />
            </div>
        </template>
    </GameState>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter, type LocationQueryRaw, type RouteLocationRaw } from 'vue-router';
import { countsLabel, localize, type LocalizedText } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import UiButton from '@ludex/ui/components/UiButton.vue';
import UiNotice from '@ludex/ui/components/UiNotice.vue';
import GameState from '@/components/GameState.vue';
import ComponentStrip from '@/components/reader/ComponentStrip.vue';
import ConnectorLayer, { type Connector } from '@/components/reader/ConnectorLayer.vue';
import DetailCard from '@/components/reader/DetailCard.vue';
import DevPanel from '@/components/reader/DevPanel.vue';
import RuleSearch from '@/components/reader/RuleSearch.vue';
import SceneView from '@/components/reader/SceneView.vue';
import StepContent from '@/components/reader/StepContent.vue';
import TocTree from '@/components/reader/TocTree.vue';
import { useGame } from '@/catalog/useGame';
import {
    configFromQuery,
    configToQuery,
    normalizeConfig,
    storeConfig,
    storedConfig,
    toConfiguration,
    type ReadingConfig,
} from '@/reader/config';
import { detailFromQuery, detailToQuery, type Detail } from '@/reader/detail';
import { linkIssues, useDevMode } from '@/reader/dev';
import { refKeys } from '@/reader/markdown';
import type { RefEvent } from '@/reader/refEvent';
import {
    firstStepOf,
    sectionModules,
    sectionPath,
    visibleRules,
    type VisibleSection,
    type VisibleStep,
} from '@/reader/rules';
import { buildIndex, type SearchEntry } from '@/reader/search';
import { trailFromQuery, trailOfJump, trailTo, trailToQuery } from '@/reader/trail';
import { useHighlights } from '@/reader/useHighlights';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const gameId = computed(() => String(route.params.gameId));
const state = useGame(gameId);
const game = computed(() => (state.value.status === 'ready' ? state.value.game : null));

/*
 * The configuration comes from the URL. A URL without one (or with a wrong
 * one) is completed from the last choice for this game, then rewritten.
 */
const config = computed<ReadingConfig | null>(() => {
    if (game.value == null) {
        return null;
    }
    const wanted = configFromQuery(route.query) ?? storedConfig(gameId.value);
    return wanted == null ? null : normalizeConfig(game.value.pkg, wanted);
});

const view = computed(() => {
    if (game.value == null || config.value == null) {
        return null;
    }
    const rules = visibleRules(game.value.pkg, toConfiguration(config.value));
    const section = rules.sectionById.get(String(route.params.sectionId));
    const stepId = String(route.params.stepId ?? '');
    const step = rules.stepById.get(stepId);
    let current: VisibleStep | null;
    if (section == null) {
        current = rules.steps[0] ?? null;
    } else if (step != null && step.section === section) {
        current = step;
    } else {
        current = firstStepOf(section);
    }
    return { rules, config: config.value, current, section };
});

const previous = computed(() => {
    const current = view.value?.current;
    return current == null ? null : (view.value?.rules.steps[current.order - 1] ?? null);
});
const next = computed(() => {
    const current = view.value?.current;
    return current == null ? null : (view.value?.rules.steps[current.order + 1] ?? null);
});

/*
 * The open card is in the URL (`d=comp:chef`): opening it is a navigation,
 * so Back closes it, and a link to the current step without `d` closes it.
 */
const detail = computed(() => detailFromQuery(route.query));

async function setDetail(next: Detail | null): Promise<void> {
    const query = { ...route.query, d: detailToQuery(next) };
    if (query.d === route.query.d) {
        return;
    }
    await router.push({ query });
}

async function toggleDetail(next: Detail): Promise<void> {
    const open = detail.value;
    await setDetail(open?.kind === next.kind && open.id === next.id ? null : next);
}

const highlights = useHighlights(
    computed(() => game.value?.pkg ?? null),
    config,
    computed(() => view.value?.current ?? null),
    detail,
);

const stepBox = useTemplateRef<HTMLElement>('stepBox');
const sceneView = useTemplateRef<InstanceType<typeof SceneView>>('sceneView');
const connectorLayer = useTemplateRef<InstanceType<typeof ConnectorLayer>>('connectorLayer');

const connectors = computed<Connector[]>(() => {
    const scene = sceneView.value;
    const box = stepBox.value;
    if (scene == null || box == null) {
        return [];
    }
    const zoneRefs = [...box.querySelectorAll<HTMLElement>('[data-ref^="zone:"]')];
    const links = highlights.links(
        (id) =>
            zoneRefs.find((element) => refKeys(element.dataset.ref ?? '').includes(`zone:${id}`)) ??
            null,
    );
    return [...links].map(([id, from]) => ({ from, to: () => scene.zoneClientRect(id) }));
});

/* Developer mode (`?dev=1`): the links without a target, listed and marked in the text. */
const dev = useDevMode(() => route.query.dev);

const devLinks = computed(() =>
    !dev.value || game.value == null || view.value == null
        ? []
        : linkIssues(game.value.pkg, view.value.rules, view.value.config.lang),
);

const brokenRefs = computed(() => {
    const current = view.value?.current;
    return new Map(
        devLinks.value
            .filter((issue) => issue.step === current)
            .map((issue) => [
                issue.ref,
                t(`dev.problem.${issue.problem}`, { scene: issue.scene ?? '' }),
            ]),
    );
});

const ruleSearch = useTemplateRef<InstanceType<typeof RuleSearch>>('ruleSearch');

const searchIndex = computed(() =>
    game.value == null || view.value == null
        ? []
        : buildIndex(
              game.value.pkg,
              view.value.rules,
              toConfiguration(view.value.config),
              view.value.config.lang,
          ),
);

async function onSearch(entry: SearchEntry): Promise<void> {
    const rules = view.value?.rules;
    if (rules == null) {
        return;
    }
    if (entry.kind === 'step') {
        await jump(rules.stepById.get(entry.id) ?? null);
    } else if (entry.kind === 'section') {
        const section = rules.sectionById.get(entry.id);
        if (section != null) {
            await router.push(sectionLink(section));
        }
    } else {
        await setDetail({ kind: entry.kind, id: entry.id });
    }
}

const glossaryLink = computed<RouteLocationRaw>(() => ({
    name: 'glossary',
    params: { gameId: gameId.value },
    query: config.value == null ? {} : configToQuery(config.value),
}));

/* The components section links to the full sheet of the components. */
const inComponentsSection = computed(() => {
    const section = view.value?.current?.section;
    return section != null && sectionPath(section)[0]?.section.type === 'components';
});

const activeModules = computed(() => {
    const ids = new Set(config.value?.modules ?? []);
    return (game.value?.pkg.modules ?? []).filter((module) => ids.has(module.id));
});

/*
 * Modules whose changes the contents highlight, so a reader who knows the
 * base game sees where a module changes the rules. Only active modules count.
 */
const highlighted = shallowRef<ReadonlySet<string>>(new Set());

watch(gameId, () => {
    highlighted.value = new Set();
});

function toggleHighlight(id: string): void {
    const next = new Set(highlighted.value);
    if (!next.delete(id)) {
        next.add(id);
    }
    highlighted.value = next;
}

function sectionMarks(section: VisibleSection): string[] {
    const ids = sectionModules(section);
    return activeModules.value
        .filter((module) => highlighted.value.has(module.id) && ids.has(module.id))
        .map((module) => text(module.name));
}

function text(value: LocalizedText): string {
    return localize(value, config.value?.lang ?? '', game.value?.pkg.languages ?? []);
}

function stepTitle(step: VisibleStep): string {
    return text(step.step.title ?? step.section.section.title);
}

/*
 * The steps the reader jumped away from (`from=` in the URL), and the last
 * one still visible. A step the reader is back on by Previous or Next is done.
 */
const trail = computed(() => trailFromQuery(route.query));

const back = computed(() => {
    const rules = view.value?.rules;
    const current = view.value?.current;
    const ids = current == null ? trail.value : trailTo(trail.value, current.step.id);
    for (let index = ids.length - 1; index >= 0 && rules != null; index--) {
        const step = rules.stepById.get(ids[index] ?? '');
        if (step != null) {
            return { step, trail: ids.slice(0, index) };
        }
    }
    return null;
});

function readQuery(nextTrail: readonly string[]): LocationQueryRaw {
    return {
        ...(config.value == null ? {} : configToQuery(config.value)),
        from: trailToQuery(nextTrail),
    };
}

function jumpTrail(target: string): string[] {
    const current = view.value?.current;
    return current == null
        ? trailTo(trail.value, target)
        : trailOfJump(trail.value, current.step.id, target);
}

function stepLink(
    step: VisibleStep,
    nextTrail: readonly string[] = trailTo(trail.value, step.step.id),
): RouteLocationRaw {
    return {
        name: 'read',
        params: { gameId: gameId.value, sectionId: step.section.section.id, stepId: step.step.id },
        query: readQuery(nextTrail),
    };
}

/* A section of the contents, of the text or of the search: a jump, so the trail gets the current step. */
function sectionLink(section: VisibleSection): RouteLocationRaw {
    const first = firstStepOf(section);
    const nextTrail = jumpTrail(first?.step.id ?? '');
    if (first != null && first.section !== section) {
        return stepLink(first, nextTrail);
    }
    return {
        name: 'read',
        params: { gameId: gameId.value, sectionId: section.section.id },
        query: readQuery(nextTrail),
    };
}

/* The next or previous step: the trail stays. */
async function go(step: VisibleStep | null): Promise<void> {
    if (step != null) {
        await router.push(stepLink(step));
    }
}

async function jump(step: VisibleStep | null): Promise<void> {
    if (step != null) {
        await router.push(stepLink(step, jumpTrail(step.step.id)));
    }
}

async function goBack(): Promise<void> {
    if (back.value != null) {
        await router.push(stepLink(back.value.step, back.value.trail));
    }
}

/* Keep the URL complete and canonical, and remember the configuration. */
watch(
    view,
    async (current, _, onCleanup) => {
        let cancelled = false;
        onCleanup(() => {
            cancelled = true;
        });
        if (game.value == null) {
            return;
        }
        if (config.value == null) {
            await router.replace({ name: 'game', params: { gameId: gameId.value } });
            return;
        }
        storeConfig(gameId.value, config.value);
        const step = current?.current;
        const query = configToQuery(config.value);
        const sameQuery = Object.entries(query).every(([key, value]) => route.query[key] === value);
        const sameStep =
            step == null ||
            (route.params.sectionId === step.section.section.id &&
                route.params.stepId === step.step.id);
        if (!cancelled && (!sameQuery || !sameStep)) {
            await router.replace(step == null ? { query } : stepLink(step));
        }
    },
    { immediate: true },
);

async function onRef(ref: RefEvent): Promise<void> {
    const rules = view.value?.rules;
    if (rules == null) {
        return;
    }
    if (ref.kind === 'zone') {
        highlights.togglePin(...ref.ids);
    } else if (ref.kind === 'comp' || ref.kind === 'term') {
        await toggleDetail({ kind: ref.kind, id: ref.id });
    } else if (ref.kind === 'step') {
        await jump(rules.stepById.get(ref.id) ?? null);
    } else if (ref.kind === 'section') {
        const section = rules.sectionById.get(ref.id);
        if (section != null) {
            await router.push(sectionLink(section));
        }
    }
}

/*
 * The zones of the shown scene that open the step explaining them, except
 * the current step: a click on such a zone pins it, like the other zones.
 */
const zoneSteps = computed(() => {
    const current = view.value?.current;
    const scene = game.value?.pkg.scenes?.find((candidate) => candidate.id === current?.scene);
    const steps = new Map<string, VisibleStep>();
    for (const zone of scene?.zones ?? []) {
        const step = zone.step == null ? null : view.value?.rules.stepById.get(zone.step);
        if (step != null && step !== current) {
            steps.set(zone.id, step);
        }
    }
    return steps;
});

const zoneStepTitles = computed(
    () => new Map([...zoneSteps.value].map(([id, step]) => [id, stepTitle(step)])),
);

async function onZoneClick(id: string): Promise<void> {
    const step = zoneSteps.value.get(id);
    if (step == null) {
        highlights.togglePin(id);
    } else {
        await jump(step);
    }
}

function onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        target?.closest('input, textarea, select')
    ) {
        return;
    }
    if (event.key === '/') {
        event.preventDefault();
        ruleSearch.value?.focus();
    } else if (event.key === 'Escape') {
        highlights.reset();
        void setDetail(null);
    } else if (event.key === 'ArrowRight') {
        void go(next.value);
    } else if (event.key === 'ArrowLeft') {
        void go(previous.value);
    } else if (event.key === 'Backspace') {
        void goBack();
    }
}

onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<style scoped>
.reader {
    display: grid;
    grid-template-columns: var(--size-sidebar) minmax(0, 1fr) minmax(0, 1.2fr);
    gap: var(--space-6);
    align-items: start;
}

.reader__contents,
.reader__scene {
    position: sticky;
    top: calc(var(--size-header) + var(--space-4));
}

.reader__contents {
    max-height: calc(100vh - var(--size-header) - var(--space-8));
    padding-right: var(--space-2);
    overflow-y: auto;
}

.reader__settings {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-bottom: var(--space-4);
    padding: var(--space-3) var(--space-4);
    font-size: var(--font-size-sm);
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-lg);
}

.reader__heading {
    margin: 0 0 var(--space-2);
    padding: 0 var(--space-2);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: var(--letter-spacing-caps);
}

.reader__changes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    margin-bottom: var(--space-3);
    padding: 0 var(--space-2);
}

.reader__changes-label {
    width: 100%;
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
}

.reader__step {
    padding: var(--space-6);
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
}

.reader__back {
    margin-bottom: var(--space-4);
}

.reader__nav {
    display: flex;
    gap: var(--space-4);
    align-items: center;
    justify-content: space-between;
    margin-top: var(--space-6);
    padding-top: var(--space-4);
    border-top: var(--border-width) solid var(--color-border);
}

.reader__position {
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}

.reader__sheet-link {
    display: inline-block;
    margin-top: var(--space-4);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
}

.reader__detail {
    margin-top: var(--space-4);
}

.reader__end {
    margin-top: var(--space-4);
}
</style>
