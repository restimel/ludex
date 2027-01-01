<template>
    <section class="preview">
        <UiNotice v-if="!opened">{{ t('preview.direct') }}</UiNotice>
        <UiNotice v-else-if="state == null">{{ t('preview.waiting') }}</UiNotice>
        <UiNotice
            v-else-if="state.game == null"
            variant="error"
        >
            <p>{{ t('game.invalid') }}</p>
            <ul>
                <li
                    v-for="(issue, index) in state.issues"
                    :key="index"
                >
                    <code>{{ issue.path }}</code> {{ issue.message }}
                </li>
            </ul>
        </UiNotice>
    </section>
</template>

<script setup lang="ts">
/*
 * Landing page of a preview opened by the studio. Once the package arrives,
 * the reader moves to its first step (see catalog/preview.ts); this page only
 * shows the waiting state and the errors.
 */
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import UiNotice from '@ludex/ui/components/UiNotice.vue';
import { preview, startPreview } from '@/catalog/preview';

const { t } = useI18n();
const router = useRouter();
const opened = window.opener != null;
const state = computed(() => preview.value);

onMounted(() => startPreview(router));
</script>

<style scoped>
.preview {
    max-width: var(--size-content);
    margin: 0 auto;
}
</style>
