import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const packages = fileURLToPath(new URL('../../packages/', import.meta.url));

for (const entry of readdirSync(packages, { withFileTypes: true })) {
  if (!entry.isDirectory()) {
    continue;
  }
  const cwd = join(packages, entry.name);
  if (!existsSync(join(cwd, 'package.json'))) {
    continue;
  }
  const manifest = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  if (!manifest.exports) {
    continue;
  }

  const [pack] = JSON.parse(
    execFileSync('npm', ['pack', '--dry-run', '--offline', '--json', '--ignore-scripts'], {
      cwd,
      encoding: 'utf8',
    })
  );
  const files = new Set(pack.files.map(({ path }) => './' + path));
  const targets = new Set([manifest.main, manifest.types, ...Object.values(manifest.bin ?? {})]);
  const modules = [];
  for (const [key, value] of Object.entries(manifest.exports)) {
    if (typeof value === 'string' || value.import) {
      modules.push(manifest.name + key.slice(1));
    }
    for (const target of typeof value === 'string' ? [value] : Object.values(value)) {
      targets.add(target);
    }
  }
  for (const target of targets) {
    if (target && !files.has(target)) {
      console.error(`${manifest.name} declares ${target} but the package omits it`);
      process.exitCode = 1;
    }
  }
  // Storybook evaluates its main configuration through CommonJS.
  if (manifest.name === '@ermnvldmr/rsbuild-config') {
    const load = createRequire(join(cwd, 'package.json'));
    for (const name of modules) {
      load(name);
    }
  }
  if (modules.length) {
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        'for (const name of process.argv.slice(1)) await import(name)',
        ...modules,
      ],
      { cwd, stdio: 'inherit' }
    );
  }
}
