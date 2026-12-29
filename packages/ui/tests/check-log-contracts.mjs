import assert from 'node:assert/strict';
import { resolve } from 'node:path';

import ts from 'typescript';

const children = 'children="content"';
const passive = {
  Accordion: children,
  AccordionContent: children,
  AccordionItem: 'value="entry" ' + children,
  Blockquote: children,
  'Blockquote.Citation': children,
  Breadcrumbs: children,
  'Breadcrumbs.Item': children,
  'Breadcrumbs.Separator': '',
  Container: children,
  Header: 'level={1} ' + children,
  HStack: children,
  Icon: 'icon={() => null}',
  Image: 'src="sample.png" alt="" width={2} height={1}',
  List: children,
  'List.Item': children,
  LogProvider: children,
  Paragraph: children,
  Separator: '',
  Stack: children,
  Stub: '',
  Table: '',
  TableBody: '',
  TableCaption: '',
  TableCell: '',
  TableContent: '',
  TableFooter: '',
  TableHead: '',
  TableHeader: '',
  TableRow: '',
  Text: children,
  VStack: children,
};
const controls = {
  AccordionTrigger: children,
  Button: '',
  Code: children,
  CodeBlock: children,
  Input: '',
  Link: children,
  Select: '',
  Switch: '',
  TextArea: '',
};

const aliases = {
  'Accordion.Item': 'AccordionItem',
  'Accordion.Content': 'AccordionContent',
  'Accordion.Trigger': 'AccordionTrigger',
  'Table.Body': 'TableBody',
  'Table.Caption': 'TableCaption',
  'Table.Cell': 'TableCell',
  'Table.Content': 'TableContent',
  'Table.Footer': 'TableFooter',
  'Table.Head': 'TableHead',
  'Table.Header': 'TableHeader',
  'Table.Row': 'TableRow',
};
const nonComponents = new Set([
  'AccordionContext',
  'AccordionItemContext',
  'LogContext',
  'TableContext',
  'TableRowContext',
  'SUPPORTED_LANGUAGES',
  'THEME_INIT_SCRIPT',
  'THEME_INIT_STYLES',
  'borderClasses',
  'cva',
  'getTypographyClassNames',
  'paddingClasses',
  'themeStorage',
  'useAccordionContext',
  'useAccordionItemContext',
  'useLog',
  'useLogEffect',
  'useLogger',
  'useTableContext',
  'useTableRowContext',
  'useTheme',
]);

const fixtures = { ...passive, ...controls };
const names = [...Object.keys(fixtures), ...Object.keys(aliases)];
const components = new Set(names.filter((name) => !name.includes('.')));
const members = new Set(names.filter((name) => name.includes('.')));
assert.equal(components.size, 36);
assert.equal(members.size, 15);

const statements = [
  "import * as UI from './src/index';",
  "import { TableContainer } from './src/components/Table/testing/TableContainer/TableContainer';",
  "import type { ComponentProps } from 'react';",
  'declare const node: UI.LogNode;',
  "type RequiredNode<P extends UI.LogProps> = undefined extends P['logNode'] ? false : true;",
  "type RequiredMeta<P extends UI.InteractionLogProps> = undefined extends P['logMeta'] ? true : false;",
];
const invalidLines = new Set();

function reject(statement) {
  invalidLines.add(statements.length);
  statements.push(statement);
}

function checkVariant(tag, props, interactive) {
  const jsx = (attrs) => `<${tag} ${props} ${attrs} />;`;
  const meta = interactive ? 'logMeta={undefined}' : '';
  statements.push(jsx(`logNode="name" ${meta}`), jsx(`logNode={node} ${meta}`));
  reject(jsx(meta));
  reject(jsx(`logNode={undefined} ${meta}`));
  reject(jsx(`logNode={false} ${meta}`));
  const withData = jsx('logNode="name" logMeta={{ name: "retry", format: "png" }}');
  if (interactive) {
    statements.push(withData);
    reject(jsx('logNode="name"'));
    reject(jsx('logNode="name" logMeta={{ type: "change" }}'));
    reject(jsx('logNode="name" logMeta={{ status: "failed" }}'));
  } else {
    reject(withData);
  }
}

