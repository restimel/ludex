<template>
    <span class="ui-select">
        <select
            class="ui-select__control"
            :value="modelValue"
            :aria-label="label"
            @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
        >
            <option
                v-for="option in options"
                :key="option.value"
                :value="option.value"
                :lang="option.lang"
            >
                {{ option.label }}
            </option>
        </select>
    </span>
</template>

<script setup lang="ts">
/* Pick one value in a list that can grow: languages. */
defineProps<{
    modelValue: string;
    options: readonly { value: string; label: string; lang?: string }[];
    label: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<style scoped>
.ui-select {
    position: relative;
    display: inline-block;
    max-width: 100%;
}

/* A chevron drawn with two borders. */
.ui-select::after {
    position: absolute;
    top: 50%;
    right: var(--space-3);
    width: var(--space-2);
    height: var(--space-2);
    pointer-events: none;
    content: '';
    border-right: var(--border-width) solid var(--color-text-muted);
    border-bottom: var(--border-width) solid var(--color-text-muted);
    transform: translateY(-75%) rotate(45deg);
}

.ui-select__control {
    width: 100%;
    min-height: var(--size-control);
    padding: 0 var(--space-8) 0 var(--space-3);
    font: inherit;
    font-size: var(--font-size-sm);
    color: var(--color-text);
    appearance: none;
    cursor: pointer;
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border-strong);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
}

.ui-select__control:hover {
    background: var(--color-surface-hover);
}
</style>
