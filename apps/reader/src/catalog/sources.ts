import { z } from 'zod';
import {
    SourceIndex,
    hasErrors,
    validatePackage,
    type IndexEntry,
    type Issue,
    type Package,
} from '@ludex/format';

/*
 * Where the packages come from. config.json, next to the app, lists the
 * sources. Each source publishes an index.json that lists its packages.
 * Relative URLs are resolved against the file that contains them.
 */

const AppConfig = z.object({ sources: z.array(z.string().min(1)) });

export interface CatalogEntry extends IndexEntry {
    /** URL of the package folder, ending with a slash. */
    baseUrl: string;
    coverUrl: string | null;
    source: string;
    /** URL of the index.json that lists the game. */
    indexUrl: string;
}

export interface SourceError {
    source: string;
    message: string;
}

export interface Catalog {
    entries: CatalogEntry[];
    errors: SourceError[];
}

export type Fetcher = (url: string) => Promise<unknown>;

export const fetchJson: Fetcher = async (url) => {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as unknown;
};

function describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

function zodMessage(error: z.ZodError): string {
    const issue = error.issues[0];
    return issue == null ? error.message : `${issue.path.join('.')}: ${issue.message}`;
}

export async function loadCatalog(configUrl: string, load: Fetcher = fetchJson): Promise<Catalog> {
    const config = AppConfig.parse(await load(configUrl));
    const results = await Promise.all(
        config.sources.map(async (source) => {
            const indexUrl = new URL('index.json', new URL(source, configUrl)).href;
            try {
                const parsed = SourceIndex.safeParse(await load(indexUrl));
                if (!parsed.success) {
                    return { source, error: zodMessage(parsed.error) };
                }
                return { source, indexUrl, packages: parsed.data.packages };
            } catch (error) {
                return { source, error: describe(error) };
            }
        }),
    );
    const entries: CatalogEntry[] = [];
    const errors: SourceError[] = [];
    const seen = new Set<string>();
    for (const result of results) {
        if ('error' in result) {
            errors.push({ source: result.source, message: result.error ?? '' });
            continue;
        }
        for (const entry of result.packages) {
            /* The first source wins when two of them have the same game. */
            if (seen.has(entry.id)) {
                errors.push({ source: result.source, message: `Duplicate game "${entry.id}".` });
                continue;
            }
            seen.add(entry.id);
            entries.push({
                ...entry,
                source: result.source,
                indexUrl: result.indexUrl,
                baseUrl: new URL(`${entry.path.replace(/\/?$/, '/')}`, result.indexUrl).href,
                coverUrl: entry.cover == null ? null : new URL(entry.cover, result.indexUrl).href,
            });
        }
    }
    return { entries, errors };
}

export interface LoadedGame {
    entry: CatalogEntry;
    pkg: Package;
    /** Warnings of the validator. A package with errors is not loaded. */
    warnings: Issue[];
}

export class InvalidPackageError extends Error {
    readonly issues: Issue[];

    constructor(issues: Issue[]) {
        super('Invalid package');
        this.issues = issues;
    }
}

export async function loadGame(
    entry: CatalogEntry,
    load: Fetcher = fetchJson,
): Promise<LoadedGame> {
    const result = validatePackage(await load(new URL('ludex.json', entry.baseUrl).href));
    if (result.package == null || hasErrors(result.issues)) {
        throw new InvalidPackageError(result.issues);
    }
    return { entry, pkg: result.package, warnings: result.issues };
}
