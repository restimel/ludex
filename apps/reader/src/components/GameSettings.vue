<template>
    <div class="game-settings">
        <header class="game-settings__header">
            <img
                v-if="cover"
                class="game-settings__cover"
                :src="cover"
                alt=""
            />
            <div>
                <h1
                    class="game-settings__title"
                    :lang="config.lang"
                >
                    {{ text(pkg.game.title) }}
                </h1>
                <RichText
                    v-if="pkg.game.description"
                    :text="pkg.game.description"
                    :lang="config.lang"
                    :fallbacks="pkg.languages"
                />
            </div>
        </header>

        <section class="game-settings__panel">
            <h2 class="game-settings__panel-title">{{ t('game.settings') }}</h2>

            <fieldset
                v-if="pkg.languages.length > 1"
                class="game-settings__field"
            >
                <legend>{{ t('game.rulesLanguage') }}</legend>
                <UiSelect
                    v-model="config.lang"
                    :options="languageOptions"
                    :label="t('game.rulesLanguage')"
                />
            </fieldset>

            <fieldset class="game-settings__field">
                <legend>{{ t('game.players') }}</legend>
                <PlayerChoice
                    :model-value="config.players"
                    :groups="groups"
                    @update:model-value="setPlayers"
                />
            </fieldset>

            <fieldset
                v-if="options.length > 0"
                class="game-settings__field"
            >
                <legend>{{ t('game.modules') }}</legend>
                <ul class="game-settings__modules">
                    <li
                        v-for="option in options"
                        :key="option.module.id"
                    >
                        <UiCheckbox
                            :model-value="option.active"
                            :disabled="!canToggle(option)"
                            @update:model-value="toggleModule(option.module.id, $event)"
                        >
                            <span :lang="config.lang">{{ text(option.module.name) }}</span>
                            <UiBadge>{{ t(`game.moduleKind.${option.module.kind}`) }}</UiBadge>
                        </UiCheckbox>
                        <RichText
                            v-if="option.module.description"
                            class="game-settings__module-text"
                            :text="option.module.description"
                            :lang="config.lang"
                            :fallbacks="pkg.languages"
                        />
                        <p
                            v-for="reason in reasons(option)"
                            :key="reason"
                            class="game-settings__module-text"
                        >
                            {{ reason }}
                        </p>
                    </li>
                </ul>
            </fieldset>

            <div class="game-settings__start">
                <UiButton
                    variant="primary"
                    @click="start"
                >
                    {{ t('game.start') }}
                </UiButton>
                <template v-if="imported">
                    <span class="game-settings__offline">{{ t('game.imported') }}</span>
                    <UiButton
                        variant="ghost"
                        @click="remove"
                    >
                        {{ t('game.remove') }}
                    </UiButton>
                </template>
                <span
                    v-else-if="offline && offline.state !== 'unsupported'"
                    class="game-settings__offline"
                    role="status"
                >
                    {{ t(`game.offline.${offline.state}`, offline) }}
                </span>
            </div>
        </section>

        <section
            v-if="pkg.game.publisher || pkg.game.credits || pkg.version"
            class="game-settings__credits"
        >
            <h2>{{ t('game.credits') }}</h2>
            <dl :lang="config.lang">
                <template v-if="pkg.game.publisher">
                    <dt :lang="locale">{{ t('game.publisher') }}</dt>
                    <dd>
                        {{ pkg.game.publisher
                        }}<template v-if="pkg.game.year">, {{ pkg.game.year }}</template>
                    </dd>
                </template>
                <template
                    v-for="credit in pkg.game.credits"
                    :key="text(credit.role)"
                >
                    <dt>{{ text(credit.role) }}</dt>
                    <dd>{{ credit.names.join(', ') }}</dd>
                </template>
                <template v-if="pkg.version">
                    <dt :lang="locale">{{ t('game.version') }}</dt>
                    <dd>{{ pkg.version }}</dd>
                </template>
            </dl>
        </section>
    </div>
</template>

<script setup lang="ts">
import { computed, reactive } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { countsLabel, localize, type LocalizedText } from '@ludex/format';
import UiBadge from '@ludex/ui/components/UiBadge.vue';
import UiButton from '@ludex/ui/components/UiButton.vue';
import UiCheckbox from '@ludex/ui/components/UiCheckbox.vue';
import UiSelect from '@ludex/ui/components/UiSelect.vue';
import PlayerChoice from '@/components/PlayerChoice.vue';
import RichText from '@/components/RichText.vue';
import { IMPORTED_SOURCE } from '@/catalog/imported';
import { offlineStatus } from '@/catalog/offline';
import { removeImported } from '@/catalog/store';
import type { LoadedGame } from '@/catalog/sources';
import { languageName } from '@/i18n/languageName';
import { assetUrl, findAsset } from '@/reader/assets';
import {
    configToQuery,
    normalizeConfig,
    readingGroups,
    storeConfig,
    storedConfig,
    toConfiguration,
} from '@/reader/config';
import { moduleOptions, type ModuleOption } from '@/reader/modules';
import { firstStepOf, visibleRules } from '@/reader/rules';

