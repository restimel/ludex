import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * Build the public site and commit it to the local branch `gh-pages`, which
 * GitHub Pages serves. The script never pushes, and it does not touch the
 * current branch, its files or its index.
 */
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = resolve(ROOT, 'apps/reader/dist');
const BRANCH = 'refs/heads/gh-pages';
/* GitHub Pages serves a project under the name of its repository. */
const BASE = '/ludex/';

execFileSync('npx', ['vite', 'build', 'apps/reader', '--base', BASE], {
    cwd: ROOT,
    stdio: 'inherit',
});

/* Publish only the showcase package, never the private packages of games/. */
cpSync(resolve(ROOT, 'examples'), join(DIST, 'examples'), { recursive: true });
writeFileSync(join(DIST, 'config.json'), `${JSON.stringify({ sources: ['examples/'] })}\n`);
/* GitHub Pages has no fallback route: its 404 page starts the app on a direct link. */
copyFileSync(join(DIST, 'index.html'), join(DIST, '404.html'));
/* Serve the files as they are, without Jekyll. */
writeFileSync(join(DIST, '.nojekyll'), '');

const temporary = mkdtempSync(join(tmpdir(), 'ludex-pages-'));
const env = { ...process.env, GIT_INDEX_FILE: join(temporary, 'index') };
const git = (...args: string[]): string =>
    execFileSync('git', args, { cwd: ROOT, env, encoding: 'utf8' }).trim();

try {
    git('--work-tree', DIST, 'add', '--all', '--force', DIST);
    const tree = git('write-tree');
    const parent = git('for-each-ref', '--format=%(objectname)', BRANCH);
    const source = git('rev-parse', '--short', 'HEAD');
    const commit = git(
        'commit-tree',
        tree,
        ...(parent === '' ? [] : ['-p', parent]),
        '-m',
        `Publish the site from ${source}`,
    );
    git('update-ref', BRANCH, commit);
} finally {
    rmSync(temporary, { recursive: true });
}
process.stdout.write(
    'The site is in the local branch gh-pages. To publish it: git push origin gh-pages\n',
);
