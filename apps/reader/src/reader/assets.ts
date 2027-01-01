import type { Asset, Package } from '@ludex/format';
import { isMemoryBase, memoryFileUrl } from '@/catalog/memory';

/** URL of an asset of a package, in the language of the rules when it has a version for it. */
export function assetUrl(asset: Asset, baseUrl: string, lang: string): string {
    const path = asset.localized?.[lang] ?? asset.path;
    /* A package previewed from the studio, or imported, has its files in memory. */
    if (isMemoryBase(baseUrl)) {
        return memoryFileUrl(baseUrl, path);
    }
    return new URL(path, baseUrl).href;
}

export function findAsset(pkg: Package, id: string | null | undefined): Asset | null {
    return id == null ? null : (pkg.assets.find((asset) => asset.id === id) ?? null);
}
