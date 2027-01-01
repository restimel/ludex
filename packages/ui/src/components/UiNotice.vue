<template>
    <div
        class="ui-notice"
        :class="`ui-notice--${variant}`"
        :role="variant === 'error' ? 'alert' : 'status'"
    >
        <slot />
    </div>
</template>

<script setup lang="ts">
/* A message about the state of the page: loading, empty, error. */
withDefaults(defineProps<{ variant?: 'info' | 'error' }>(), { variant: 'info' });
</script>

<style scoped>
.ui-notice {
    padding: var(--space-3) var(--space-4);
    color: var(--color-text-muted);
    background: var(--color-surface-muted);
    border-radius: var(--radius-md);
}

.ui-notice--error {
    color: var(--color-text);
    background: var(--color-exception-soft);
    border-left: var(--border-width-strong) solid var(--color-danger);
}
</style>