const props = defineProps<{ game: LoadedGame }>();

const { t, locale } = useI18n();
const router = useRouter();

const pkg = computed(() => props.game.pkg);
const config = reactive(
    normalizeConfig(props.game.pkg, {
        lang: locale.value,
        ...storedConfig(props.game.pkg.id),
    }),
);

function text(value: LocalizedText): string {
    return localize(value, config.lang, pkg.value.languages);
}

const cover = computed(() => {
    const asset = findAsset(pkg.value, pkg.value.game.cover);
    return asset == null ? null : assetUrl(asset, props.game.entry.baseUrl, config.lang);
});

const languageOptions = computed(() =>
    pkg.value.languages.map((lang) => ({
        value: lang,
        label: languageName(lang, locale.value),
        lang: locale.value,
    })),
);

const groups = computed(() => readingGroups(pkg.value, config.modules));

const options = computed(() => moduleOptions(pkg.value, config.players, config.modules));

const offline = computed(() => offlineStatus.get(pkg.value.id) ?? null);
const imported = computed(() => props.game.entry.source === IMPORTED_SOURCE);

async function remove(): Promise<void> {
    if (!window.confirm(t('game.removeConfirm', { title: text(pkg.value.game.title) }))) {
        return;
    }
    await removeImported(pkg.value.id);
    await router.push({ name: 'catalog' });
}

function moduleName(id: string): string {
    const module = pkg.value.modules?.find((candidate) => candidate.id === id);
    return module == null ? id : text(module.name);
}

function canToggle(option: ModuleOption): boolean {
    return (
        option.active ||
        (option.offered && option.missing.length === 0 && option.conflicts.length === 0)
    );
}

function reasons(option: ModuleOption): string[] {
    if (option.active) {
        return [];
    }
    const list: string[] = [];
    if (!option.offered) {
        list.push(t('game.moduleNotOffered', { count: countsLabel(config.players) }));
    }
    if (option.missing.length > 0) {
        list.push(t('game.moduleRequires', { modules: option.missing.map(moduleName).join(', ') }));
    }
    if (option.conflicts.length > 0) {
        list.push(
            t('game.moduleConflicts', { modules: option.conflicts.map(moduleName).join(', ') }),
        );
    }
    return list;
}

/* Changing a setting can turn off modules that no longer apply. */
function update(players: number[], modules: string[]): void {
    const next = normalizeConfig(pkg.value, { lang: config.lang, players, modules });
    config.players = next.players;
    config.modules = next.modules;
}

function setPlayers(players: number[]): void {
    update(players, config.modules);
}

function toggleModule(id: string, on: boolean): void {
    update(
        config.players,
        on ? [...config.modules, id] : config.modules.filter((module) => module !== id),
    );
}

async function start(): Promise<void> {
    storeConfig(pkg.value.id, { ...config });
    const rules = visibleRules(pkg.value, toConfiguration(config));
    const first = rules.sections[0] == null ? null : firstStepOf(rules.sections[0]);
    await router.push({
        name: 'read',
        params: {
            gameId: pkg.value.id,
            sectionId: first?.section.section.id ?? rules.sections[0]?.section.id ?? '',
            stepId: first?.step.id ?? '',
        },
        query: configToQuery(config),
    });
}
</script>

<style scoped>
.game-settings__header {
    display: flex;
    gap: var(--space-6);
    align-items: center;
    margin-bottom: var(--space-8);
}

.game-settings__cover {
    width: var(--size-cover);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-md);
}

.game-settings__title {
    margin: 0 0 var(--space-2);
    font-size: var(--font-size-xl);
}

.game-settings__panel {
    padding: var(--space-6);
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
}

.game-settings__panel-title {
    margin: 0 0 var(--space-6);
}

.game-settings__field {
    margin: 0 0 var(--space-6);
    padding: 0;
    border: none;
}

.game-settings__field legend {
    margin-bottom: var(--space-2);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-bold);
}

.game-settings__modules {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
}

.game-settings__module-text {
    margin: var(--space-1) 0 0 var(--space-6);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}

.game-settings__start {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    align-items: center;
    padding-top: var(--space-4);
    border-top: var(--border-width) solid var(--color-border);
}

.game-settings__offline {
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}

.game-settings__credits {
    margin-top: var(--space-8);
    font-size: var(--font-size-sm);
}

.game-settings__credits dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-6);
    margin: 0;
}

.game-settings__credits dt {
    font-weight: var(--font-weight-medium);
}

.game-settings__credits dd {
    margin: 0;
    color: var(--color-text-muted);
}
</style>
