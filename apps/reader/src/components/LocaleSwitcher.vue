<template>
    <UiSelect
        :model-value="locale"
        :options="options"
        :label="t('locale.label')"
        @update:model-value="change"
    />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import UiSelect from '@ludex/ui/components/UiSelect.vue';
import { APP_LOCALES, setLocale } from '@/i18n';
import { isAppLocale } from '@/i18n/locales';

const { t, locale } = useI18n();

/* Each language is named in itself, so a reader can find their own. */
const options = computed(() =>
    APP_LOCALES.map((code) => ({ value: code, label: t(`locale.${code}`), lang: code })),
);

function change(value: string): void {
    if (isAppLocale(value)) {
        setLocale(value);
    }
}
</script>
