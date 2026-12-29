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

// Keep each diagnostic tied to its fixture without rebuilding the TS project per case.
async function assertUnsafeLogNames(workspace, setup, examples) {
  const eslint = new ESLint({ cwd: path.join(root, workspace) });
  const statements = examples.map((example) => `{ ${example}; }`);
  const source = [setup, ...statements].join('\n');
  const [result] = await eslint.lintText(source, { filePath: files[workspace] });
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
  const lines = source.split('\n');
  const rejected = result.messages
    .filter((message) => message.ruleId === 'ermnvldmr.com/static-log-names')
    .map((message) => lines[message.line - 1]);
  assert.deepEqual(rejected, statements);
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

  it('requires stable names at the UI logging boundaries', async () => {
    await assertUnsafeLogNames(
      'packages/ui',
      `
        import * as UI from '../index';
        import { Button, useLog as useBranch } from '../index';
        declare const user: { name: string };
        declare const query: string;
        declare const ready: boolean;
        const log = () => undefined;
        const node = useBranch('section').logNode;
      `,
      [
        '<Button logNode={query} />',
        '<UI.Accordion.Item logNode={user.name} />',
        '<UI.LogProvider logger={log} logNode={location.href} />',
        '<Button logNode="Bad name" />',
        '<Button logNode={ready ? "save" : "bad/name"} />',
        '<Button logNode={ready ? node : user.name} />',
        'useBranch(query)',
        'UI.useLog(`prefix-${query}`)',
        'UI.useLog("")',
        'UI.useLog("' + 'a'.repeat(51) + '")',
      ]
    );
  });

  it('checks typed logging configuration and collection entries before they are forwarded', async () => {
    await assertUnsafeLogNames(
      'services/exp',
      `
        import { Button, type InteractionLogProps, type LogNodeInput, type LogMeta, type LogData } from '@ermnvldmr/ui';
        declare const active: boolean;
        declare const maybe: { label: string } | undefined;
        const query = new URLSearchParams(location.search).get('name') ?? 'unknown';
      `,
      [
        'const item: { logNode: LogNodeInput } = { logNode: query }; <Button logMeta={undefined} logNode={item.logNode}>Save</Button>',
        'const fields = { name: query }; const choices: LogMeta[] = [fields]; <Button logNode="export" logMeta={choices[0]}>Export</Button>',
        'const fields = { name: query }; const choices: readonly [LogMeta] = [fields]',
        'const event = { name: query }; const events: readonly LogData[] = [event]',
        'const items: LogNodeInput[] = [query]',
        'const items = [{name: query}]; const choices: LogMeta[] = items',
        'const items = [{name: query}]; const choices: LogMeta[] = [...items]',
        'const input = { logNode: query }; const item: { logNode: LogNodeInput } = input',
        'const fields = { name: query }; const config: { meta: LogMeta } = { meta: fields }',
        'const item: { logNode: LogNodeInput } = { logNode: "save" }; item.logNode = query',
        'const config: { node: LogNodeInput } = { node: query }',
        'const config: { meta: LogMeta } = { meta: { name: query } }',
        'const cfg = { node: query }; const settings: { node: LogNodeInput } = cfg; <Button logMeta={undefined} logNode={settings.node}>Save</Button>',
        'const cfg = { meta: { name: query } }; const settings: { meta: LogMeta } = cfg',
        'const choices: LogMeta[] = [...(active ? [{ name: query }] : [])]',
        'const choices: LogMeta[] = [...[{ name: query }]]',
        'const child: { node?: LogNodeInput } = { node: maybe?.label }',
        'const settings: { node: LogNodeInput }[] = [...[{ node: query }]]',
        'const cfg = { node: query, logNode: "save" } as const; const settings: { node: LogNodeInput; logNode: LogNodeInput } = cfg',
        'const settings: { node: LogNodeInput } = { node: active ? "save" : query }',
        'const cfg = { node: query }; const settings: Readonly<{ node: LogNodeInput }> = cfg; <Button logMeta={undefined} logNode={settings.node}>Save</Button>',
        'const cfg = { logNode: query }; const settings: Partial<InteractionLogProps> = cfg',
        'const cfg = { logNode: query }; const settings: Pick<InteractionLogProps, "logNode"> = cfg',
        'const fields = { name: query }; const choices: LogMeta[] = [...[fields].values()]; <Button logNode="export" logMeta={choices[0]}>Export</Button>',
        'const fields = { name: query }; const choices: LogMeta[] = [...new Set([fields])]',
        'const nodes: LogNodeInput[] = [...new Set([query])]',
      ]
    );
  });

  it('accepts static tokens, existing nodes and forwarded values in typed logging collections', async () => {
    const errors = await fixture('services/exp')(`
      import { Button, useLog, type InteractionLogProps, type LogNodeInput, type LogMeta } from '@ermnvldmr/ui';
      function Actions(props: InteractionLogProps, current?: InteractionLogProps) {
        const child: { node?: LogNodeInput } = { node: current?.logNode };
        const selection: { node: LogNodeInput } = { node: current ? current.logNode : 'save' };
        const fallback: { node: LogNodeInput } = { node: current?.logNode ?? 'save' };
        const cfg = { node: 'save', meta: { name: 'retry' } } as const;
        const settings: { node: LogNodeInput; meta: LogMeta } = cfg;
        const input = { node: props.logNode };
        const referenced: { node: LogNodeInput } = input;
        const conditional: LogMeta[] = [...(current ? [{ name: 'retry' }] : [])];
        const inline: LogMeta[] = [...[{ name: 'retry' }]];
        const { logNode } = useLog('save');
        const item: { logNode: LogNodeInput } = { logNode: 'save' };
        const nodes: readonly [LogNodeInput, LogNodeInput] = [logNode, props.logNode];
        const fromProps: { node?: LogNodeInput } = { node: item.logNode };
        useLog(fromProps.node);
        const fields = { name: 'retry' } as const;
        const readOnly: Readonly<{ node: LogNodeInput }> = cfg;
        const selected = { logNode: props.logNode };
        const partial: Partial<InteractionLogProps> = selected;
        const picked: Pick<InteractionLogProps, 'logNode'> = selected;
        const iterated: LogMeta[] = [...[fields].values()];
        const fromSet: LogMeta[] = [...new Set([props.logMeta ?? fields])];
        const fromNodes: LogNodeInput[] = [...new Set([props.logNode])];
        const defaults = [fields, { format: 'png' }] as const;
        const choices: LogMeta[] = [fields, { name: 'export' }, ...defaults];
        const options: readonly LogMeta[] = defaults;
        const forwarded: { logNode: LogNodeInput; meta?: LogMeta } = { logNode: props.logNode, meta: props.logMeta };
        const unrelated: { logNode: string } = { logNode: location.search };
        const people: { name: string }[] = [{ name: location.search }];
        return <><Button logMeta={undefined} logNode={item.logNode}>Save</Button>
          <Button logNode="export" logMeta={choices[0]}>Export</Button>
          <Button logNode={nodes[1]} logMeta={forwarded.meta}>Retry</Button></>;
      }
    `);
    assert.ok(!errors.includes('ermnvldmr.com/static-log-names'));
  });

  it('traces local logging sources through aliases, mutations and iterables', async () => {
    const setup = `
      import { Button, useLog, useLogEffect, type InteractionLogProps, type LogNodeInput, type LogMeta } from '@ermnvldmr/ui';
      const { log } = useLog();
      declare const active: boolean;
      declare const props: InteractionLogProps;
      declare const current: InteractionLogProps | undefined;
      const query = new URLSearchParams(location.search).get('name') ?? 'unknown';
    `;
    const examples = (value) => [
      `const cfg = { node: active ? props.logNode : ${value} }; const settings: { node: LogNodeInput } = cfg; useLog(settings.node)`,
      `const cfg = { node: current?.logNode ?? ${value} }; const settings: { node: LogNodeInput } = cfg; useLog(settings.node)`,
      `const cfg: { node: LogNodeInput } = { node: current?.logNode || ${value} }; useLog(cfg.node)`,
      `const source = [props.logNode, ${value}]; const choices: LogNodeInput[] = source; useLog(choices[1])`,
      `const choices: LogNodeInput[] = [...[props.logNode, ${value}].values()]; useLog(choices[1])`,
      `const fields = { name: ${value} }; const entries = [fields]; const options: LogMeta[] = [...new Set<LogMeta>(entries)]; <Button logNode="save" logMeta={options[0]}>Save</Button>`,
      `const entries = [${value}]; const options: LogNodeInput[] = [...new Set<LogNodeInput>(entries)]; useLog(options[0])`,
      `const choices: LogMeta[] = [...new Set([{ name: ${value} }])]`,
      `const choices: LogMeta[] = [...[{ name: ${value} }].values()]`,
      `const values: LogNodeInput[] = [...new Set([${value}])]`,
      `const source = [${value}]; const items = new Set<LogNodeInput>(source)`,
      `const input = active ? props.logNode : ${value}; const copy = input; useLog(copy)`,
      `const cfg = { node: active ? props.logNode : ${value} }; const { node: input } = cfg; useLog(input)`,
      `const { node: input = ${value} } = { node: current?.logNode }; useLog(input)`,
      `const source = [props.logNode, ${value}]; const [, input] = source; useLog(input)`,
      `const source = [props.logNode, ${value}]; const items = new Set(source); const copy = items.values(); const nodes: LogNodeInput[] = [...copy]`,
      `const src = { list: [{ name: ${value} }] }; const copy = src; const choices: LogMeta[] = copy.list`,
      `const source = [props.logNode]; source.push(${value}); const choices: LogNodeInput[] = source`,
      `const fields = { name: "export" }; fields.name = ${value}; const choices: LogMeta[] = [fields]`,
      `const cfg = { node: props.logNode }; const alias = cfg; alias.node = ${value}; useLog(cfg.node)`,
      `const entries = new Set([props.logNode]); entries.add(${value}); const choices: LogNodeInput[] = [...entries]`,
      `const list = [props.logNode]; list[0] = ${value}; useLog(list[0])`,
      `const input = [props.logNode, ${value}]; const copy = Array.from(input); useLog(copy[1])`,
      `let input; if (active) { input = props.logNode; } else { input = ${value}; } useLog(input)`,
      `const values = [props.logNode]; values.fill(${value}); const choices: LogNodeInput[] = values`,
      `const values = new Set([props.logNode, ${value}]); const copy: LogNodeInput[] = [...values.keys()]`,
      `const container = { fields: { name: ${value} } }; const { fields } = container; const settings: Readonly<{ meta: LogMeta }> = { meta: fields }`,
      `const source = [props.logNode, ${value}]; const idx = active ? 0 : 1; useLog(source[idx])`,
      `const choices = [{ name: ${value} }]; const items = new Set<LogMeta>(choices); const copy: LogMeta[] = [...items.values()]`,
      `const values = [props.logNode, ${value}]; const [, ...rest] = values; useLog(rest[0])`,
      `const values = [query, "other", ${value}]; const [, ...rest] = values; useLog(rest[1])`,
      `const values = [props.logNode, ${value}]; const [, ...rest] = values; new Set<LogNodeInput>(rest)`,
      `const values = [{ name: query }, { name: "other" }, { name: ${value} }]; const [, ...rest] = values; new Set<LogMeta>(rest)`,
      `const source = { fields: { name: "save" } }; const { fields } = source; fields.name = ${value}; log(source.fields)`,
      `const source = [{ name: "save" }]; const [event] = source; if (event) { event.name = ${value}; } const choices: LogMeta[] = source`,
      `const cfg = { node: ${value} }; const { node } = cfg; useLog(node)`,
      `const cfg = { node: ${value} }; const alias = cfg.node; const settings: { node: LogNodeInput } = { node: alias }; useLog(settings.node)`,
      `const cfg = { name: ${value} }; const { name } = cfg; log({ name })`,
      `const args = [${value}] as const; useLog(...args)`,
      `const args = [{ name: ${value} }] as const; log(...args)`,
      `const args = [active, { name: ${value} }] as const; useLogEffect(...args)`,
      `const args = [{ name: ${value} }] as const; useLogEffect(active, ...args)`,
      `const first = { name: "save" }; const second = { name: ${value} }; log({ ...first, ...second })`,
      `const first = { name: ${value} }; const second = active ? { name: "save" } : {}; log({ ...first, ...second })`,
      `function Widget({ logNode = ${value} }: Partial<InteractionLogProps>) { return <Button logMeta={undefined} logNode={logNode}>Save</Button> }`,
      `const cfg = { name: "save" }; const alias = active ? cfg : { name: "other" }; alias.name = ${value}; log(cfg)`,
      `const cfg = { name: "save" }; let alias: typeof cfg; alias = cfg; alias.name = ${value}; log(cfg)`,
      `const cfg = { name: "save" }; ({ name: cfg.name } = { name: ${value} }); log(cfg)`,
      `const cfg = { name: "save" }; Object.assign(cfg, { name: ${value} }); log(cfg)`,
      `const events = [{ name: "save" }]; const [event] = events; if (event) { [event.name] = [${value}] as const; } const choices: LogMeta[] = events`,
      `const cfg = { node: ${value} }; const outer = { cfg }; const typed: { cfg: { node: LogNodeInput } } = outer`,
      `const list = [${value}]; const holder = { list }; const typed: { list: LogNodeInput[] } = holder`,
      `const source = [query, ${value}]; const [, ...rest] = source.values(); useLog(rest[0])`,
      `const source = [query, ${value}]; const [, ...rest] = source.values(); new Set<LogNodeInput>(rest)`,
      `const source = [query, ${value}]; useLog(Array.from(source)[1])`,
      `const metadata = { name: ${value}, format: "svg" }; const { format, ...rest } = metadata; log({ ...rest })`,
      `let label; if (active) { label = "open"; } else { label = ${value}; } useLog(label)`,
      `let label = active ? "open" : ${value}; useLog(label)`,
      `const nodes = [props.logNode, ${value}]; nodes.splice(0, 1); useLog(nodes[0])`,
      `const nodes = [props.logNode, ${value}]; nodes.shift(); useLog(nodes[0])`,
      `const nodes = [props.logNode, ${value}]; nodes.reverse(); useLog(nodes[0])`,
      `const it = [props.logNode, ${value}].values(); it.next(); const [first] = it; useLog(first)`,
      `const meta = { name: "save" }; const options = { meta }; options.meta.name = ${value}; <Button logMeta={meta} logNode={props.logNode}>Save</Button>`,
      `const meta = { name: "save" }; const list = [meta] as const; list[0].name = ${value}; log(meta)`,
      `const meta = { name: "save" }; const options = { meta }; const copy = { ...options }; copy.meta.name = ${value}; log(meta)`,
      `const cfg = { node: ${value} }; const label = cfg.node || "run"; useLog(label)`,
      `const label = props.logMeta?.name ?? ${value}; log({ name: label })`,
      `const nodes = [props.logNode, ${value}]; for (const node of nodes) { useLog(node); }`,
      `for (const event of [{ name: "run" }, { name: ${value} }]) { log(event); }`,
      `log(Object.assign({}, { name: "save" }, { name: ${value} }))`,
      `log(Object.assign({}, { name: ${value} }, active ? { name: "save" } : {}))`,
      `const nodes = [${value}, "save"]; if (active) { nodes.shift(); } useLog(nodes[0])`,
      `const nodes = ["save"]; nodes.push(${value}); nodes.reverse(); useLog(nodes[0])`,
      `const nodes = ["save"]; nodes.pop(); nodes.push(${value}); useLog(nodes[0])`,
      `const meta={name:query}; const first={logNode:"open",logMeta:meta}; Object.assign(meta,{name:${value}}); <Button {...first}>save</Button>`,
      `const meta={name:${value}}; const first={logNode:"open",logMeta:meta}; if (active) { Object.assign(meta,{name:"save"}); } <Button {...first}>save</Button>`,
      `const meta={name:"open"}; const first={logNode:"open",logMeta:meta}; const view=<Button {...first}>save</Button>; Object.assign(meta,{name:${value}})`,
      `const meta={name:${value}}; const first={logNode:"open",logMeta:{name:meta.name}}; Object.assign(meta,{name:"save"}); <Button {...first}>save</Button>`,
      `<Button {...{logNode:query,logMeta:undefined}} logNode={${value}}>save</Button>`,
      `const safe={logMeta:undefined}; <div><Button {...{logNode:${value},logMeta:{name:query}}} {...safe}>save</Button></div>`,
      `const safe=active ? {logMeta:undefined} : {}; <div><Button {...{logNode:"open",logMeta:{name:${value}}}} {...safe}>save</Button></div>`,
      `const safe={logMeta:{name:${value}}}; <Button {...{logNode:"open",logMeta:{name:query}}} {...safe}>save</Button>`,
      `const safe={logNode:${value}}; <Button {...{logNode:query,logMeta:undefined}} {...safe}>save</Button>`,
      `<Button {...{logNode:${value},logMeta:undefined}}>save</Button>`,
      `<Button {...{logNode:active ? props.logNode : query, logMeta:undefined}} logNode={${value}}>save</Button>`,
      `<Button {...{logNode:"open",logMeta:active?{name:query}:undefined}} logMeta={{name:${value}}}>save</Button>`,
      `function Action(){ const fields={logNode:query,logMeta:undefined}; Object.assign(fields,{logNode:${value}}); return <Button {...fields}>press</Button> }`,
      `function Action(){ const fields={logNode:"open",logMeta:{name:query}}; Object.assign(fields,{logMeta:{name:${value}}}); return <><div><Button {...fields}>press</Button></div></> }`,
      `function Action(){ const fields={name:query}; Object.assign(fields,{name:${value}}); return <Button logNode="open" {...{logMeta:fields}}>press</Button> }`,
      `function Action(){ const fields={name:${value}}; if (active) { Object.assign(fields,{name:"open"}); } return <Button logNode="open" {...{logMeta:fields}}>press</Button> }`,
      `const fields = {name:${value}}; const extra = active ? {name:"open"} : {}; Object.assign(fields, extra); log(fields)`,
      `const opts={logNode:${value},logMeta:{name:query}}; const safe={logMeta:undefined}; <Button {...opts} {...safe}>save</Button>`,
      `const opts={logNode:${value},logMeta:{name:query}}; const safe={logMeta:active?{name:"save"}:undefined}; <Button {...opts} {...safe}>save</Button>`,
      `const opts={logMeta:{name:query}}; <Button {...opts} {...props} logNode={${value}}>save</Button>`,
      `const opts={logNode:"open",logMeta:{name:${value}}}; const safe=active?{logMeta:undefined}:{}; <Button {...opts} {...safe}>save</Button>`,
      `const opts={logNode:"open",logMeta:{name:${value}}}; const safe:Partial<InteractionLogProps>={}; <Button {...opts} {...safe}>save</Button>`,
      `const opts={logNode:"open",logMeta:{name:query}}; const safe={logMeta:active?{name:${value}}:undefined}; <Button {...opts} {...safe}>save</Button>`,
      `function Actions(){ const fields={name:query}; Object.assign(fields,{name:${value}}); return <div><Button logNode="open" logMeta={fields}>press</Button></div> }`,
      `function Actions(){ const fields={name:query}; Object.assign(fields,{name:${value}}); return <><Button logNode="open" logMeta={fields}>press</Button></> }`,
      `const opts = {logNode:query,logMeta:undefined}; const safe = {logNode:${value}}; <Button {...opts} {...safe}>save</Button>`,
      `const opts = {logNode:${value},logMeta:undefined}; const safe = active ? {logNode:"save"} : {}; <Button {...opts} {...safe}>save</Button>`,
      `const opts = {logNode:"open",logMeta:{name:query}}; const safe = {logMeta:{name:${value}}}; <Button {...opts} {...safe}>save</Button>`,
      `const entries=[{name:"open"},{name:"save"}]; for(const item of entries.values()) {item.name=${value};} entries.map((item,index)=><Button key={index} logMeta={item} logNode="open">Save</Button>)`,
      `const arr = ["open"]; arr.length = 0; arr.push(${value}); useLog(arr[0])`,
      `const fields = {name:query}; fields.name=${value}; log(fields)`,
      `const fields = {name:${value}}; if (active) { fields.name="open"; } log(fields)`,
      `const entries = [{name:"open"},{name:${value}}]; entries.filter(item=>item.name).map((item,index)=><Button key={index} logMeta={item} logNode="open">Save</Button>)`,
      `const cfg={logNode:query}; <Button {...cfg} logNode={${value}} logMeta={undefined}>press</Button>`,
      `const fields = {name:query}; Object.assign(fields, {name:${value}}); const view = <Button logNode="open" logMeta={fields}>press</Button>`,
      `const fields = {name:"save"}; useLogEffect(active, fields); Object.assign(fields, {name:${value}})`,
      `const meta = {name:"save"}; const holder = [meta]; for (const item of holder.values()) {item.name = ${value};} log(meta)`,
      `const meta = {name:"save"}; const holder = [meta]; const clone = Array.from(holder); if (clone[0]) {clone[0].name = ${value};} log(meta)`,
      `const meta = {name:"save"}; for (const item of new Set([meta])) {item.name = ${value};} log(meta)`,
      `const meta = {name:"save"}; const holder = new Set([meta]); holder.forEach(item => {item.name = ${value};}); log(meta)`,
      `const meta = {name:"save"}; const alias = Object.assign(meta, {format:"svg"}); alias.name = ${value}; log(meta)`,
      `const values = [query, ${value}]; const it = values.values(); values.shift(); useLog(it.next().value)`,
      `const values = [query, ${value}]; const it = values.values(); values.shift(); const [first] = it; useLog(first)`,
      `const values = [query, ${value}]; const it = values.values(); const alias = values; alias.shift(); useLog(it.next().value)`,
      `const values = [${value}, query]; const it = values.values(); const result = it.next(); values.shift(); useLog(result.value)`,
      `const fields = {name:query}; Object.assign(fields, {name:${value}}); <Button logNode="open" logMeta={fields}>press</Button>`,
      `const fields = {name:"save"}; const view = <Button logNode="open" logMeta={fields}>press</Button>; Object.assign(fields, {name:${value}})`,
      `function Actions() { const fields = {name:query}; Object.assign(fields, {name:${value}}); return <Button logNode="open" logMeta={fields}>press</Button>; }`,
      `const settings = { nodes: [query, ${value}] }; settings.nodes.shift(); useLog(settings.nodes[0])`,
      `const settings = { it: [query, ${value}].values() }; settings.it.next(); useLog(settings.it.next().value)`,
      `const meta = {name:"save"}; const fields = [meta]; const holder = [...fields]; if (holder[0]) { holder[0].name=${value}; } log(meta)`,
      `const meta = {name:"save"}; const fields = [meta]; const holder = [{name:"other"}, ...fields]; if (holder[1]) { holder[1].name=${value}; } log(meta)`,
      `const fields = {name:"save"}; Object.assign(fields, { name: query }); Object.assign(fields, { name: ${value} }); log(fields)`,
      `const fields = {name:${value}}; log(fields); Object.assign(fields, { name: query })`,
      `const fields = {name:${value}}; log(fields); fields.name = query`,
      `const fields = {name:"save"}; fields.name = query; Object.assign(fields, { name: ${value} }); log(fields)`,
      `const fields = {name:"save"}; Object.assign(fields, { name: ${value} }); Object.assign(fields, active ? {name:"open"} : {}); log(fields)`,
      `const nodes = ["open", ${value}]; nodes.map(node => <Button logNode={node} logMeta={undefined}>press</Button>)`,
      `const meta = { name: "save" }; const choices = [meta]; const [item] = choices; if (item) { item.name = ${value}; } log(meta)`,
      `const entries = [props.logNode, ${value}]; entries.map(value => <Button logNode={value} logMeta={undefined}>press</Button>)`,
      `const entries = [{ node: props.logNode }, {node: ${value}}]; entries.map(({node}) => <Button logNode={node} logMeta={undefined}>press</Button>)`,
      `const items = [{name: ${value}}]; items.forEach(item => log(item))`,
      `const entries = [props.logNode, ${value}]; entries.forEach(item => useLog(item))`,
      `const list = ["save", ${value}]; const holder = { list }; holder.list.shift(); useLog(list[0])`,
      `const list = ["save", ${value}]; const holder = [list] as const; holder[0].shift(); useLog(list[0])`,
      `const meta = {name:"save"}; for (const entry of [meta]) { entry.name = ${value}; } log(meta)`,
      `const meta = {name:"save"}; const items = [meta]; for (const entry of items) { entry.name = ${value}; } log(meta)`,
      `const meta = {name:"save"}; [meta].forEach(entry => {entry.name = ${value}}); log(meta)`,
      `const meta = {name:"save"}; const items = [meta]; items.map(entry => { entry.name = ${value}; return entry }); log(meta)`,
      `const items = [{name: "save"}]; for (const item of items) {item.name = ${value}} log(items[0]!)`,
      `const entries = [props.logNode, ${value}]; const list = entries.map(value => value); useLog(list[1])`,
      `const nodes = [query, ${value}]; let alias = nodes; alias.shift(); useLog(nodes[0])`,
      `const nodes = ["save", "save"]; const alias = nodes; alias[1] = ${value}; nodes.shift(); useLog(nodes[0])`,
      `const nodes = ["save", "save"]; const alias = nodes; nodes.shift(); alias[0] = ${value}; useLog(nodes[0])`,
      `const it = [query, ${value}].values(); String(it.next().value); useLog(it.next().value)`,
      `const nodes = [query, ${value}]; const alias = nodes; alias.shift(); useLog(nodes[0])`,
      `const nodes = [query, ${value}]; const alias = nodes; nodes.shift(); useLog(alias[0])`,
      `const nodes = [query, ${value}]; const alias = nodes; const copy = alias; copy.reverse(); useLog(alias[0])`,
      `const it = [query, ${value}].values(); const [,] = it; const [second] = it; useLog(second)`,
      `const it = [query, ${value}].values(); it.next(); useLog(it.next().value)`,
      `const it = [query, ${value}].values(); const alias = it; const [first] = it; const { value: second } = alias.next(); useLog(second)`,
      `const it = [query, query, ${value}].values(); it.next(); const [,] = it; useLog(it.next().value)`,
      `const it = [query, ${value}].values(); const {value: first} = it.next(); const [second] = it; useLog(second)`,
      `const meta = { name: "save" }; const holder = { a: meta, b: meta }; holder.b.name = ${value}; log(meta)`,
      `const meta = { name: "save" }; const holder = { a: meta, b: meta }; holder.a.name = ${value}; log(meta)`,
      `const meta = { name: "save" }; const holder = [meta, meta] as const; holder[1].name = ${value}; log(meta)`,
      `const meta = { name: "save" }; const holder = [meta, meta] as const; holder[0].name = ${value}; log(meta)`,
      `const cfg = { name: query }; Object.assign(cfg, { name: ${value} }); log(cfg)`,
      `const cfg = { name: ${value} }; Object.assign(cfg, active ? { name: "save" } : {}); log(cfg)`,
      `const cfg = { name: ${value} }; if (active) { Object.assign(cfg, { name: "save" }); } log(cfg)`,
      `const cfg = { name: ${value} }; log(cfg); Object.assign(cfg, { name: "save" })`,
      `const cfg = { name: query }; const alias = cfg; Object.assign(alias, { name: ${value} }); log(cfg)`,
      `const cfg = { name: query }; Object.assign(cfg, { name: "save" }); cfg.name = ${value}; log(cfg)`,
    ];

    await assertUnsafeLogNames('services/exp', setup, examples('query'));
    const valid = examples('"save"').map((example) => `{ ${example}; }`);
    const errors = await fixture('services/exp')([setup, ...valid].join('\n'));
    assert.ok(!errors.includes('ermnvldmr.com/static-log-names'));
  });

  it('accepts forwarded tuple arguments and definite literal overrides', async () => {
    const errors = await fixture('services/exp')(`
      import { useLog, useLogEffect, type InteractionLogProps, type LogData } from '@ermnvldmr/ui';
      function forward(props: InteractionLogProps, data: LogData) {
        const { log } = useLog();
        const args = [props.logNode] as const;
        useLog(...args);
        log(...[data] as const);
        useLogEffect(...[true, data] as const);
        const first = { name: location.search };
        const last = { name: 'save' };
        log({ ...first, ...last });
        log(Object.assign({}, first, last));
        const nodes = ['save'];
        nodes.push(location.search);
        useLog(nodes[0]);
        const metadata = { name: location.search, format: 'svg' };
        const { name, ...rest } = metadata;
        log({ name: 'save', ...rest });
      }
    `);
    assert.ok(!errors.includes('ermnvldmr.com/static-log-names'));
  });

  it('reports the shared logging source once and keeps unrelated fields out of scope', async () => {
    await assertUnsafeLogNames(
      'services/exp',
      `
        import { useLog, type LogMeta, type LogNodeInput } from '@ermnvldmr/ui';
        const query = location.search;
      `,
      [
        'const fields = { name: query }; const entries = [fields]; const first: LogMeta[] = entries; const second: LogMeta[] = [...new Set<LogMeta>(entries)]',
        'const mixed = { node: query, text: query }; const config: { node: LogNodeInput } = mixed; useLog(config.node)',
      ]
    );
  });

  it('checks event names and overrides supplied directly, via typed values or spreads', async () => {
    await assertUnsafeLogNames(
      'services/exp',
      `
        import { Button, useLog, useLogEffect, type LogData, type LogMeta, type InteractionLogProps } from '@ermnvldmr/ui';
        import { useMemo } from 'react';
        import { logUnsafeDetached as detached } from '@ermnvldmr/render';
        const query = new URLSearchParams(location.search).get('name') ?? 'unknown';
        declare const isOpen: boolean;
        const params: Record<string, string> = Object.fromEntries(new URLSearchParams(location.search));
        const { log } = useLog();
      `,
      [
        '<Button logMeta={{name: query}} />',
        '<Button logMeta={{name: "bad/name"}} />',
        'const meta = {name: query}; <Button logMeta={meta} />',
        '<Button logMeta={{format: "png", ...params}} logNode="save" />',
        'log({name: "save-result", ...params})',
        'const fields = {format: "png", ...params}; <Button logMeta={fields} logNode="save" />',
        'log({ name: "save", ...{format: "png", ...params} })',
        'log({ name: "save", [query]: query })',
        'const meta = isOpen ? { format: "png", ...params } : { format: "png" }; <Button logMeta={meta} logNode="save" />',
        'const event = isOpen ? { name: "save", ...params } as const : { name: "none" } as const; log(event)',
        'const meta = (isOpen ? { format: "png", ...params } : {}) satisfies LogMeta; <Button logMeta={meta} logNode="save" />',
        'const fields: Record<string, string> = { name: query }; <Button logNode="save" logMeta={fields} />',
        'const props = { logNode: "save", logMeta: undefined }; props.logNode = query; <Button {...props} />',
        'const event = { name: "save" }; event.name = query; log(event)',
        'const props: InteractionLogProps = {logNode: "save", logMeta: undefined}; props.logNode = query; <Button {...props} />',
        'const meta = {name: "save"}; meta.name = query; <Button logMeta={{...meta}} />',
        '<Button {...{logNode: query}} />',
        '<Button {...{logMeta: {name: query}}} />',
        'const props = {logNode: query}; <Button {...props} />',
        'const meta: LogMeta = {name: query}; <Button logMeta={meta} />',
        'const data = {name: query}; const meta: LogMeta = data',
        'let meta: LogMeta; meta = {name: query}',
        'const meta = {name: query} satisfies LogMeta',
        'const event: LogData = {name: query}',
        'const data = {name: query}; const meta = (): LogMeta => data',
        'const external = {name: query}; const meta = useMemo((): LogMeta => isOpen ? external : { format: "png" }, []); <Button logMeta={meta} logNode="save" />',
        'const external = {name: query}; useMemo<LogMeta>(() => isOpen ? external : { format: "png" }, [])',
        'const external = {name: query}; function event(): LogData { return isOpen ? external : { name: "save" } }',
        'const data = {name: query}; function event(): LogData { return data }',
        'const props: InteractionLogProps = {logNode: query, logMeta: undefined}',
        'log({name: query})',
        'const name = query; log({name})',
        'const event = {name: query}; log(event)',
        'const event = {name: query}; log({...event})',
        'useLogEffect(true, {name: query})',
        'const event = {name: query}; useLogEffect(false, event)',
        'detached({name: query})',
        'const event = {name: query}; detached(event)',
      ]
    );
  });

  it('keeps logging records distinct from other named fields and unrelated APIs', async () => {
    const errors = await fixture('services/exp')(`
      import { Button, useLog, useLogEffect, type InteractionLogProps, type LogMeta } from '@ermnvldmr/ui';
      import { logUnsafeDetached } from '@ermnvldmr/render';
      import { useMemo } from 'react';
      const query = location.search;
      function Action(props: InteractionLogProps, retry: boolean) {
        const { log } = useLog();
        const meta: LogMeta = retry ? { name: 'retry' } : { format: 'png' };
        const attempt = { name: 'retry', format: 'png' } as const;
        useMemo((): LogMeta => retry ? attempt : { format: 'png' }, [retry]);
        const params: Record<string, string> = Object.fromEntries(new URLSearchParams(location.search));
        log({ ...params, name: 'save-result' });
        const result = retry ? { ...params, name: 'retry' } as const : { name: 'save' } as const;
        log(result);
        const selection = { name: query, logNode: 'download', logMeta: { name: 'retry' } } as const;
        const event: { name: 'retry' | 'download' } = { name: 'download' };
        event.name = retry ? 'retry' : 'download';
        log(event);
        log({ name: retry ? 'retry' : 'download', context: {name: query} });
        useLogEffect(retry, { name: 'ready', type: 'state' });
        logUnsafeDetached({ name: 'startup' });
        return <><Button {...props} /><Button {...selection} />
          <Button logNode="save" logMeta={{...params, name: 'save'}} />
          <Button logNode={props.logNode} logMeta={props.logMeta} />
          <Button logMeta={meta} logNode="download" /></>;
      }
      const other = { log: (event: { name: string }) => event.name };
      other.log({ name: query });
      function Other(props: { logMeta: { name: string }; logNode: string }) { return null; }
      const different = <Other {...{ logNode: query }} logMeta={{ name: query }} />;
    `);
    assert.ok(!errors.includes('ermnvldmr.com/static-log-names'));
  });

  it('accepts static choices, node reuse, forwarding and unrelated APIs', async () => {
    const errors = await fixture('packages/ui')(`
      import { Button, useLog as useBranch, type LogProps } from '../index';
      const token = 'download-v2.action_1';
      function Card({ logNode: input }: LogProps, ready: boolean) {
        const { logNode } = useBranch(input);
        useBranch();
        useBranch(logNode);
        useBranch(ready ? 'open' : 'close');
        return <><Button logNode={logNode} /><Button logNode={input} />
          <Button logNode={token} /><Button logNode={ready ? 'first' : 'next'} /></>;
      }
      function Wrapper(props: LogProps) { return <Card logNode={props.logNode} />; }
      function Other(props: {logNode: string}) { return null; }
      function useLog(label: string) { return label; }
      const other = <Other logNode={useLog(location.href)} />;
    `);
    assert.ok(!errors.includes('ermnvldmr.com/static-log-names'));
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
