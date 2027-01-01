<template>
    <span class="ui-search-field">
        <UiTextInput
            ref="input"
            v-bind="$attrs"
            :model-value="modelValue"
            class="ui-search-field__input"
            type="text"
            @update:model-value="emit('update:modelValue', $event)"
        />
        <UiButton
            v-if="modelValue"
            class="ui-search-field__clear"
            variant="ghost"
            :aria-label="clearLabel"
            @click="clear"
        />
    </span>
</template>

<script setup lang="ts">
/*
 * The only search field of the app: a text field with our own clear button.
 * Attributes (id, role, aria-*, listeners) go to the text field.
 */
import { useTemplateRef } from 'vue';
import UiButton from './UiButton.vue';
import UiTextInput from './UiTextInput.vue';

defineProps<{ modelValue: string; clearLabel: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
defineOptions({ inheritAttrs: false });

const input = useTemplateRef<InstanceType<typeof UiTextInput>>('input');

function focus(): void {
    (input.value?.$el as HTMLInputElement | undefined)?.focus();
}

function clear(): void {
    emit('update:modelValue', '');
    focus();
}

defineExpose({ focus });
</script>

<style scoped>
.ui-search-field {
    position: relative;
    display: block;
}

.ui-search-field__input {
    padding-right: var(--space-8);
}

.ui-search-field__clear {
    position: absolute;
    top: 50%;
    right: var(--space-1);
    min-height: auto;
    padding: 0 var(--space-2);
    transform: translateY(-50%);
}

.ui-search-field__clear::before {
    font-size: var(--font-size-lg);
    content: '×';
}
</style>
