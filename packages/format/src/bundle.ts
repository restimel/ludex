import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { AssetPath } from './schema.ts';

/*
 * A bundle is a whole package in one file, to send or import it: a zip
 * archive with the `.ludex` extension. It holds `ludex.json` at its root and
 * the files of the assets, at the paths that ludex.json gives them. Nothing
 * else: the other files of the package folder (a PDF of the rules, notes)
 * stay out of it.
 */

export const BUNDLE_EXTENSION = '.ludex';
export const BUNDLE_MANIFEST = 'ludex.json';

/** Larger bundles are refused: the reader keeps the files in memory. */
export const BUNDLE_MAX_SIZE = 256 * 1024 * 1024;

export type BundleErrorCode =
    'not-a-bundle' | 'no-manifest' | 'invalid-manifest' | 'unsafe-path' | 'too-large';

export class BundleError extends Error {
    readonly code: BundleErrorCode;

    constructor(code: BundleErrorCode, message: string) {
        super(message);
        this.code = code;
    }
}

/** Every file a bundle carries for this package: ludex.json first, then the assets. */
export function bundlePaths(manifest: unknown): string[] {
    const assets =
        typeof manifest === 'object' && manifest != null && 'assets' in manifest
            ? manifest.assets
            : null;
    const paths = Array.isArray(assets)
        ? assets.flatMap((asset: { path?: unknown; localized?: unknown }) => [
              asset.path,
              ...Object.values(
                  typeof asset.localized === 'object' && asset.localized != null
                      ? asset.localized
                      : {},
              ),
          ])
        : [];
    return [
        BUNDLE_MANIFEST,
        ...new Set(
            paths.filter(
                (path): path is string => typeof path === 'string' && path !== BUNDLE_MANIFEST,
            ),
        ),
    ];
}

/* Images are already compressed: storing them as they are is faster, and the file is as small. */
const STORED = /\.(webp|png|jpe?g|gif|avif)$/i;

/* A fixed date, so the same package always gives the same bytes. */
const MTIME = new Date(Date.UTC(1980, 0, 1));

/** Write a bundle: the text of ludex.json and the other files, by path. */
export function packBundle(manifest: string, files: Record<string, Uint8Array>): Uint8Array {
    const zippable: Zippable = {
        [BUNDLE_MANIFEST]: [strToU8(manifest), { level: 9 }],
    };
    for (const [path, data] of Object.entries(files)) {
        if (path === BUNDLE_MANIFEST) {
            continue;
        }
        if (!AssetPath.safeParse(path).success) {
            throw new BundleError('unsafe-path', `Unsafe path in the bundle: ${path}`);
        }
        zippable[path] = [data, { level: STORED.test(path) ? 0 : 9 }];
    }
    return zipSync(zippable, { mtime: MTIME });
}

export interface UnpackedBundle {
    /** The parsed ludex.json, not validated yet. */
    manifest: unknown;
    /** The other files, by path. */
    files: Map<string, Uint8Array>;
}

/** Read a bundle. Throws a BundleError when the file is not one. */
export function unpackBundle(bytes: Uint8Array, maxSize = BUNDLE_MAX_SIZE): UnpackedBundle {
    /* Every zip archive starts with a local file header: "PK\3\4". */
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
        throw new BundleError('not-a-bundle', 'This file is not a Ludex bundle.');
    }
    let total = 0;
    let entries: Record<string, Uint8Array>;
    try {
        entries = unzipSync(bytes, {
            filter: (file) => {
                if (file.name.endsWith('/')) {
                    return false;
                }
                if (!AssetPath.safeParse(file.name).success) {
                    throw new BundleError('unsafe-path', `Unsafe path in the bundle: ${file.name}`);
                }
                total += file.originalSize;
                if (total > maxSize) {
                    throw new BundleError('too-large', 'This bundle is too large.');
                }
                return true;
            },
        });
    } catch (error) {
        if (error instanceof BundleError) {
            throw error;
        }
        throw new BundleError('not-a-bundle', 'This file is not a Ludex bundle.');
    }
    const manifestBytes = entries[BUNDLE_MANIFEST];
    if (manifestBytes == null) {
        throw new BundleError('no-manifest', `The bundle has no ${BUNDLE_MANIFEST}.`);
    }
    let manifest: unknown;
    try {
        manifest = JSON.parse(strFromU8(manifestBytes));
    } catch {
        throw new BundleError(
            'invalid-manifest',
            `The ${BUNDLE_MANIFEST} of the bundle is not JSON.`,
        );
    }
    const files = new Map(Object.entries(entries).filter(([path]) => path !== BUNDLE_MANIFEST));
    return { manifest, files };
}
