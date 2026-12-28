import { describe, it } from 'node:test';

import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';

import { noDirectErrorReporting, preferStlHooks } from './browser.js';
import { namedProps } from './named-props.js';
import { testDiscipline } from './suite-policy.js';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});
const rejects = (messageId, ...cases) =>
  cases.map((code) => ({ code, filename: 'Fixture.tsx', errors: [{ messageId }] }));

describe('lib/rules/policy', () => {
  tester.run('named-props', namedProps, {
    valid: [
      'export const Image: React.FC<ImageProps> = props => <div/>',
      'export function Card({name}: CardProps){return <div/>}',
      'export const Empty = () => <div/>',
      'export const Card: (props: CardProps) => React.ReactNode = props => <div>{props.label}</div>',
      'export const Empty: () => React.ReactNode = () => <div/>',
      'export const Card = ((props: CardProps) => <div/>) satisfies React.FC<CardProps>',
      'export const Link = React.memo((props: LinkProps) => <a/>)',
      "import {forwardRef} from 'react'; const Inner = forwardRef<HTMLButtonElement, ButtonProps>((props, ref) => <button/>); export const Button = genericMemo(Inner)",
      'export const getValue = data => data.id',
      "export {Card} from './Card'",
      'export default function Detail(props: React.HTMLAttributes<HTMLDivElement>){return <div/>}',
    ].map((code) => ({ code, filename: 'Fixture.tsx' })),
    invalid: rejects(
      'props',
      'export function ExpLayout({children}: {children: React.ReactNode}) {return <div/>}',
      'export const Card = ({label = "hi"} = {}) => <div/>',
      'export const Card: React.FC<{value: number}> = props => <div/>',
      'export const Card: React.FC<{value: number}> = () => <div/>',
      'export const Card: (props: {label: string}) => React.ReactNode = () => <div/>',
      'export const Card = ((props) => <div/>) satisfies React.FC<{label: string}>',
      "import {memo} from 'react'; export const Card = memo<{value: number}>(() => <div/>)",
      "import {forwardRef} from 'react'; export const Card = forwardRef<HTMLDivElement, {value: number}>(() => <div/>)",
      "import {memo as cache} from 'react'; const Inner = props => <div/>; export default cache(Inner)",
      'const Card = props => <div/>; export {Card}',
      'export const List = Object.assign(React.memo(props => <div/>), { Item })',
      'export default function(props){return <div/>}'
    ),
  });

  tester.run('no-direct-error-reporting', noDirectErrorReporting, {
    valid: [
      "import {captureException} from '@ermnvldmr/error/browser'; captureException(error)",
      "window.umami.track('click')",
      'function render(umami){ umami.captureException(error) }',
      'console.warn(error)',
    ],
    invalid: rejects(
      'report',
      'window.umami?.captureException(error)',
      "globalThis.umami['captureException'](error)",
      'umami.captureException(error)',
      'const client = window.umami; client.captureException(error)',
      'const {umami: client} = window; client.captureException(error)',
      'const {captureException} = window.umami'
    ),
  });

  const effect = (code) => "import {useEffect as run} from 'react'; run(() => {" + code + '}, [])';
  tester.run('prefer-stl-hooks', preferStlHooks, {
    valid: [
      'new ResizeObserver(cb)',
      effect('new URLSearchParams(options)'),
      effect('element.addEventListener("scroll", cb)'),
      effect('window.addEventListener("keydown", cb)'),
      effect('const ResizeObserver = Fake; new ResizeObserver(cb)'),
    ],
    invalid: rejects(
      'hook',
      effect('window.addEventListener("scroll", cb)'),
      effect('window.addEventListener("storage", cb)'),
      effect('new URLSearchParams(location.search)'),
      effect('new URLSearchParams(window.location.search)'),
      effect('new ResizeObserver(cb)'),
      effect('new window.IntersectionObserver(cb)')
    ),
  });

  tester.run('test-discipline', testDiscipline, {
    valid: [
      "it('runs', fn)",
      "import {it} from 'vitest'; it('runs', () => {})",
      "import {describe} from 'vitest'; describe('suite', buildSuite)",
      "import {test} from 'vitest'; test.each(['value'])('case', fn)",
      "import {test} from 'node:test'; test(() => {})",
      "import {test} from 'node:test'; test('valid')",
      "import {it} from 'vitest';\n// #17 requires browser\nit('pending')",
      "// #17 waits for a browser fix\ntest.skip('not yet', fn)",
      "other.skip('item')",
      "it('runs', ctx => { other.skip(); ctx.task.skip() })",
      "test('runs', ({ skip }) => { function nested(skip) { skip() } })",
      "it.each(rows)('runs', row => row.skip())",
      "test.for(rows)('runs', (row, ctx) => row.skip())",
      "test.each([[1]])('runs', {skip: false}, fn)",
      "describe.each(rows)('runs', (row) => row.skip())",
      "// #17 requires browser\nit.each(rows)('pending', {skip:true}, fn)",
      "// #17 requires browser\ntest.skip.each(rows)('pending', fn)",
      "test.extend({skip: fixture})('works', fn)",
      "const check = other.each(rows); check('works', {only:true}, fn)",
      'function unrelated({ skip }) { skip() }',
      "it('runs', ctx => {\n// #17 requires browser\nctx.skip() })",
      "test('case', ({skip: omit}) => {\n// #17 requires browser\nomit() })",
      "import * as other from 'other'; other.it.only('case', fn)",
      "import * as tests from 'vitest'; tests.it('case', fn)",
      "test('works', {skip: false}, fn)",
    ],
    invalid: [
      ...rejects(
        'focused',
        'it.only("case", fn)',
        "import * as tests from 'node:test'; tests.it.only('case', fn)",
        "import * as tests from 'vitest'; tests.test.concurrent.only('case', fn)",
        "import {it} from 'vitest'; const check = it; check.only('case', fn)",
        "import runner from 'node:test'; runner.only('case', fn)",
        "import {test} from 'node:test'; test({only: true}, fn)",
        'describe.concurrent.only("case", fn)',
        'fit("case", fn)',
        "test.each(rows)('case', {only:true}, fn)",
        "import {it} from 'vitest'; it.for(rows)('case', {only:true}, fn)",
        "describe.only.each(rows)('case', fn)",
        "const check = test.extend({}); check.only('case', fn)",
        "const focus = it.only; focus('case', fn)",
        "import {test as check} from 'vitest'; check.only('case',fn)",
        "test('case', {only:true}, fn)"
      ),
      ...rejects(
        'skipped',
        'it.skip("case", fn)',
        "import check from 'node:test'; check.skip('case', fn)",
        "import * as tests from 'node:test'; tests.describe.skip('case', fn)",
        "import {it} from 'node:test'; it({ skip: true }, fn)",
        'it.skipIf(condition)("case",fn)',
        'xit("case", fn)',
        "import {it} from 'vitest'; it.each(['a'])('case', {skip:true}, fn)",
        "test.for(rows)('case', {skip:true}, fn)",
        "it.each`a | b`('case', {skip:true}, fn)",
        "test.for(rows)('case', (row,ctx) => ctx.skip())",
        "test.for(rows)('case', (row,{skip}) => skip())",
        "const check = it.each(rows); check('case', {skip:true}, fn)",
        "test('case', fn, {skip:true})",
        "import {it} from 'vitest'; it('pending')",
        "import {test} from 'vitest'; test('pending')",
        "import {describe} from 'vitest'; describe('pending')",
        "import * as v from 'vitest'; v.suite('pending')",
        "import {it as check} from 'vitest'; check.concurrent('pending')",
        "test('pending', {timeout: 1000})",
        'describe(`pending`)',
        "import {it} from 'vitest'; it('case', ctx => ctx.skip())",
        "import {it} from 'vitest'; it('case', ({skip}) => { skip() })",
        "import {test as check} from 'vitest'; check('case', ({skip: omit}) => omit())",
        "import test from 'node:test'; test('case', t => t['skip']())",
        "test('case', ctx => { const {skip: omit} = ctx; omit() })",
        "const run = ctx => ctx.skip(); test('case', run)",
        "test.concurrent('case', ctx => { const alias = ctx; alias.skip() })",
        'test.todo("case")',
        '// #17\ndescribe.skip("case",fn)'
      ),
    ],
  });
});
