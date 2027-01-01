import { reactive } from 'vue';
import type { LoadedGame } from './sources';

/*
 * Make a game readable offline: put every file of the package in the caches
 * of the service worker, in the background, so the steps not read yet work
 * offline too. The page writes the caches itself (cache.add resolves once
 * the file is stored), so "ready" means ready. The cache names must match
 * the runtime caching of vite.config.ts.
 */

const DATA_CACHE = 'ludex-data';
const IMAGE_CACHE = 'ludex-images';

export type OfflineStatus =
    | { state: 'unsupported' }
    | { state: 'loading'; done: number; total: number }
    | { state: 'ready' }
    | { state: 'failed'; missing: number };

/** Status per game id. */
export const offlineStatus = reactive(new Map<string, OfflineStatus>());

const CONCURRENCY = 4;

/**
 * Every file the game needs: its images, and the JSON files that led to it.
 * The JSON files are fetched again because, on the first visit, they were
 * loaded before the service worker could cache them.
 */
export function offlineUrls(game: LoadedGame, configUrl: string): string[] {
    const paths = game.pkg.assets.flatMap((asset) => [
        asset.path,
        ...Object.values(asset.localized ?? {}),
    ]);
    return [
        ...new Set([
            configUrl,
            game.entry.indexUrl,
            new URL('ludex.json', game.entry.baseUrl).href,
            ...paths.map((path) => new URL(path, game.entry.baseUrl).href),
        ]),
    ];
}

/*
 * Wait until a service worker controls the page. On the very first visit it
 * installs, then takes control (clientsClaim). In development there is none.
 */
async function controlled(timeout = 10_000): Promise<boolean> {
    if (!('serviceWorker' in navigator)) {
        return false;
    }
    const container = navigator.serviceWorker;
    if (container.controller != null) {
        return true;
    }
    const registration = await container.getRegistration();
    if (registration == null) {
        return false;
    }
    return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(container.controller != null), timeout);
        container.addEventListener(
            'controllerchange',
            () => {
                clearTimeout(timer);
                resolve(true);
            },
            { once: true },
        );
    });
}

export async function makeAvailableOffline(game: LoadedGame, configUrl: string): Promise<void> {
    const id = game.pkg.id;
    const current = offlineStatus.get(id)?.state;
    if (current === 'loading' || current === 'ready') {
        return;
    }
    offlineStatus.set(id, { state: 'loading', done: 0, total: 0 });
    if (!(await controlled())) {
        offlineStatus.set(id, { state: 'unsupported' });
        return;
    }
    const urls = offlineUrls(game, configUrl);
    let done = 0;
    let missing = 0;
    offlineStatus.set(id, { state: 'loading', done, total: urls.length });
    const queue = [...urls];
    const worker = async (): Promise<void> => {
        for (let url = queue.shift(); url != null; url = queue.shift()) {
            try {
                const cache = await caches.open(url.endsWith('.json') ? DATA_CACHE : IMAGE_CACHE);
                await cache.add(url);
            } catch {
                missing += 1;
            }
            done += 1;
            offlineStatus.set(id, { state: 'loading', done, total: urls.length });
        }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    offlineStatus.set(id, missing === 0 ? { state: 'ready' } : { state: 'failed', missing });
}