for (const name of names) {
  const owner = aliases[name] ?? name;
  const interactive = Object.hasOwn(controls, owner);
  // Check all branches of the props union, including variants that need extra JSX attributes.
  statements.push(`true satisfies RequiredNode<ComponentProps<typeof UI.${name}>>;`);
  if (interactive) {
    statements.push(`true satisfies RequiredMeta<ComponentProps<typeof UI.${name}>>;`);
  }
  checkVariant('UI.' + name, fixtures[owner], interactive);
}
checkVariant('TableContainer', '', false);
checkVariant('UI.Image', 'src="x" alt="" width={2} ratio={2}', false);
checkVariant('UI.Image', 'src="x" alt="" height={2} ratio={2}', false);
checkVariant('UI.Button', 'href="#"', true);
checkVariant('UI.Link', 'href="#" ' + children, true);
checkVariant('UI.Container', 'href="#" ' + children, true);
checkVariant('UI.Container', 'onPress={() => {}} ' + children, true);
checkVariant('UI.Breadcrumbs.Item', 'href="#" ' + children, true);
checkVariant('UI.Breadcrumbs.Item', 'onClick={() => {}} ' + children, true);
for (const tag of [
  'UI.Text',
  'UI.Container',
  'UI.Stack',
  'UI.HStack',
  'UI.VStack',
  'UI.List',
  'UI.Breadcrumbs',
]) {
  checkVariant(tag, 'as="a" ' + children, true);
  checkVariant(tag, 'as="button" ' + children, true);
  checkVariant(tag, 'as="span" ' + children, false);
}

statements.push(
  '<UI.LogProvider logger={{ emit() {} }} logNode="page" children={null} />;',
  'const retry: UI.LogMeta = { name: "retry", details: [1, true, null] };',
  'const action: UI.LogData = { name: "download" };',
  'const operation: UI.LogData = { name: "export", type: "operation", status: "requested" };'
);
reject('<UI.LogProvider logger={{ emit() {} }} children={null} />;');
reject('<UI.LogProvider logger={{ emit() {} }} logNode={undefined} children={null} />;');
reject('<UI.LogProvider logger={{ emit() {} }} logNode={node} children={null} />;');
reject('const badName: UI.LogMeta = { name: 7 };');
reject('const badField: UI.LogMeta = { run() {} };');
reject('const noName: UI.LogData = { type: "press" };');
reject('const noStatus: UI.LogData = { name: "export", type: "operation" };');
reject('const invalidStatus: UI.LogData = { name: "export", type: "operation", status: "done" };');
reject('const actionStatus: UI.LogData = { name: "download", status: "failed" };');
reject('const pressStatus: UI.LogData = { name: "download", type: "press", status: "failed" };');

const file = resolve('log-consumer.tsx');
const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
assert.ifError(config.error);
const { options, errors } = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd());
assert.deepEqual(errors, []);
const host = ts.createCompilerHost(options);
const read = host.readFile.bind(host);
host.readFile = (name) => (name === file ? statements.join('\n') : read(name));
const program = ts.createProgram([file], options, host);
const checker = program.getTypeChecker();
const entry = program.getSourceFile(resolve('src/index.ts'));
const publicSymbols = checker.getExportsOfModule(checker.getSymbolAtLocation(entry));
const actual = new Set();
const actualMembers = new Set();

for (const symbol of publicSymbols) {
  if (checker.getTypeOnlyAliasDeclaration(symbol)) {
    continue;
  }
  const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  if (!(target.flags & ts.SymbolFlags.Value) || nonComponents.has(symbol.name)) {
    continue;
  }
  actual.add(symbol.name);
  const component = checker.getTypeOfSymbolAtLocation(symbol, entry);
  for (const prop of component.getProperties()) {
    if (!['displayName', 'propTypes', '$$typeof'].includes(prop.name)) {
      actualMembers.add(symbol.name + '.' + prop.name);
    }
  }
}
assert.deepEqual(actual, components, 'Classify every public UI value export');
assert.deepEqual(actualMembers, members, 'Classify every compound UI member');

const rejected = new Set();
for (const diagnostic of ts.getPreEmitDiagnostics(program)) {
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
  assert.equal(diagnostic.file?.fileName, file, message);
  const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
  assert.ok(invalidLines.has(line), `${statements[line]}\n${message}`);
  rejected.add(line);
}
for (const line of invalidLines) {
  assert.ok(rejected.has(line), 'Unexpectedly accepted ' + statements[line]);
}
console.log(
  `Checked ${actual.size} UI exports, ${actualMembers.size} compound members and ${rejected.size} invalid calls.`
);
