import { computed, shallowRef, watch, type Ref } from 'vue';
import type { Package } from '@ludex/format';
import type { ReadingConfig } from './config';
import { toConfiguration } from './config';
import type { Detail } from './detail';
import { focusRefs, inactiveZones, stepRefs } from './highlight';
import type { RefEvent } from './refEvent';
import type { VisibleStep } from './rules';

/*
 * What the current step shows next to its text, and how the reader
 * interacts with it:
 * - zones named by the step are "related" (outlined);
 * - zones of the focus list, pinned zones and the zone under the pointer
 *   are "active" (filled, labelled, linked to the text);
 * - zones whose condition is false are "inactive" (darkened). The reader
 *   can still point at them: the scene then says they are not used;
 * - one component or term at a time has its card open. It lives in the URL
 *   (see ReaderView), so this file only reads it.
 * Pins are reset when the step changes.
 */

export function useHighlights(
    pkg: Ref<Package | null>,
    config: Ref<ReadingConfig | null>,
    current: Ref<VisibleStep | null>,
    detail: Ref<Detail | null>,
) {
    /** Reference of the text under the pointer or keyboard focus. */
    const hoveredRef = shallowRef<RefEvent | null>(null);
    /** Zone of the scene under the pointer. */
    const hoveredZone = shallowRef<string | null>(null);
    const pinned = shallowRef<ReadonlySet<string>>(new Set());

    function reset(): void {
        hoveredRef.value = null;
        hoveredZone.value = null;
        pinned.value = new Set();
    }

    watch(() => current.value?.step.id, reset);

    /* The scene shown with the step: none when the step shows an image instead. */
    const scene = computed(() => {
        const step = current.value;
        if (step == null || step.step.image != null) {
            return null;
        }
        return pkg.value?.scenes?.find((candidate) => candidate.id === step.scene) ?? null;
    });

    const sceneZones = computed(() => new Set(scene.value?.zones.map((zone) => zone.id) ?? []));

    const inactive = computed<ReadonlySet<string>>(() =>
        scene.value == null || config.value == null
            ? new Set()
            : inactiveZones(scene.value, toConfiguration(config.value)),
    );

    /** Zones the reader can point at: on the scene, used or not. */
    function onScene(id: string): boolean {
        return sceneZones.value.has(id);
    }

    /** Zones in use for this configuration. */
    function used(id: string): boolean {
        return onScene(id) && !inactive.value.has(id);
    }

    const related = computed<ReadonlySet<string>>(() => {
        const step = current.value;
        if (step == null || config.value == null) {
            return new Set();
        }
        return new Set(
            [...stepRefs(step, 'zone', config.value.lang), ...focusRefs(step, 'zone')].filter(used),
        );
    });

    const active = computed<ReadonlySet<string>>(() => {
        const ids = new Set([
            ...(current.value ? focusRefs(current.value, 'zone').filter(used) : []),
            ...pinned.value,
        ]);
        if (hoveredRef.value?.kind === 'zone') {
            hoveredRef.value.ids.forEach((id) => ids.add(id));
        }
        if (hoveredZone.value != null) {
            ids.add(hoveredZone.value);
        }
        return new Set([...ids].filter(onScene));
    });

    /* Zones the reader points at get a label; focus zones alone stay unlabelled. */
    const labelled = computed<ReadonlySet<string>>(() => {
        const ids = new Set(pinned.value);
        if (hoveredRef.value?.kind === 'zone') {
            hoveredRef.value.ids.forEach((id) => ids.add(id));
        }
        if (hoveredZone.value != null) {
            ids.add(hoveredZone.value);
        }
        return new Set([...ids].filter(onScene));
    });

    /** References of the text to mark as active, as `kind:id`. */
    const activeRefs = computed<ReadonlySet<string>>(() => {
        const refs = new Set([...active.value].map((id) => `zone:${id}`));
        if (detail.value != null) {
            refs.add(`${detail.value.kind}:${detail.value.id}`);
        }
        return refs;
    });

    /** Components to show as thumbnails: the focus list, then the components the text names. */
    const components = computed(() => {
        const step = current.value;
        if (step == null || config.value == null) {
            return [];
        }
        return [
            ...new Set([...focusRefs(step, 'comp'), ...stepRefs(step, 'comp', config.value.lang)]),
        ];
    });

    /**
     * Zones to link to the text: the zones of the hovered reference, the
     * pinned zones and the zone under the pointer. `findRef` finds the first
     * reference of a zone in the text.
     */
    function links(findRef: (id: string) => HTMLElement | null): Map<string, HTMLElement> {
        const result = new Map<string, HTMLElement>();
        const hovered = hoveredRef.value;
        if (hovered?.kind === 'zone') {
            for (const id of hovered.ids.filter(onScene)) {
                result.set(id, hovered.element);
            }
        }
        for (const id of [...pinned.value, hoveredZone.value]) {
            if (id != null && onScene(id) && !result.has(id)) {
                const element = findRef(id);
                if (element != null) {
                    result.set(id, element);
                }
            }
        }
        return result;
    }

    /** Pin the zones of a link, or unpin them if they are all pinned. */
    function togglePin(...ids: string[]): void {
        const zones = ids.filter(onScene);
        if (zones.length === 0) {
            return;
        }
        const next = new Set(pinned.value);
        if (zones.every((id) => next.has(id))) {
            zones.forEach((id) => next.delete(id));
        } else {
            zones.forEach((id) => next.add(id));
        }
        pinned.value = next;
    }

    return {
        hoveredRef,
        hoveredZone,
        related,
        active,
        labelled,
        inactive,
        activeRefs,
        components,
        links,
        togglePin,
        reset,
    };
}
