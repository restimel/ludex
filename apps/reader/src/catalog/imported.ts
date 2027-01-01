import {
    BundleError,
    hasErrors,
    unpackBundle,
    validatePackage,
    type BundleErrorCode,
    type Issue,
    type Package,
} from '@ludex/format';
import { memoryFileUrl, setMemoryFiles } from './memory';
import type { CatalogEntry, LoadedGame } from './sources';

/*
 * Packages imported from a .ludex file (see packages/format/src/bundle.ts).
 * They are not published anywhere: the reader keeps them in the IndexedDB
 * of the browser, so they stay after a reload and work offline. An imported
 * package hides a package of the sources that has the same id.
 */

export const IMPORTED_SOURCE = 'imported';

export function importedBase(id: string): string {
    return `ludex-imported:/${id}/`;
}

const CONTENT_TYPES: Record<string, string> = {
    webp: 'image/webp',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    avif: 'image/avif',
    /* Without its type, an SVG object URL does not show in an <img>. */
    svg: 'image/svg+xml',
};

function contentType(path: string): string {
    return CONTENT_TYPES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()] ?? '';
}

export type BundleCheck =
    | {
          status: 'ok';
          pkg: Package;
          manifest: unknown;
          files: Record<string, Blob>;
          warnings: Issue[];
      }
    | { status: 'unreadable'; code: BundleErrorCode }
    | { status: 'invalid'; issues: Issue[] };

/** Validate a package and its files, like the reader does for a package of a source. */
function checkPackage(manifest: unknown, files: Record<string, Blob>): BundleCheck {
    const result = validatePackage(manifest, { fileExists: (path) => path in files });
    if (result.package == null || hasErrors(result.issues)) {
        return { status: 'invalid', issues: result.issues };
    }
    return { status: 'ok', pkg: result.package, manifest, files, warnings: result.issues };
}

/** Read the content of a .ludex file and validate its package. */
export function checkBundle(bytes: Uint8Array): BundleCheck {
    let bundle;
    try {
        bundle = unpackBundle(bytes);
    } catch (error) {
        if (error instanceof BundleError) {
            return { status: 'unreadable', code: error.code };
        }
        throw error;
    }
    const files = Object.fromEntries(
        [...bundle.files].map(([path, data]) => [
            path,
            new Blob([data as Uint8Array<ArrayBuffer>], { type: contentType(path) }),
        ]),
    );
    return checkPackage(bundle.manifest, files);
}

/** The game of a valid imported package, with its files in memory. */
function gameOf(pkg: Package, files: Record<string, Blob>, warnings: Issue[]): LoadedGame {
    const baseUrl = importedBase(pkg.id);
    setMemoryFiles(baseUrl, files);
    const cover = pkg.assets.find((asset) => asset.id === pkg.game.cover);
    const { game } = pkg;
    const entry: CatalogEntry = {
        id: pkg.id,
        path: '',
        title: game.title,
        languages: pkg.languages,
        players: game.players,
        ...(game.duration != null && { duration: game.duration }),
        ...(game.publisher != null && { publisher: game.publisher }),
        ...(game.designers != null && { designers: game.designers }),
        ...(game.year != null && { year: game.year }),
        ...(pkg.version != null && { version: pkg.version }),
        baseUrl,
        coverUrl: cover == null ? null : memoryFileUrl(baseUrl, cover.path) || null,
        source: IMPORTED_SOURCE,
        indexUrl: '',
    };
    return { entry, pkg, warnings };
}

/* Storage: one record per package, keyed by its id. */

interface StoredPackage {
    id: string;
    manifest: unknown;
    files: Record<string, Blob>;
    importedAt: number;
}

const DATABASE = 'ludex';
const STORE = 'imported';

function done<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
    });
}

let database: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
    database ??= new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore(STORE, { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
            database = null;
            reject(request.error ?? new Error('IndexedDB is not available'));
        };
    });
    return database;
}

async function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    return (await openDatabase()).transaction(STORE, mode).objectStore(STORE);
}

/**
 * The imported packages, validated again: the format may have changed since
 * the import. A package that is no longer valid is left out.
 */
export async function loadImported(): Promise<LoadedGame[]> {
    const records = await done((await store('readonly')).getAll() as IDBRequest<StoredPackage[]>);
    const games: LoadedGame[] = [];
    for (const record of records.sort((first, second) => first.importedAt - second.importedAt)) {
        const check = checkPackage(record.manifest, record.files);
        if (check.status === 'ok') {
            games.push(gameOf(check.pkg, check.files, check.warnings));
        }
    }
    return games;
}

/** Keep a checked package in the browser, in place of a package with the same id. */
export async function saveImported(
    check: Extract<BundleCheck, { status: 'ok' }>,
): Promise<LoadedGame> {
    const record: StoredPackage = {
        id: check.pkg.id,
        manifest: check.manifest,
        files: check.files,
        importedAt: Date.now(),
    };
    await done((await store('readwrite')).put(record));
    return gameOf(check.pkg, check.files, check.warnings);
}

export async function deleteImported(id: string): Promise<void> {
    await done((await store('readwrite')).delete(id));
}
