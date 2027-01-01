/*
 * Command line for Ludex packages. Run with Node 24 (type stripping):
 *
 *     npm run ludex -- validate <package-folder>...
 *     npm run ludex -- index <source-folder>
 *     npm run ludex -- pack <package-folder> [<file.ludex>]
 *     npm run ludex -- unpack <file.ludex> <package-folder>
 *     npm run ludex -- schema
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUNDLE_EXTENSION, BundleError, bundlePaths, packBundle, unpackBundle } from './bundle.ts';
import { jsonSchemas } from './json-schema.ts';
import { FORMAT_VERSION, type IndexEntry, type SourceIndex } from './schema.ts';
import { hasErrors, validatePackage, type ValidationResult } from './validate.ts';

const PACKAGE_FILE = 'ludex.json';
const INDEX_FILE = 'index.json';
const SCHEMA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../schema');

const USAGE = `Usage:
  ludex validate <package-folder>...   Check packages and print the problems.
  ludex index <source-folder>          Validate every package of a source and write its index.json.
  ludex pack <package-folder> [<file>] Write the package in one .ludex file, to send it.
  ludex unpack <file> <package-folder> Write the files of a .ludex file into an empty folder.
  ludex schema                         Write the JSON Schemas to packages/format/schema/.`;

function validateFolder(folder: string): ValidationResult {
    const file = join(folder, PACKAGE_FILE);
    let data: unknown;
    try {
        data = JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        return {
            issues: [{ severity: 'error', path: '', message: `Cannot read ${file}: ${reason}` }],
        };
    }
    return validatePackage(data, {
        fileExists: (path) => existsSync(join(folder, path)),
    });
}

function report(folder: string, result: ValidationResult): void {
    const errors = result.issues.filter((issue) => issue.severity === 'error').length;
    const warnings = result.issues.length - errors;
    console.error(`${folder}: ${errors} error(s), ${warnings} warning(s)`);
    for (const issue of result.issues) {
        console.error(`  ${issue.severity.padEnd(7)} ${issue.path || '(root)'}: ${issue.message}`);
    }
}

function validateCommand(folders: string[]): number {
    if (folders.length === 0) {
        console.error(USAGE);
        return 2;
    }
    let failed = false;
    for (const folder of folders) {
        const result = validateFolder(folder);
        report(folder, result);
        failed ||= hasErrors(result.issues);
    }
    return failed ? 1 : 0;
}

function indexCommand(source: string | undefined): number {
    if (source == null) {
        console.error(USAGE);
        return 2;
    }
    const folders = readdirSync(source)
        .map((name) => join(source, name))
        .filter(
            (folder) => statSync(folder).isDirectory() && existsSync(join(folder, PACKAGE_FILE)),
        )
        .sort();
    const entries: IndexEntry[] = [];
    let failed = false;
    for (const folder of folders) {
        const result = validateFolder(folder);
        report(folder, result);
        const pkg = result.package;
        if (pkg == null || hasErrors(result.issues)) {
            failed = true;
            continue;
        }
        const path = relative(source, folder);
        const cover = pkg.assets.find((asset) => asset.id === pkg.game.cover);
        entries.push({
            id: pkg.id,
            path,
            title: pkg.game.title,
            languages: pkg.languages,
            players: pkg.game.players,
            ...(pkg.game.duration != null && { duration: pkg.game.duration }),
            ...(cover != null && { cover: `${path}/${cover.path}` }),
            ...(pkg.game.publisher != null && { publisher: pkg.game.publisher }),
            ...(pkg.game.designers != null && { designers: pkg.game.designers }),
            ...(pkg.game.year != null && { year: pkg.game.year }),
            ...(pkg.version != null && { version: pkg.version }),
        });
    }
    if (failed) {
        console.error(`${INDEX_FILE} not written: fix the errors first.`);
        return 1;
    }
    const index: SourceIndex = { format: FORMAT_VERSION, packages: entries };
    writeFileSync(join(source, INDEX_FILE), `${JSON.stringify(index, null, 2)}\n`);
    console.error(`${join(source, INDEX_FILE)}: ${entries.length} package(s).`);
    return 0;
}

function packCommand(folder: string | undefined, output: string | undefined): number {
    if (folder == null) {
        console.error(USAGE);
        return 2;
    }
    const result = validateFolder(folder);
    report(folder, result);
    if (result.package == null || hasErrors(result.issues)) {
        console.error('Bundle not written: fix the errors first.');
        return 1;
    }
    const manifest = readFileSync(join(folder, PACKAGE_FILE), 'utf8');
    const files = Object.fromEntries(
        bundlePaths(JSON.parse(manifest))
            .slice(1)
            .map((path) => [path, readFileSync(join(folder, path))]),
    );
    const file = output ?? `${result.package.id}${BUNDLE_EXTENSION}`;
    writeFileSync(file, packBundle(manifest, files));
    console.error(`${file}: ${Object.keys(files).length} file(s) and ${PACKAGE_FILE}.`);
    return 0;
}

function unpackCommand(file: string | undefined, folder: string | undefined): number {
    if (file == null || folder == null) {
        console.error(USAGE);
        return 2;
    }
    if (existsSync(folder) && readdirSync(folder).length > 0) {
        console.error(`Choose an empty folder: ${folder} is not empty.`);
        return 1;
    }
    let bundle;
    try {
        bundle = unpackBundle(readFileSync(file));
    } catch (error) {
        console.error(`${file}: ${error instanceof BundleError ? error.message : String(error)}`);
        return 1;
    }
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, PACKAGE_FILE), `${JSON.stringify(bundle.manifest, null, 2)}\n`);
    for (const [path, data] of bundle.files) {
        mkdirSync(dirname(join(folder, path)), { recursive: true });
        writeFileSync(join(folder, path), data);
    }
    const result = validateFolder(folder);
    report(folder, result);
    return hasErrors(result.issues) ? 1 : 0;
}

function schemaCommand(): number {
    for (const [name, content] of Object.entries(jsonSchemas())) {
        writeFileSync(join(SCHEMA_DIR, name), content);
        console.error(`Wrote ${join(SCHEMA_DIR, name)}.`);
    }
    return 0;
}

function main(args: string[]): number {
    const [command, ...rest] = args;
    switch (command) {
        case 'validate':
            return validateCommand(rest);
        case 'index':
            return indexCommand(rest[0]);
        case 'pack':
            return packCommand(rest[0], rest[1]);
        case 'unpack':
            return unpackCommand(rest[0], rest[1]);
        case 'schema':
            return schemaCommand();
        default:
            console.error(USAGE);
            return 2;
    }
}

process.exitCode = main(process.argv.slice(2));
