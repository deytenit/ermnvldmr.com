import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { Linter, RuleTester } from 'eslint';

import { topLevelDescribe } from './top-level-describe.js';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester();
const filename = 'packages/ui/src/components/Card/Card.test.tsx';
const suite = "describe('components/Card/Card', () => {})";

describe('lib/rules/top-level-describe', () => {
  it('only removes leading workspace and source directories', () => {
    const config = {
      files: ['**/*.{js,mjs}'],
      plugins: { local: { rules: { suite: topLevelDescribe } } },
      rules: { 'local/suite': 'error' },
    };
    for (const [cwd, file, title] of [
      ['/work/dev', 'ci/scripts/foo.test.mjs', 'ci/scripts/foo'],
      ['/ci/checkout', 'ci/scripts/foo.test.mjs', 'ci/scripts/foo'],
      ['/work/dev', 'packages/render/src/services/api/request.test.js', 'services/api/request'],
      ['/work/dev/packages/render', 'src/services/api/request.test.js', 'services/api/request'],
      ['/work/dev', 'packages/render/src/packages/lib/foo.test.js', 'packages/lib/foo'],
      ['/work/dev/packages/render', 'src/packages/lib/foo.test.js', 'packages/lib/foo'],
      ['/work/dev/packages/render', 'scripts/src/foo.test.js', 'scripts/src/foo'],
      ['/work/dev', 'packages/render/scripts/src/foo.test.js', 'scripts/src/foo'],
      ['/work/dev', 'ci/scripts/src/foo.test.mjs', 'ci/scripts/src/foo'],
    ]) {
      const linter = new Linter({ cwd });
      const filename = path.join(cwd, file);
      const code = "describe('" + title + "', () => {})";
      assert.deepEqual(linter.verify(code, config, { filename }), [], filename);
      const short = code.replace(title, path.basename(title));
      assert.equal(linter.verify(short, config, { filename })[0]?.messageId, 'title');
    }
  });

  tester.run('top-level-describe', topLevelDescribe, {
    valid: [
      {
        filename,
        code: "import test from 'node:test'; test.beforeEach(fn); test." + suite,
      },
      {
        filename,
        code: "const {afterEach} = require('node:test'); afterEach(fn); " + suite,
      },
      {
        filename: 'packages/tool/src/foo.test.cjs',
        code: "const { describe, it } = require('node:test'); describe('foo', () => it('works', fn))",
      },
      {
        filename: 'packages/tool/src/foo.test.mjs',
        code: "import n from 'node:test'; n.describe('foo', () => n.it('works', fn))",
      },
      {
        filename,
        code:
          "function require() {return {it: fn}} const {it} = require('node:test'); it(); " + suite,
      },
      {
        filename,
        code: "describe('components/Card/Card', () => {describe('header', () => {it('renders', fn)}); test.each(rows)('row', fn)})",
      },
      {
        filename: 'services/www/src/security.spec.js',
        code: "import {describe as group} from 'node:test'; group('security', function () {})",
      },
      {
        filename: 'packages/error/src/lib/foo.bar.test.ts',
        code: "import * as v from 'vitest'; v.describe(`lib/foo.bar`, () => v.it('works', fn))",
      },
      {
        filename: 'packages/eslint-config/scripts/source.test.mjs',
        code: "describe('scripts/source', () => {})",
      },
      {
        filename,
        code: 'function it() {} it(); const test = other; test(); ' + suite,
      },
    ],
    invalid: [
      ...[
        "it('runs', fn)",
        'function register() { ' + suite + ' }',
        "import {describe} from 'other'; " + suite,
        "suite('components/Card/Card', fn)",
        "describe.each(rows)('components/Card/Card', fn)",
      ].map((code) => ({ filename, code, errors: [{ messageId: 'missing' }] })),
      ...[
        "'Card'",
        "'components/Card/Card.test'",
        "'src/components/Card/Card'",
        'name',
        '`components/${name}`',
      ].map((label) => ({
        filename,
        code: 'describe(' + label + ', () => {})',
        errors: [{ messageId: 'title', data: { title: 'components/Card/Card' } }],
      })),
      ...[
        suite + ';' + suite,
        "import test from 'node:test'; test." + suite + "; test('extra', fn)",
        "import test from 'node:test'; test." + suite + "; test.it('extra', fn)",
        "import test from 'node:test'; test." + suite + "; test.suite('extra', fn)",
        "import test from 'node:test'; test." + suite + "; test.describe('extra', fn)",
        "import * as n from 'node:test'; const {it} = n; n." + suite + "; it('extra', fn)",
        "import * as v from 'vitest'; const {test: extra} = v; v." + suite + "; extra('case', fn)",
        "const {describe, it: check} = require('node:test'); " + suite + "; check('outside', fn)",

        "it('before', fn); " + suite,
        suite + "; test.each(rows)('after', fn)",
        suite + "; if (ready) { describe('extra', fn) }",
        "import { it as check } from 'vitest'; " + suite + "; check('extra', fn)",
        "import * as n from 'node:test'; " + suite + "; n.suite('other', fn)",
        suite + "; const row = it.each(rows); row('case', fn)",
      ].map((code) => ({ filename, code, errors: [{ messageId: 'outside' }] })),
    ],
  });
});
