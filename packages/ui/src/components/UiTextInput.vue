<template>
    <input
        class="ui-text-input"
        :value="modelValue"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
</template>

<script setup lang="ts">
/* The only text field of the app. Other attributes (type, role, aria-*) pass through. */
defineProps<{ modelValue: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<style scoped>
.ui-text-input {
    width: 100%;
    min-height: var(--size-control);
    padding: 0 var(--space-3);
    font: inherit;
    font-size: var(--font-size-sm);
    color: var(--color-text);
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border-strong);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
}

.ui-text-input::placeholder {
    color: var(--color-text-muted);
}

.ui-text-input:focus-visible {
    border-color: var(--color-accent);
}
</style>
