<template>
    <figure
        v-if="image"
        class="scene-view"
    >
        <div
            ref="frame"
            class="scene-view__frame"
        >
            <img
                class="scene-view__image"
                :src="image.url"
                :alt="image.alt"
                :width="image.width"
                :height="image.height"
                @load="emit('layout')"
            />
            <!--
                eslint-disable vuejs-accessibility/mouse-events-have-key-events,
                vuejs-accessibility/click-events-have-key-events,
                vuejs-accessibility/no-static-element-interactions -- the zones are a
                mouse shortcut: every zone is also reachable from the references of
                the text, which are buttons.
            -->
            <svg
                v-if="zones.length > 0"
                class="scene-view__zones"
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-hidden="true"
                @mouseover="onHover"
                @mouseleave="emit('hoverZone', null)"
                @click="onClick"
            >
                <template
                    v-for="zone in zones"
                    :key="zone.id"
                >
                    <rect
                        v-if="'rect' in zone"
                        :class="zoneClass(zone.id)"
                        :data-zone="zone.id"
                        :x="zone.rect.x"
                        :y="zone.rect.y"
                        :width="zone.rect.width"
                        :height="zone.rect.height"
                        vector-effect="non-scaling-stroke"
                    />
                    <polygon
                        v-else
                        :class="zoneClass(zone.id)"
                        :data-zone="zone.id"
                        :points="zone.polygon.map((point) => point.join(',')).join(' ')"
                        vector-effect="non-scaling-stroke"
                    />
                </template>
            </svg>
            <span
                v-for="label in labels"
                :key="label.id"
                class="scene-view__label"
                :class="{
                    'scene-view__label--unused': label.unused,
                    'scene-view__label--inside': label.inside,
                }"
                :style="{ left: `${label.x * 100}%`, top: `${label.y * 100}%` }"
            >
                <span :lang="lang">{{ label.text }}</span>
                <span
                    v-if="label.unused"
                    class="scene-view__label-note"
                >
                    {{ label.unused }}
                </span>
                <span
                    v-if="label.opens"
                    class="scene-view__label-note"
                >
                    {{ t('reader.zoneOpens', { title: label.opens }) }}
                </span>
            </span>
        </div>
        <figcaption
            v-if="image.caption"
            class="scene-view__caption"
            :lang="lang"
        >
            {{ image.caption }}
        </figcaption>
    </figure>
    <UiNotice v-else>{{ t('reader.noScene') }}</UiNotice>
</template>

<script setup lang="ts">
/*
 * The illustration of the current step: the image of the step, else its
 * scene with its zones. Zones named by the step are outlined, active zones
 * are filled (and labelled when the reader points at them), and zones that
 * do not apply are darkened. Pointing at a darkened zone says why. A zone
 * with an entry in `zoneSteps` opens a step when clicked: its label gives
 * the title of the step.
 */
