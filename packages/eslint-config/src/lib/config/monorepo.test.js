import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { Linter } from 'eslint';

import { defineMonorepoRestrictedImports } from './monorepo.js';

const root = path.resolve(import.meta.dirname, '../../../../..');
const linter = new Linter({ cwd: root });
const config = defineMonorepoRestrictedImports(root);

describe('lib/config/monorepo', () => {
  it('keeps UI and rendering dependencies out of STL without blocking shared errors', () => {
    const filename = 'packages/stl/src/index.js';
    for (const name of ['ui/dev', 'kits', 'render/csr', 'stl', 'stl/dev']) {
      const errors = linter.verify(`export * from '@ermnvldmr/${name}'`, config, { filename });
      assert.equal(errors[0]?.ruleId, 'no-restricted-imports', name);
    }
    assert.deepEqual(linter.verify("import '@ermnvldmr/error'", config, { filename }), []);
  });

  it('keeps static on CSR while allowing SSG in Exp', () => {
    const source = "import '@ermnvldmr/render/ssg/dev'";
    const errors = linter.verify(source, config, { filename: 'services/static/src/index.js' });
    assert.equal(errors[0]?.ruleId, 'no-restricted-imports');
    assert.deepEqual(linter.verify(source, config, { filename: 'services/exp/src/index.js' }), []);
  });

  it('enforces the same package boundaries on lazy imports and CommonJS', () => {
    for (const [filename, specifier] of [
      ['services/static/src/app.js', '@ermnvldmr/render/ssg'],
      ['packages/stl/src/index.js', '@ermnvldmr/ui/dev'],
      ['packages/ui/src/index.js', '@ermnvldmr/ui'],
    ]) {
      for (const code of [
        'import("' + specifier + '")',
        'require("' + specifier + '")',
        'import(`' + specifier + '`)',
      ]) {
        const errors = linter.verify(code, config, { filename });
        assert.equal(errors[0]?.ruleId, 'repo-imports/dynamic', code);
      }
      for (const code of [
        "import('@ermnvldmr/error')",
        "import('@ermnvldmr/render/csr')",
        "function read(require) { return require('@ermnvldmr/ui'); }",
      ]) {
        if (filename.includes('stl') && code.includes('/csr')) {
          continue;
        }
        assert.deepEqual(linter.verify(code, config, { filename }), []);
      }
    }
  });
});
