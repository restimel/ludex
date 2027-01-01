import { ref, shallowRef } from 'vue';
import type { Router } from 'vue-router';
import { hasErrors, validatePackage, type Issue } from '@ludex/format';
import { configToQuery, normalizeConfig, storeConfig, storedConfig } from '@/reader/config';
import { firstStepOf, visibleRules } from '@/reader/rules';
import { setMemoryFiles } from './memory';
import type { LoadedGame } from './sources';

/*
 * Preview of a package being edited in the studio. The studio opens the
 * reader on /preview and sends the package with postMessage:
 *
 *   studio → reader  { type: 'ludex-preview', pkg, files: { [path]: Blob } }
 *   studio → reader  { type: 'ludex-preview-goto', section?, step? }
 *   reader → studio  { type: 'ludex-preview-ready' }
 *
 * Only messages from the window that opened the reader are read. The
 * studio side is not in this repository.
 */

/** Base URL of the preview game: its files are the received blobs (see memory.ts). */
export const PREVIEW_BASE = 'ludex-preview:/';

export const preview = shallowRef<{ game: LoadedGame | null; issues: Issue[] } | null>(null);

/** Bumped on each update, so the views showing the preview reload it. */
export const previewVersion = ref(0);

function applyPackage(raw: unknown, received: Record<string, Blob>): void {
    setMemoryFiles(PREVIEW_BASE, received);
    const result = validatePackage(raw, { fileExists: (path) => path in received });
    const pkg = result.package;
    if (pkg == null || hasErrors(result.issues)) {
        preview.value = { game: null, issues: result.issues };
    } else {
        const game: LoadedGame = {
            pkg,
            warnings: result.issues,
            entry: {
                id: pkg.id,
                path: '',
                title: pkg.game.title,
                languages: pkg.languages,
                players: pkg.game.players,
                baseUrl: PREVIEW_BASE,
                coverUrl: null,
                source: 'studio',
                indexUrl: '',
            },
        };
        preview.value = { game, issues: result.issues };
        /* A first preview reads with the default settings, until the reader changes them. */
        if (storedConfig(pkg.id) == null) {
            storeConfig(pkg.id, normalizeConfig(pkg, {}));
        }
    }
    previewVersion.value += 1;
}

async function goTo(router: Router, section?: string, step?: string): Promise<void> {
    const game = preview.value?.game;
    if (game == null) {
        return;
    }
    const config = normalizeConfig(game.pkg, storedConfig(game.pkg.id) ?? {});
    const rules = visibleRules(game.pkg, {
        players: config.players,
        modules: new Set(config.modules),
    });
    const target =
        (step == null ? null : rules.stepById.get(step)) ??
        (() => {
            const found = section == null ? undefined : rules.sectionById.get(section);
            return found == null ? null : firstStepOf(found);
        })();
    if (target == null) {
        return;
    }
    await router.push({
        name: 'read',
        params: {
            gameId: game.pkg.id,
            sectionId: target.section.section.id,
            stepId: target.step.id,
        },
        query: configToQuery(config),
    });
}

let started = false;

/** Listen to the studio, once, and tell it the reader is ready. */
export function startPreview(router: Router): void {
    const opener = window.opener as Window | null;
    if (started || opener == null) {
        return;
    }
    started = true;
    window.addEventListener('message', (event: MessageEvent<unknown>) => {
        if (event.source !== opener || typeof event.data !== 'object' || event.data == null) {
            return;
        }
        const message = event.data as {
            type?: string;
            pkg?: unknown;
            files?: Record<string, Blob>;
            section?: string;
            step?: string;
        };
        if (message.type === 'ludex-preview') {
            const first = preview.value == null;
            applyPackage(message.pkg, message.files ?? {});
            if (first) {
                void goTo(router, message.section, message.step);
            }
        } else if (message.type === 'ludex-preview-goto') {
            void goTo(router, message.section, message.step);
        }
    });
    opener.postMessage({ type: 'ludex-preview-ready' }, '*');
}
