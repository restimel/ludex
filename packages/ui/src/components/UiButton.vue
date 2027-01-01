<template>
    <button
        class="ui-button"
        :class="`ui-button--${variant}`"
        type="button"
    >
        <slot />
    </button>
</template>

<script setup lang="ts">
/*
 * The only button of the app. A new look is a new variant here, never a
 * one-off style in a caller. `aria-pressed="true"` marks a selected choice.
 */
withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'ghost' }>(), {
    variant: 'secondary',
});
</script>

<style scoped>
.ui-button {
    display: inline-flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    min-height: var(--size-control);
    padding: 0 var(--space-4);
    font: inherit;
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    line-height: var(--line-height-tight);
    border: var(--border-width) solid transparent;
    border-radius: var(--radius-md);
    cursor: pointer;
    transition:
        background var(--transition-fast),
        border-color var(--transition-fast),
        color var(--transition-fast);
}

.ui-button--primary {
    color: var(--color-accent-text);
    background: var(--color-accent);
    box-shadow: var(--shadow-sm);
}

.ui-button--primary:hover:not(:disabled) {
    background: var(--color-accent-hover);
}

.ui-button--secondary {
    color: var(--color-text);
    background: var(--color-surface);
    border-color: var(--color-border-strong);
    box-shadow: var(--shadow-sm);
}

.ui-button--ghost {
    color: var(--color-text-muted);
    background: transparent;
}

.ui-button--secondary:hover:not(:disabled),
.ui-button--ghost:hover:not(:disabled) {
    background: var(--color-surface-hover);
}

.ui-button[aria-pressed='true'] {
    color: var(--color-accent);
    background: var(--color-accent-soft);
    border-color: var(--color-accent);
}

.ui-button:disabled {
    cursor: not-allowed;
    opacity: 0.45;
}
</style>
