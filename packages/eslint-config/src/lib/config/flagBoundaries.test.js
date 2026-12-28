import path from 'node:path';
import { describe, it } from 'node:test';

import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';

import { flagBoundaries } from './flagBoundaries.js';

RuleTester.describe = describe;
RuleTester.it = it;

const root = path.resolve(import.meta.dirname, '../../../../..');
const shared = path.join(root, 'packages/kits/src/index.ts');
const service = path.join(root, 'services/exp/src/index.ts');
const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, globals: { window: 'readonly' } },
});

describe('lib/config/flagBoundaries', () => {
  tester.run('service-flags', flagBoundaries.plugins.workspace.rules['service-flags'], {
    valid: [
      { filename: shared, code: "import '@ermnvldmr/ui/src/env';" },
      { filename: service, code: "import '../.config/rsbuild/flags.config';" },
      { filename: service, code: "void FLAGS.foo; void FLAGS['foo']; void FLAGS?.foo;" },
      { filename: service, code: 'Boolean(FLAGS.foo); FLAGS.foo.toString();' },
      {
        filename: service,
        code: 'type FlagName = keyof typeof FLAGS; type Foo = typeof FLAGS.foo;',
      },
      {
        filename: shared,
        code: 'function read(FLAGS, window, globalThis) { return [FLAGS, window.FLAGS, globalThis.FLAGS]; }',
      },
      { filename: service, code: 'function read(FLAGS) { return Object.entries(FLAGS); }' },
      {
        filename: shared,
        code: "function read(require) { return require('@ermnvldmr/www/src/env'); }",
      },
    ],
    invalid: [
      { filename: shared, code: 'void FLAGS.foo;', errors: [{ messageId: 'shared' }] },
      {
        filename: shared,
        code: 'void import(`../../../services/www/.config/rsbuild/flags.config`);',
        errors: [{ messageId: 'foreign' }],
      },
      {
        filename: service,
        code: "type Flags = typeof import('@ermnvldmr/www/.config/rsbuild/flags.config').flags;",
        errors: [{ messageId: 'foreign' }],
      },
      {
        filename: service,
        code: "import '../../www/src/env';",
        errors: [{ messageId: 'foreign' }],
      },
      {
        filename: shared,
        code: "require('@ermnvldmr/www/src/env');",
        errors: [{ messageId: 'foreign' }],
      },
      ...[shared, service].map((filename) => ({
        filename,
        code: "void globalThis.FLAGS.foo; void window.FLAGS; void window['FLAGS'];",
        errors: Array(3).fill({ messageId: filename === shared ? 'shared' : 'indirect' }),
      })),
      ...[
        'const { foo } = FLAGS;',
        'Object.entries(FLAGS);',
        'const alias = FLAGS;',
        'void FLAGS[key];',
        'void FLAGS[`foo`];',
        'const { FLAGS: alias } = globalThis;',
        'export const keys = Object.keys(FLAGS.valueOf());',
        "FLAGS['toString']();",
        'FLAGS?.valueOf();',
        "FLAGS['valueOf']?.();",
        '(FLAGS?.valueOf)();',
        'new FLAGS.constructor();',
        'FLAGS.valueOf`x`;',
      ].map((code) => ({ filename: service, code, errors: [{ messageId: 'indirect' }] })),
    ],
  });
});
