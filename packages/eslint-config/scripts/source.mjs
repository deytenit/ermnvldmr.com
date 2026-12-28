import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import tseslint from 'typescript-eslint';

const root = resolve(import.meta.dirname, '../../..');
const roots = ['packages', 'services'];

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
}

export function sourcePaths(tracked, changed) {
  const full =
    !changed ||
    changed.some((file) =>
      [
        '.prettierrc.json',
        '.prettierignore',
        'package.json',
        'pnpm-lock.yaml',
        'packages/eslint-config/scripts/source.mjs',
      ].includes(file)
    );
  const selected = new Set(changed);
  return tracked.filter(
    (file) =>
      (full || selected.has(file)) &&
      /^(?:(?:packages|services)\/[^/]+\/(?:src\/|\.config\/|tests\/|scripts\/|content\/registry\.ts$|[^/]+\.config\.|umami\.js$)|ci\/scripts\/|eslint\.config\.mjs$)/.test(
        file
      ) &&
      /\.(?:[cm]?[jt]sx?|css)$/.test(file)
  );
}

export function checkComments(code, filePath) {
  const { comments } = tseslint.parser.parseForESLint(code, {
    filePath,
    comment: true,
    loc: true,
  }).ast;
  const violations = [];
  for (const comment of comments) {
    const value = comment.value.trim();
    if (
      /^eslint-disable-(?:next-)?line\s+[\w@./-]+\s+--\s+\S/.test(value) &&
      !value.includes('\n')
    ) {
      continue;
    }
    if (
      /^eslint(?:\s|$|-)/.test(value) ||
      /^\s*[*/]*\s*@ts-(?:expect-error|ignore|nocheck)\b/m.test(value)
    ) {
      violations.push(
        filePath +
          ':' +
          comment.loc.start.line +
          ' Use one local ESLint exception with a reason and review approval. TypeScript suppressions are forbidden.'
      );
    }
  }
  return violations;
}

export function missingLint(directory) {
  const errors = [];
  for (const group of roots) {
    for (const name of readdirSync(join(directory, group))) {
      const workspace = join(directory, group, name);
      if (!existsSync(join(workspace, 'package.json')) || !existsSync(join(workspace, 'src'))) {
        continue;
      }
      const manifest = JSON.parse(readFileSync(join(workspace, 'package.json'), 'utf8'));
      if (!manifest.scripts?.lint?.trim()) {
        errors.push(group + '/' + name + ' needs a lint script.');
      }
    }
  }
  return errors;
}

function main(mode, base) {
  const files = git(
    'ls-files',
    '--cached',
    '--others',
    '--exclude-standard',
    '-z',
    '--',
    ...roots,
    'ci/scripts',
    'eslint.config.mjs'
  ).filter((file) => existsSync(join(root, file)));
  if (mode === 'guard') {
    // Parse comments separately so a source file cannot disable its own policy checks.
    const errors = missingLint(root);
    for (const file of sourcePaths(files)) {
      if (!file.endsWith('.css')) {
        errors.push(...checkComments(readFileSync(join(root, file), 'utf8'), file));
      }
    }
    if (errors.length) {
      throw new Error(errors.join('\n'));
    }
    return;
  }
  if (!['--check', '--write'].includes(mode)) {
    throw new Error('Expected guard, --check or --write');
  }
  const changed = base
    ? [
        ...git('diff', '--name-only', '--diff-filter=ACMRT', '-z', base, '--'),
        ...git('ls-files', '--others', '--exclude-standard', '-z'),
      ]
    : undefined;
  const paths = sourcePaths(files, changed);
  if (paths.length) {
    const result = spawnSync('prettier', [mode, '--', ...paths], { cwd: root, stdio: 'inherit' });
    if (result.error) {
      throw result.error;
    }
    process.exitCode = result.status ?? 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv[2], process.argv[3]);
}
