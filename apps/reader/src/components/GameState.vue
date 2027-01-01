<template>
    <UiNotice v-if="state.status === 'loading'">{{ t('game.loading') }}</UiNotice>
    <UiNotice
        v-else-if="state.status === 'not-found'"
        variant="error"
    >
        {{ t('game.notFound') }}
    </UiNotice>
    <UiNotice
        v-else-if="state.status === 'failed'"
        variant="error"
    >
        {{ t('game.failed', { message: state.message }) }}
    </UiNotice>
    <UiNotice
        v-else-if="state.status === 'invalid'"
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
    <slot
        v-else
        :game="state.game"
    />
</template>

<script setup lang="ts">
/* Show the loading and error states of a game, and the slot once it is ready. */
import { useI18n } from 'vue-i18n';
import UiNotice from '@ludex/ui/components/UiNotice.vue';
import type { GameState } from '@/catalog/useGame';

defineProps<{ state: GameState }>();

const { t } = useI18n();
</script>