import { computed, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import {
    conditionTerms,
    countsLabel,
    localize,
    type LocalizedText,
    type Package,
    type Zone,
} from '@ludex/format';
import UiNotice from '@ludex/ui/components/UiNotice.vue';
import { assetUrl, findAsset } from '@/reader/assets';

const props = defineProps<{
    pkg: Package;
    baseUrl: string;
    scene: string | null;
    image: string | null;
    lang: string;
    related: ReadonlySet<string>;
    active: ReadonlySet<string>;
    labelled: ReadonlySet<string>;
    inactive: ReadonlySet<string>;
    zoneSteps: ReadonlyMap<string, string>;
    players: number[];
}>();
const emit = defineEmits<{
    hoverZone: [id: string | null];
    clickZone: [id: string];
    layout: [];
}>();

const { t } = useI18n();
const frame = useTemplateRef<HTMLElement>('frame');

function text(value: LocalizedText | undefined): string {
    return value == null ? '' : localize(value, props.lang, props.pkg.languages);
}

const scene = computed(() =>
    props.image != null
        ? null
        : (props.pkg.scenes?.find((candidate) => candidate.id === props.scene) ?? null),
);

const image = computed(() => {
    const asset = findAsset(props.pkg, props.image ?? scene.value?.asset);
    if (asset == null) {
        return null;
    }
    return {
        url: assetUrl(asset, props.baseUrl, props.lang),
        alt: text(asset.alt),
        width: asset.width,
        height: asset.height,
        caption: text(scene.value?.title),
    };
});

const zones = computed<Zone[]>(() => scene.value?.zones ?? []);

function zoneClass(id: string): string[] {
    if (props.inactive.has(id)) {
        return props.active.has(id)
            ? ['scene-view__zone', 'scene-view__zone--inactive', 'scene-view__zone--pointed']
            : ['scene-view__zone', 'scene-view__zone--inactive'];
    }
    if (props.active.has(id)) {
        return ['scene-view__zone', 'scene-view__zone--active'];
    }
    if (props.related.has(id)) {
        return ['scene-view__zone', 'scene-view__zone--related'];
    }
    return ['scene-view__zone'];
}

function bounds(zone: Zone): { x: number; y: number; width: number; height: number } {
    if ('rect' in zone) {
        return zone.rect;
    }
    const xs = zone.polygon.map(([x]) => x);
    const ys = zone.polygon.map(([, y]) => y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/* Why a zone is not used: the player count when its condition is only about it. */
function unusedReason(zone: Zone): string {
    const terms = zone.when == null ? null : conditionTerms(zone.when);
    return terms != null && terms.modules.length === 0 && terms.players.length > 0
        ? t('reader.zoneUnusedPlayers', { count: countsLabel(props.players) })
        : t('reader.zoneUnused');
}

const labels = computed(() =>
    zones.value
        .filter((zone) => props.labelled.has(zone.id))
        .map((zone) => {
            const box = bounds(zone);
            return {
                id: zone.id,
                text: text(zone.label),
                unused: props.inactive.has(zone.id) ? unusedReason(zone) : '',
                opens: props.zoneSteps.get(zone.id) ?? '',
                x: box.x + box.width / 2,
                y: box.y,
                /* Near the top edge, the label goes inside the zone so it stays visible. */
                inside: box.y < 0.08,
            };
        }),
);

function zoneAt(target: EventTarget | null): string | null {
    return target instanceof Element ? target.getAttribute('data-zone') : null;
}

function onHover(event: MouseEvent): void {
    emit('hoverZone', zoneAt(event.target));
}

function onClick(event: MouseEvent): void {
    const id = zoneAt(event.target);
    if (id != null) {
        emit('clickZone', id);
    }
}

/** Where a zone is on screen, for the connector lines. */
function zoneClientRect(id: string): DOMRect | null {
    const zone = zones.value.find((candidate) => candidate.id === id);
    const box = frame.value?.getBoundingClientRect();
    if (zone == null || box == null) {
        return null;
    }
    const { x, y, width, height } = bounds(zone);
    return new DOMRect(
        box.left + x * box.width,
        box.top + y * box.height,
        width * box.width,
        height * box.height,
    );
}

defineExpose({ zoneClientRect });
</script>

<style scoped>
.scene-view {
    margin: 0;
}

.scene-view__frame {
    position: relative;
}

.scene-view__image {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-raised);
}

.scene-view__zones {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}

.scene-view__zone {
    fill: transparent;
    stroke: transparent;
    stroke-width: var(--stroke-zone);
    cursor: pointer;
    transition:
        fill 0.15s,
        stroke 0.15s;
}

.scene-view__zone:hover {
    stroke: var(--color-zone-related);
}

.scene-view__zone--related {
    stroke: var(--color-zone-related);
    stroke-dasharray: 6 4;
}

.scene-view__zone--active {
    fill: var(--color-highlight-soft);
    stroke: var(--color-highlight);
    stroke-dasharray: none;
}

.scene-view__zone--inactive {
    fill: var(--color-zone-inactive);
    stroke: none;
    cursor: help;
}

.scene-view__zone--inactive:hover,
.scene-view__zone--pointed {
    stroke: var(--color-zone-related);
    stroke-dasharray: 6 4;
}

.scene-view__label {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0 var(--space-2);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    color: var(--color-label-text);
    white-space: nowrap;
    pointer-events: none;
    background: var(--color-label-bg);
    border-radius: var(--radius-sm);
    transform: translate(-50%, -110%);
}

.scene-view__label--inside {
    transform: translate(-50%, var(--space-1));
}

.scene-view__label--unused {
    background: var(--color-label-muted-bg);
}

.scene-view__label-note {
    font-weight: var(--font-weight-normal);
}

.scene-view__caption {
    margin-top: var(--space-2);
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
    text-align: center;
}
</style>
