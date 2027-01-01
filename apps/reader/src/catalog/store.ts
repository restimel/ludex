import { clearMemoryFiles } from './memory';
import {
    checkBundle,
    deleteImported,
    importedBase,
    loadImported,
    saveImported,
    type BundleCheck,
} from './imported';
import { makeAvailableOffline } from './offline';
import { preview } from './preview';
import { loadCatalog, loadGame, type Catalog, type LoadedGame } from './sources';

/*
 * The catalog and the games, loaded once and shared by every view. A failed
 * load is not cached, so a retry fetches again. The catalog lists the
 * imported packages first, then the packages of the sources.
 */

/* Relative to the root of the app, not to the current page: routes are deep paths. */
export const CONFIG_URL = new URL(`${import.meta.env.BASE_URL}config.json`, window.location.origin)
    .href;

let sourcesPromise: Promise<Catalog> | null = null;
let importedPromise: Promise<Map<string, LoadedGame>> | null = null;
const games = new Map<string, Promise<LoadedGame>>();

function getSources(): Promise<Catalog> {
    sourcesPromise ??= loadCatalog(CONFIG_URL).catch((error: unknown) => {
        sourcesPromise = null;
        throw error;
    });
    return sourcesPromise;
}

/* Without IndexedDB (a private window of some browsers), there is no imported package. */
function getImported(): Promise<Map<string, LoadedGame>> {
    importedPromise ??= loadImported().then(
        (loaded) => new Map(loaded.map((game) => [game.pkg.id, game])),
        () => new Map<string, LoadedGame>(),
    );
    return importedPromise;
}

export async function getCatalog(): Promise<Catalog> {
    const [imported, sources] = await Promise.all([getImported(), getSources()]);
    return {
        entries: [
            ...[...imported.values()].map((game) => game.entry),
            ...sources.entries.filter((entry) => !imported.has(entry.id)),
        ],
        errors: sources.errors,
    };
}

export async function getGame(id: string): Promise<LoadedGame | null> {
    const previewed = preview.value?.game;
    if (previewed?.pkg.id === id) {
        return previewed;
    }
    const imported = (await getImported()).get(id);
    if (imported != null) {
        return imported;
    }
    const entry = (await getSources()).entries.find((candidate) => candidate.id === id);
    if (entry == null) {
        return null;
    }
    let game = games.get(id);
    if (game == null) {
        game = loadGame(entry);
        games.set(id, game);
        game.then(
            (loaded) => void makeAvailableOffline(loaded, CONFIG_URL),
            () => games.delete(id),
        );
    }
    return game;
}

export type ImportResult =
    | Exclude<BundleCheck, { status: 'ok' }>
    | { status: 'ok'; game: LoadedGame }
    | { status: 'failed'; message: string };

/** Import a .ludex file: check it, then keep it in the browser. */
export async function importBundle(file: Blob): Promise<ImportResult> {
    const check = checkBundle(new Uint8Array(await file.arrayBuffer()));
    if (check.status !== 'ok') {
        return check;
    }
    try {
        const imported = await getImported();
        const game = await saveImported(check);
        imported.set(game.pkg.id, game);
        return { status: 'ok', game };
    } catch (error) {
        return {
            status: 'failed',
            message: error instanceof Error ? error.message : String(error),
        };
    }
}

export async function removeImported(id: string): Promise<void> {
    await deleteImported(id);
    (await getImported()).delete(id);
    clearMemoryFiles(importedBase(id));
}
