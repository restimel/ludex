<template>
    <div
        class="ui-choice-group"
        role="group"
        :aria-label="label"
    >
        <UiButton
            v-for="option in options"
            :key="option.value"
            :aria-pressed="option.value === modelValue"
            @click="emit('update:modelValue', option.value)"
        >
            {{ option.label }}
        </UiButton>
    </div>
</template>

<script setup lang="ts" generic="T extends string | number">
/* Pick one value among a few: a language, a number of players. */
import UiButton from './UiButton.vue';

defineProps<{
    modelValue: T;
    options: readonly { value: T; label: string }[];
    label: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: T] }>();
</script>

<style scoped>
.ui-choice-group {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
}
</style>
