<template>
    <label
        class="ui-checkbox"
        :class="{ 'ui-checkbox--disabled': disabled }"
    >
        <input
            class="ui-checkbox__input"
            type="checkbox"
            :checked="modelValue"
            :disabled="disabled"
            @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
        />
        <span class="ui-checkbox__label"><slot /></span>
    </label>
</template>

<script setup lang="ts">
defineProps<{ modelValue: boolean; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();
</script>

<style scoped>
.ui-checkbox {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    cursor: pointer;
}

.ui-checkbox__input {
    margin: var(--space-1) 0 0;
    accent-color: var(--color-accent);
}

.ui-checkbox__label {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
}

.ui-checkbox--disabled {
    cursor: not-allowed;
    opacity: 0.5;
}
</style>
