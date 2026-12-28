import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { ESLint } from 'eslint';

// Each fixture reuses a file path for different source text in this test process.
process.env.TSESTREE_SINGLE_RUN = 'false';

const root = path.resolve(import.meta.dirname, '../../../../..');
const files = {
  'packages/ui': 'src/components/Image/Image.tsx',
  'services/exp': 'src/components/ExpLayout.tsx',
  'services/static': 'src/app/index.tsx',
};
function fixture(workspace) {
  const eslint = new ESLint({ cwd: path.join(root, workspace) });
  return async (code) => {
    const [result] = await eslint.lintText(code, { filePath: files[workspace] });
    assert.ok(result && result.fatalErrorCount === 0, JSON.stringify(result?.messages));
    return result.messages.map((message) => message.ruleId);
  };
}

describe('lib/config/integration', () => {
  for (const workspace of ['packages/ui', 'services/exp']) {
    it('applies the shared React rules from ' + workspace, async () => {
      const lint = fixture(workspace);
      const errors = await lint(`
      import {useState} from 'react';
      import '@ermnvldmr/${path.basename(workspace)}';
      export const Card = ({ show = false } = {}) => {
        if (!show) return null;
        useState(1);
        return <>{[1,2].map(n => <iframe src={String(n)} />)}</>;
      };
    `);
      for (const id of [
        'no-restricted-imports',
        'ermnvldmr.com/named-props',
        'react-hooks/rules-of-hooks',
        'jsx-a11y/iframe-has-title',
        'react/jsx-key',
      ]) {
        assert.ok(errors.includes(id), id + ': ' + errors.join(', '));
      }
      assert.deepEqual(
        await lint(`
      import { forwardRef } from 'react';
      /** Identifies an embedded page. */
      interface FrameProps {
        /** URL loaded inside the frame. */
        src: string;
      }
      export const Frame = forwardRef<HTMLIFrameElement, FrameProps>(function Frame({src}, ref) {
        return <iframe ref={ref} src={src} title="Preview" />;
      });
      export const Gallery = () => <div>{['/a', '/b'].map(src => <Frame key={src} src={src} />)}</div>;
    `),
        []
      );
    });
  }

  it('requires one path-based suite in unit tests only', async () => {
    const eslint = new ESLint({ cwd: path.join(root, 'packages/ui') });
    const rule = 'ermnvldmr.com/top-level-describe';
    const filePath = 'src/components/Image/Image.test.tsx';
    const suite = "describe('components/Image/Image', () => { it('renders', fn) })";
    const [valid] = await eslint.lintText(suite, { filePath });
    const [invalid] = await eslint.lintText(suite + "; it('sibling', fn)", { filePath });
    assert.equal(valid.fatalErrorCount, 0);
    assert.ok(!valid.messages.some((message) => message.ruleId === rule));
    assert.ok(
      invalid.messages.some((message) => message.ruleId === rule && message.messageId === 'outside')
    );
    const config = await eslint.calculateConfigForFile(files['packages/ui']);
    assert.equal(config.rules[rule], undefined);
  });

  it('keeps primitives inside UI and static pages on CSR', async () => {
    const lint = fixture('services/static');
    const button = 'export const Action = () => <button type="button">Save</button>';
    assert.ok((await lint(button)).includes('ermnvldmr.com/prefer-ui-primitive'));
    assert.deepEqual(await fixture('packages/ui')(button), []);
    assert.ok((await lint("import '@ermnvldmr/render/ssg/dev'")).includes('no-restricted-imports'));
    assert.ok(
      (await lint("type Server = typeof import('@ermnvldmr/render/ssg')")).includes(
        'repo-imports/dynamic'
      )
    );
    assert.deepEqual(await lint("import '@ermnvldmr/render/csr/dev'"), []);
  });

  it('requires descriptions on locally declared props, including private branches', async () => {
    const lint = fixture('services/exp');
    const errors = await lint(`
   /** Variants for a control. */
   interface ActionProps {
     href?: never;
     /** @default false */
     hidden?: boolean;
     handle(): void;
   }
   /** */
   interface LinkProps {href: string}
   /** Public inputs. */
   export type ButtonProps = ActionProps | LinkProps;
 `);
    assert.equal(errors.filter((id) => id === 'jsdoc/require-jsdoc').length, 3);
    assert.ok(errors.includes('jsdoc/require-description'));
    assert.ok(errors.includes('jsdoc/no-blank-blocks'));
    assert.deepEqual(
      await lint(`
   /** A link supporting native attributes. */
   export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
     /** Called when the browser starts navigating. */
     navigate(): void;
   }
 `),
      []
    );
  });

  it('detects partial returns and defaults masking missing union branches', async () => {
    const lint = fixture('services/exp');
    const cases = (pending, fallback) => `
   export const label = (state: 'ready' | 'pending') => {
     switch(state) {
       case 'ready': return 'OK';
       ${pending}
       default: return '?';
     }
   };
   export const values = [1,2].map(n => {
     if (n > 1) {
       return n;
     }
     ${fallback}
   });
 `;
    const errors = await lint(cases('', ''));
    assert.ok(errors.includes('array-callback-return'));
    assert.ok(errors.includes('@typescript-eslint/switch-exhaustiveness-check'));
    assert.deepEqual(await lint(cases("case 'pending': return 'Wait';", 'return 0;')), []);
  });

  it('enables compiler-backed checks for effects, purity, refs and mutation in consumer code', async () => {
    const eslint = new ESLint({ cwd: path.join(root, 'services/exp') });
    const config = await eslint.calculateConfigForFile(files['services/exp']);
    for (const rule of [
      'set-state-in-effect',
      'set-state-in-render',
      'purity',
      'refs',
      'immutability',
    ]) {
      assert.equal(config.rules['react-hooks/' + rule][0], 2, rule);
    }
    const lint = fixture('services/exp');
    const errors = await lint(`
    import { useEffect, useState } from 'react';
    export const Title = () => {
      const [text, setText] = useState('');
      useEffect(() => { setText(document.title); }, []);
      return <div>{text}</div>;
    };
  `);
    assert.ok(errors.includes('react-hooks/set-state-in-effect'), JSON.stringify(errors));
  });

  it('requires multiline blocks in branches and loops after applying Prettier', async () => {
    const lint = fixture('services/exp');
    const errors = await lint(`
    export const run = (ok: boolean) => {
      if (ok) run(false); else run(true);
      for (const value of [ok]) run(value);
      while (ok) break;
      do run(ok); while (ok);
      if (ok) { run(false); }
    };
  `);
    assert.equal(errors.filter((rule) => rule === 'curly').length, 5);
    assert.ok(errors.includes('brace-style'));
    assert.deepEqual(
      await lint(`
    export const run = (ok: boolean) => {
      if (ok) {
        return 1;
      } else {
        return 2;
      }
    };
  `),
      []
    );
  });

  it('checks rejected promises, caught causes and incomplete return paths', async () => {
    const lint = fixture('services/exp');
    const errors = await lint(`
    export function load(ok: boolean) {
      void fetch('/data');
      if (ok) {
        return 1;
      }
      try {
        JSON.parse('bad');
      } catch (error) {
        throw new Error('Invalid settings');
      }
    }
    try {
      JSON.parse('bad');
    } catch {
      throw new Error('Missing cause');
    }
    export const drop = () => void fetch('/data');
    export function partial(ok: boolean) {
      if (ok) {
        return 1;
      }
    }
  `);
    assert.equal(errors.filter((rule) => rule === 'preserve-caught-error').length, 2);
    for (const rule of [
      '@typescript-eslint/no-floating-promises',
      'no-void',
      '@typescript-eslint/consistent-return',
    ]) {
      assert.ok(errors.includes(rule), rule + ' missing from ' + errors.join(', '));
    }
    assert.deepEqual(
      await lint(`
    /** Loads data when requested. */
    export async function load(ok: boolean) {
      if (!ok) {
        return undefined;
      }
      try {
        return await fetch('/data');
      } catch (cause) {
        throw new Error('Request failed', { cause });
      }
    }
  `),
      []
    );
  });

  it('preserves the original cause in shared errors and workspace subclasses', async () => {
    const eslint = new ESLint({ cwd: path.join(root, 'packages/render') });
    const errors = async (handler) => {
      const [result] = await eslint.lintText(
        `
      import { BaseError, InvariantError as Failure } from '@ermnvldmr/error';
      class PageError extends BaseError.named('PageError') {}
      class CustomError extends PageError {
        constructor(cause: unknown) {
          super('Page failed', { cause });
        }
      }
      const metadata = { invariant: 'root exists' };
      try {
        JSON.parse('bad');
      } ${handler}
    `,
        { filePath: 'src/index.ts' }
      );
      assert.equal(result.fatalErrorCount, 0);
      return result.messages.filter((m) => m.ruleId === 'ermnvldmr.com/preserve-error-cause')
        .length;
    };
    for (const handler of [
      "catch { throw new Failure('Missing root', {metadata}); }",
      "catch (err) { throw new Failure('Missing root', {cause: undefined, metadata}); }",
      "catch (err) { throw new PageError('Failed'); }",
      "catch (cause) { { const cause = 0; throw new PageError('Failed', {cause}); } }",
    ]) {
      assert.equal(await errors(handler), 1, handler);
    }
    for (const handler of [
      "catch (cause) { throw new Failure('Missing root', {metadata, cause}); }",
      "catch (err) { throw new PageError('Failed', {cause: err}); }",
      'catch (err) { throw new CustomError(err); }',
      'catch (err) { throw err; }',
      "catch (err) { const later = () => { throw new PageError('Later'); }; later(); }",
    ]) {
      assert.equal(await errors(handler), 0, handler);
    }
  });
});
