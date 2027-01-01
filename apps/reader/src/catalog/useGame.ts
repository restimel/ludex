import { ref, shallowRef, watch, type Ref } from 'vue';
import type { Issue } from '@ludex/format';
import { InvalidPackageError, type LoadedGame } from './sources';
import { previewVersion } from './preview';
import { getGame } from './store';

export type GameState =
    | { status: 'loading' }
    | { status: 'ready'; game: LoadedGame }
    | { status: 'not-found' }
    | { status: 'invalid'; issues: Issue[] }
    | { status: 'failed'; message: string };

/** Load the game whose id is in `gameId`, again each time it changes. */
export function useGame(gameId: Ref<string>): Ref<GameState> {
    const state = shallowRef<GameState>({ status: 'loading' });
    const request = ref(0);
    /* A preview update reloads the game without going through "loading", so the page does not flash. */
    watch(
        [gameId, previewVersion],
        async ([id], previous) => {
            const current = ++request.value;
            if (previous == null || previous[0] !== id) {
                state.value = { status: 'loading' };
            }
            let next: GameState;
            try {
                const game = await getGame(id);
                next = game == null ? { status: 'not-found' } : { status: 'ready', game };
            } catch (error) {
                next =
                    error instanceof InvalidPackageError
                        ? { status: 'invalid', issues: error.issues }
                        : {
                              status: 'failed',
                              message: error instanceof Error ? error.message : String(error),
                          };
            }
            /* Ignore an answer that arrives after the user went to another game. */
            if (current === request.value) {
                state.value = next;
            }
        },
        { immediate: true },
    );
    return state;
}
