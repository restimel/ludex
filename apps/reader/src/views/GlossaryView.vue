<template>
    <section class="glossary">
        <GameState :state="state">
            <template #default="{ game: ready }">
                <RouterLink
                    v-if="config"
                    :to="backLink"
                >
                    {{ t('reader.backToRules') }}
                </RouterLink>
                <h1 class="glossary__title">{{ t('reader.glossary') }}</h1>
                <template v-if="config">
                    <h2>{{ t('reader.components') }}</h2>
                    <ul class="glossary__list">
                        <li
                            v-for="{ component, depth } in components"
                            :id="`comp-${component.id}`"
                            :key="component.id"
                            class="glossary__item"
                            :style="{ marginLeft: `calc(${depth} * var(--space-8))` }"
                            :lang="config.lang"
                        >
                            <img
                                v-if="image(component.asset)"
                                class="glossary__image"
                                :src="image(component.asset) ?? ''"
                                alt=""
                            />
                            <div>
                                <h3 class="glossary__name">
                                    {{ text(component.name) }}
                                    <UiBadge
                                        v-if="quantityText(component.quantity, config.players)"
                                        :lang="locale"
                                    >
                                        {{
                                            t('reader.quantity', {
                                                count: quantityText(
                                                    component.quantity,
                                                    config.players,
                                                ),
                                            })
                                        }}
                                    </UiBadge>
                                </h3>
                                <RichText
                                    v-if="component.description"
                                    :text="component.description"
                                    :lang="config.lang"
                                    :fallbacks="ready.pkg.languages"
                                    @ref="onRef"
                                />
                            </div>
                        </li>
                    </ul>

                    <template v-if="terms.length > 0">
                        <h2>{{ t('reader.terms') }}</h2>
                        <dl class="glossary__terms">
                            <div
                                v-for="term in terms"
                                :id="`term-${term.id}`"
                                :key="term.id"
                                class="glossary__item"
                                :lang="config.lang"
                            >
                                <img
                                    v-if="image(term.asset)"
                                    class="glossary__icon"
                                    :src="image(term.asset) ?? ''"
                                    alt=""
                                />
                                <div>
                                    <dt class="glossary__name">{{ text(term.name) }}</dt>
                                    <dd class="glossary__definition">
                                        <RichText
                                            :text="term.definition"
                                            :lang="config.lang"
                                            :fallbacks="ready.pkg.languages"
                                            @ref="onRef"
                                        />
                                    </dd>
                                </div>
                            </div>
                        </dl>
                    </template>
                </template>
            </template>
        </GameState>
    </section>
</template>

<script setup lang="ts">
/* Every component and term of a game, for this configuration. */
import { computed, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router';
import { localize, matches, type LocalizedText } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import GameState from '@/components/GameState.vue';
import RichText from '@/components/RichText.vue';
import { useGame } from '@/catalog/useGame';
import { assetUrl, findAsset } from '@/reader/assets';
import {
    configFromQuery,
    configToQuery,
    normalizeConfig,
    storedConfig,
    toConfiguration,
} from '@/reader/config';
import { componentTree } from '@/reader/highlight';
import { quantityText } from '@/reader/players';
import type { RefEvent } from '@/reader/refEvent';
import { firstStepOf, visibleRules } from '@/reader/rules';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();

const gameId = computed(() => String(route.params.gameId));
const state = useGame(gameId);
const game = computed(() => (state.value.status === 'ready' ? state.value.game : null));

const config = computed(() => {
    if (game.value == null) {
        return null;
    }
    const wanted = configFromQuery(route.query) ?? storedConfig(gameId.value) ?? {};
    return normalizeConfig(game.value.pkg, wanted);
});

const components = computed(() =>
    game.value == null || config.value == null
        ? []
        : componentTree(game.value.pkg, toConfiguration(config.value)),
);

const terms = computed(() => {
    if (game.value == null || config.value == null) {
        return [];
    }
    const configuration = toConfiguration(config.value);
    return (game.value.pkg.glossary ?? []).filter((term) => matches(term.when, configuration));
});

const backLink = computed<RouteLocationRaw>(() => ({
    name: 'read',
    params: { gameId: gameId.value, sectionId: game.value?.pkg.sections[0]?.id ?? '' },
    query: config.value == null ? {} : configToQuery(config.value),
}));

function text(value: LocalizedText): string {
    return localize(value, config.value?.lang ?? '', game.value?.pkg.languages ?? []);
}

function image(id: string | undefined): string | null {
    const pkg = game.value?.pkg;
    const asset = pkg == null ? null : findAsset(pkg, id);
    return asset == null || game.value == null
        ? null
        : assetUrl(asset, game.value.entry.baseUrl, config.value?.lang ?? '');
}

async function onRef(ref: RefEvent): Promise<void> {
    if (ref.kind === 'comp' || ref.kind === 'term') {
        await nextTick();
        document.getElementById(`${ref.kind}-${ref.id}`)?.scrollIntoView({ behavior: 'smooth' });
        return;
    }
    if (game.value == null || config.value == null) {
        return;
    }
    const rules = visibleRules(game.value.pkg, toConfiguration(config.value));
    const step =
        ref.kind === 'step'
            ? rules.stepById.get(ref.id)
            : ref.kind === 'section'
              ? (() => {
                    const section = rules.sectionById.get(ref.id);
                    return section == null ? undefined : firstStepOf(section);
                })()
              : undefined;
    if (step != null) {
        await router.push({
            name: 'read',
            params: {
                gameId: gameId.value,
                sectionId: step.section.section.id,
                stepId: step.step.id,
            },
            query: configToQuery(config.value),
        });
    }
}
</script>

<style scoped>
.glossary {
    max-width: var(--size-content);
    margin: 0 auto;
}

.glossary__title {
    font-size: var(--font-size-xl);
}

.glossary__list,
.glossary__terms {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
}

.glossary__item {
    display: flex;
    gap: var(--space-4);
    align-items: flex-start;
    padding: var(--space-3);
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
}

.glossary__image {
    width: var(--size-thumbnail);
    border-radius: var(--radius-sm);
}

.glossary__icon {
    width: var(--space-8);
}

.glossary__name {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    margin: 0 0 var(--space-1);
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-bold);
}

.glossary__definition {
    margin: 0;
}
</style>
