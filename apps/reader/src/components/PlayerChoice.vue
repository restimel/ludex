<template>
    <div class="player-choice">
        <div
            class="player-choice__counts"
            role="group"
            :aria-label="t('game.players')"
        >
            <div
                v-for="close in segments"
                :key="close[0]?.[0]"
                class="player-choice__close"
            >
                <div
                    v-for="same in close"
                    :key="same[0]"
                    class="player-choice__same"
                    :class="{ 'player-choice__same--group': same.length > 1 }"
                >
                    <UiButton
                        v-for="count in same"
                        :key="count"
                        :aria-pressed="modelValue.includes(count)"
                        @click="pick(count)"
                    >
                        {{ count }}
                    </UiButton>
                </div>
            </div>
        </div>
        <p
            v-if="closeGroup.length > sameGroup.length"
            class="player-choice__hint"
        >
            {{ t('game.playersClose', { count: countsLabel(closeGroup) }) }}
        </p>
        <p
            v-else-if="sameGroup.length > 1"
            class="player-choice__hint"
        >
            {{ t('game.playersSame', { count: countsLabel(sameGroup) }) }}
        </p>
        <UiCheckbox
            v-if="closeGroup.length > sameGroup.length"
            :model-value="modelValue.length > 1"
            @update:model-value="emit('update:modelValue', $event ? closeGroup : [first])"
        >
            {{ t('game.playersAll', { count: countsLabel(closeGroup) }) }}
        </UiCheckbox>
    </div>
</template>

<script setup lang="ts">
/*
 * The choice of the number of players. The counts are grouped by how much
 * their rules differ: counts with the same rules share a frame, counts with
 * close rules sit together, and a line separates counts whose rules change.
 * For close rules, the reader can read for all the counts at once.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { countsLabel, groupOf, type PlayerGroups } from '@ludex/format';
import UiButton from '@ludex/ui/components/UiButton.vue';
import UiCheckbox from '@ludex/ui/components/UiCheckbox.vue';
import { playerSegments } from '@/reader/players';

const props = defineProps<{
    /** One player count, or a group of counts with close rules. */
    modelValue: number[];
    groups: PlayerGroups;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: number[]] }>();

const { t } = useI18n();

const segments = computed(() => playerSegments(props.groups));
const first = computed(() => props.modelValue[0] ?? 0);
const sameGroup = computed(() => groupOf(props.groups.same, first.value));
const closeGroup = computed(() => groupOf(props.groups.close, first.value));

/* Reading for a group stays on when the reader picks another count of a group. */
function pick(count: number): void {
    const close = groupOf(props.groups.close, count);
    const same = groupOf(props.groups.same, count);
    emit(
        'update:modelValue',
        props.modelValue.length > 1 && close.length > same.length ? close : [count],
    );
}
</script>

<style scoped>
.player-choice {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
}

.player-choice__counts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    align-items: center;
}

.player-choice__close {
    display: flex;
    gap: var(--space-2);
    align-items: center;
}

.player-choice__close + .player-choice__close {
    padding-left: var(--space-3);
    border-left: var(--border-width-strong) solid var(--color-border-strong);
}

.player-choice__same {
    display: flex;
    gap: var(--space-1);
}

.player-choice__same--group {
    padding: var(--space-1);
    background: var(--color-surface-muted);
    border: var(--border-width) solid var(--color-border);
    border-radius: var(--radius-lg);
}

.player-choice__hint {
    margin: 0;
    font-size: var(--font-size-sm);
    color: var(--color-text-muted);
}
</style>
