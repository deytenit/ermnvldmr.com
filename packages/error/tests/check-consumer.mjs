import assert from 'node:assert/strict';
import { resolve } from 'node:path';

import ts from 'typescript';

const file = resolve('consumer.ts');
const valid = `
import { BaseError, InvalidArgumentError, InvariantError, isError } from '@ermnvldmr/error';
import { captureException } from '@ermnvldmr/error/browser';

import { useErrorEffect } from '@ermnvldmr/error/react';
interface Entry { kind: 'A' | 'B' }
interface PageMetadata {
  entries: readonly Entry[];
  page: string;
  phase: 'mount' | 'hydrate';
}

class PageError extends BaseError.named('PageError')<PageMetadata> {}
const error = new PageError('Failed', {
  cause: undefined,
  metadata: { page: 'home', phase: 'mount', entries: [{ kind: 'A' }] },
});
const name: 'PageError' = error.name;
const cause: unknown = error.cause;
const phase: 'mount' | 'hydrate' = error.metadata.phase;
declare const caught: unknown;
const RequestError = BaseError.named('RequestError');
if (RequestError.is(caught)) {
  const name: 'RequestError' = caught.name;
  const message: string = caught.message;
}
if (PageError.is(caught)) {
  const phase: 'mount' | 'hydrate' = caught.metadata.phase;
  const name: 'PageError' = caught.name;
}
if (InvalidArgumentError.is(caught)) {
  const argument: string = caught.metadata.argument;
}
if (BaseError.is(caught)) {
  const base: BaseError = caught;
}
if (isError(caught)) {
  const native: Error = caught;
}
useErrorEffect(true, () => error);
captureException(error, { tags: { feature: 'page' } });
`;

const invalid = [
  'useErrorEffect(true, () => new Error());',
  'useErrorEffect(false, error);',
  'if (RequestError.is(caught)) { caught.notReal.xyz; }',
  'if (RequestError.is(caught)) { caught.metadata.page; }',
  'if (PageError.is(caught)) { caught.metadata.invariant; }',
  'if (InvariantError.is(caught)) { caught.metadata.page; }',
  "if (PageError.is(caught)) { caught.metadata.page = 'other'; }",
  "new PageError('Missing metadata');",
  "new PageError('Invalid phase', { metadata: { page: 'home', phase: 'other', entries: [] } });",
  "new InvalidArgumentError('Bad argument', { metadata: { argument: 'page' } });",
  "new InvariantError('Invalid', { metadata: { invariant: 'ok' }, name: 'OtherError' });",
  "error.name = 'OtherError';",
  "error.metadata.phase = 'hydrate';",
  "class BroadError extends BaseError.named('BroadError')<object> {}",
  "class BroadFieldError extends BaseError.named('BroadFieldError')<{ value: object }> {}",
  "class CallableError extends BaseError.named('CallableError')<() => void> {}",
  "class ListError extends BaseError.named('ListError')<string[]> {}",
  "class NestedError extends BaseError.named('NestedError')<{ entries: { get: () => void }[] }> {}",
  "class BadError extends BaseError.named('BadError')<{ value: Date }> {}",
  "captureException(error, { fingerprint: ['bad'] });",
  "captureException(error, { tags: { source: 'browser' } });",
  "captureException(error, { tags: { level: 'warn' } });",
];

const options = {
  strict: true,
  noEmit: true,
  types: [],
  lib: ['lib.es2020.d.ts', 'lib.dom.d.ts'],
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
};
const host = ts.createCompilerHost(options);
const read = host.readFile.bind(host);
host.readFile = (name) => (name === file ? valid + invalid.join('\n') : read(name));

const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([file], options, host));
const rejected = new Set(
  diagnostics.map((diagnostic) => {
    assert.equal(
      diagnostic.file?.fileName,
      file,
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
    );
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    const statement = diagnostic.file.text.split('\n')[line];
    assert.ok(invalid.includes(statement), statement);
    return statement;
  })
);
assert.deepEqual(rejected, new Set(invalid));
