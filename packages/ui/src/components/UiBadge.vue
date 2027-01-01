<template>
    <span
        class="ui-badge"
        :class="`ui-badge--${variant}`"
    >
        <slot />
    </span>
</template>

<script setup lang="ts">
/* A short label next to a title: a module name, a language, a flow. */
withDefaults(defineProps<{ variant?: 'neutral' | 'accent' }>(), { variant: 'neutral' });
</script>

<style scoped>
.ui-badge {
    display: inline-block;
    padding: 0 var(--space-2);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-medium);
    line-height: var(--line-height-base);
    border-radius: var(--radius-pill);
    white-space: nowrap;
}

.ui-badge--neutral {
    color: var(--color-text-muted);
    background: var(--color-surface-muted);
}

.ui-badge--accent {
    color: var(--color-accent);
    background: var(--color-accent-soft);
}
</style>
