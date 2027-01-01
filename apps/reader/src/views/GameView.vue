<template>
    <section class="game">
        <GameState :state="state">
            <template #default="{ game }">
                <GameSettings
                    :key="game.pkg.id"
                    :game="game"
                />
            </template>
        </GameState>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import GameSettings from '@/components/GameSettings.vue';
import GameState from '@/components/GameState.vue';
import { useGame } from '@/catalog/useGame';

const route = useRoute();
const state = useGame(computed(() => String(route.params.gameId)));
</script>

<style scoped>
.game {
    max-width: var(--size-content);
    margin: 0 auto;
}
</style>
