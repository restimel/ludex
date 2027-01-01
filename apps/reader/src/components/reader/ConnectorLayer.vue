<template>
    <svg
        v-if="paths.length > 0"
        class="connector-layer"
        aria-hidden="true"
    >
        <g
            v-for="(path, index) in paths"
            :key="index"
        >
            <path
                class="connector-layer__line"
                :d="path.d"
            />
            <circle
                class="connector-layer__end"
                :cx="path.start.x"
                :cy="path.start.y"
                r="4"
            />
            <circle
                class="connector-layer__end"
                :cx="path.end.x"
                :cy="path.end.y"
                r="4"
            />
        </g>
    </svg>
</template>

<script setup lang="ts">
/*
 * Lines from references in the text to their zones on the scene. The layer
 * covers the viewport and is redrawn when the page scrolls or resizes.
 */
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue';

export interface Connector {
    from: HTMLElement;
    to: () => DOMRect | null;
}

const props = defineProps<{ connectors: Connector[] }>();

interface Point {
    x: number;
    y: number;
}

const paths = shallowRef<{ d: string; start: Point; end: Point }[]>([]);
let frame = 0;

function draw(): void {
    frame = 0;
    paths.value = props.connectors.flatMap(({ from, to }) => {
        const target = to();
        if (target == null || !from.isConnected) {
            return [];
        }
        const source = from.getBoundingClientRect();
        /* Leave from the side of the text that faces the zone. */
        const rightward = target.left >= source.right;
        const start = {
            x: rightward ? source.right : source.left,
            y: source.top + source.height / 2,
        };
        const end = {
            x: rightward ? target.left : target.right,
            y: Math.min(Math.max(start.y, target.top), target.bottom),
        };
        const bend = Math.max(40, Math.abs(end.x - start.x) / 2) * (rightward ? 1 : -1);
        return [
            {
                d: `M ${start.x} ${start.y} C ${start.x + bend} ${start.y}, ${end.x - bend} ${end.y}, ${end.x} ${end.y}`,
                start,
                end,
            },
        ];
    });
}

/** Redraw on the next frame, once per frame at most. */
function schedule(): void {
    if (frame === 0) {
        frame = requestAnimationFrame(draw);
    }
}

watch(() => props.connectors, schedule, { immediate: true });

let observer: ResizeObserver | null = null;

onMounted(() => {
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    observer = new ResizeObserver(schedule);
    observer.observe(document.body);
});

onBeforeUnmount(() => {
    window.removeEventListener('scroll', schedule, { capture: true });
    window.removeEventListener('resize', schedule);
    observer?.disconnect();
    cancelAnimationFrame(frame);
});

defineExpose({ redraw: schedule });
</script>

<style scoped>
.connector-layer {
    position: fixed;
    inset: 0;
    z-index: var(--z-connector);
    width: 100vw;
    height: 100vh;
    overflow: visible;
    pointer-events: none;
}

.connector-layer__line {
    fill: none;
    stroke: var(--color-highlight);
    stroke-width: var(--stroke-connector);
    stroke-linecap: round;
}

.connector-layer__end {
    fill: var(--color-highlight);
}
</style>
