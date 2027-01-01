/*
 * Files of the packages that are not on a server: the preview sent by the
 * studio and the imported packages. Each package has a base URL that is not
 * an HTTP one (`ludex-preview:/`, `ludex-imported:/<id>/`); assetUrl()
 * gives the object URL of its files.
 */

/* Object URL per base, then per path. A file whose size and type did not change keeps its URL, so images do not flash. */
const bases = new Map<string, Map<string, { url: string; key: string }>>();

export function isMemoryBase(baseUrl: string): boolean {
    return bases.has(baseUrl);
}

/** Object URL of a file of a package in memory, or '' when it has no such file. */
export function memoryFileUrl(baseUrl: string, path: string): string {
    return bases.get(baseUrl)?.get(path)?.url ?? '';
}

/** Set the files of a package in memory, replacing the previous ones. */
export function setMemoryFiles(baseUrl: string, next: Record<string, Blob>): void {
    let files = bases.get(baseUrl);
    if (files == null) {
        files = new Map();
        bases.set(baseUrl, files);
    }
    for (const [path, file] of files) {
        if (!(path in next)) {
            URL.revokeObjectURL(file.url);
            files.delete(path);
        }
    }
    for (const [path, blob] of Object.entries(next)) {
        const key = `${blob.size}:${blob.type}`;
        const known = files.get(path);
        if (known?.key === key) {
            continue;
        }
        if (known != null) {
            URL.revokeObjectURL(known.url);
        }
        files.set(path, { url: URL.createObjectURL(blob), key });
    }
}

export function clearMemoryFiles(baseUrl: string): void {
    for (const file of bases.get(baseUrl)?.values() ?? []) {
        URL.revokeObjectURL(file.url);
    }
    bases.delete(baseUrl);
}
