import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { checkComments, missingLint, sourcePaths } from './source.mjs';

describe('scripts/source', () => {
  it('selects new and renamed sources, skips deleted paths, generated output and creative content', () => {
    const paths = [
      'services/www/src/new.ts',
      'packages/stl/src/renamed.ts',
      'services/www/content/post.mdx',
      'packages/ui/dist/index.js',
      'packages/ui/src/old.tsx',
    ];
    assert.deepEqual(
      sourcePaths(paths, [...paths.slice(0, 4), 'packages/ui/src/deleted.ts']),
      paths.slice(0, 2)
    );
    assert.deepEqual(sourcePaths(paths, ['.prettierignore']), [paths[0], paths[1], paths[4]]);
    assert.deepEqual(sourcePaths(paths, []), []);
  });
  it('rejects file-wide overrides, missing reasons, multiple rule names and TS suppressions', () => {
    for (const text of [
      '/* eslint-disable */',
      '/* eslint no-alert: off */',
      '// eslint-disable-next-line no-alert',
      '// eslint-disable-next-line no-alert, no-undef -- reason',
      '// @ts-ignore',
      '/** @ts-expect-error override typing */',
      '/**\n * @ts-ignore invalid assignment\n */',
      '// @ts-nocheck',
      '// @ts-expect-error issue',
    ]) {
      assert.equal(checkComments(text, 'src/a.ts').length, 1, text);
    }
    assert.deepEqual(
      checkComments(
        '// eslint-disable-next-line no-alert -- Native dialog demo\nalert("/* eslint-disable */");',
        'src/a.ts'
      ),
      []
    );
  });
  it('accepts a single dotted plugin name with a reason', () => {
    const rule = 'ermnvldmr.com/prefer-stack';
    assert.deepEqual(
      checkComments('// eslint-disable-next-line ' + rule + ' -- unusual layout', 'src/a.ts'),
      []
    );
    assert.equal(
      checkComments('// eslint-disable-next-line ' + rule + ', no-alert -- reason', 'src/a.ts')
        .length,
      1
    );
  });
  it('rejects a workspace where recursive lint would silently skip src', (t) => {
    const root = mkdtempSync(join(tmpdir(), 'workspace-test-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    mkdirSync(join(root, 'packages', 'example', 'src'), { recursive: true });
    mkdirSync(join(root, 'services'));
    const file = join(root, 'packages', 'example', 'package.json');
    writeFileSync(file, '{}');
    assert.equal(missingLint(root).length, 1);
    writeFileSync(file, JSON.stringify({ scripts: { lint: 'eslint src' } }));
    assert.deepEqual(missingLint(root), []);
  });
});
