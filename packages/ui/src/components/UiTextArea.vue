<template>
    <!-- eslint-disable-next-line vuejs-accessibility/form-control-has-label -- the caller names it (aria-label, aria-labelledby or a label) -->
    <textarea
        class="ui-text-area"
        :value="modelValue"
        :rows="rows"
        @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    ></textarea>
</template>

<script setup lang="ts">
/* The only multi-line text field of the app. Other attributes pass through. */
withDefaults(defineProps<{ modelValue: string; rows?: number }>(), { rows: 3 });
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<style scoped>
.ui-text-area {
    width: 100%;
    padding: var(--space-2) var(--space-3);
    font: inherit;
    font-size: var(--font-size-sm);
    line-height: var(--line-height-base);
    color: var(--color-text);
    resize: vertical;
    background: var(--color-surface);
    border: var(--border-width) solid var(--color-border-strong);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
}

.ui-text-area:focus-visible {
    border-color: var(--color-accent);
}
</style>
