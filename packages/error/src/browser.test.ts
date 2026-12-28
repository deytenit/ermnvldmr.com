import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { captureException, captureReactException, installConsoleErrorTracking } from './browser.js';

import { InvariantError } from './index.js';

const script = readFileSync(new URL('../umami.js', import.meta.url), 'utf8');
const output = { error: vi.fn(), warn: vi.fn() };
const send = vi.fn<(error: Error, context: Record<string, unknown>) => unknown>();
let cleanup: (() => void) | undefined;

const captured = (index: number) => {
  const call = send.mock.calls[index];
  if (!call) {
    throw new Error(`Missing captureException call ${index + 1}`);
  }
  return call;
};

const tracker = () => {
  const config = {
    domains: 'example.com',
    errors: false,
    beforeSend: (type: string, payload: Record<string, unknown>) => payload,
  };
  const page = { umamiConfig: config };
  runInNewContext(script, { window: page });
  return page.umamiConfig;
};

describe('browser', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubGlobal('console', { ...output });
    vi.stubGlobal('window', { umami: { captureException: send } });
  });

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it('enables errors with the hook, preserves other configuration and passes events through', () => {
    const config = tracker();
    expect(config.errors).toBe(true);
    expect(config.domains).toBe('example.com');
    const event = { name: 'click' };
    expect(config.beforeSend('event', event)).toBe(event);
    expect(config.beforeSend('identify', event)).toBe(event);
  });

  it.each(['TypeError', 'Error', '/orders/123', 'User42Error', 'a'.repeat(201), 'ConsoleWarning'])(
    'normalizes automatic reports for %s and preserves tracker context',
    (name) => {
      const payload = {
        name,
        handled: false,
        message: ' ',
        cause: 'private',
        metadata: { id: 1 },
        tags: { source: 'console', level: 'warn', phase: 'caught' },
        fingerprint: ['bad'],
        eventId: 'original',
        release: '1',
        environment: 'prod',
        url: '/page',
        timestamp: 123,
      };
      expect(tracker().beforeSend('error', payload)).toEqual({
        name: name === 'TypeError' ? name : 'Error',
        handled: false,
        message: 'Non-Error exception',
        stack: '',
        tags: { source: 'browser', level: 'error' },
        eventId: 'original',
        release: '1',
        environment: 'prod',
        url: '/page',
        timestamp: 123,
      });
    }
  );

  it('keeps identity and stacks and limits manual tags without exposing local context', () => {
    const error = new InvariantError('Missing root', {
      cause: 'secret',
      metadata: { invariant: 'local-only' },
    });
    const tags = Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['tag' + i, 'value']));
    const options = {
      tags,
      environment: 'prod',
      release: '2',
      fingerprint: ['bad'],
      name: 'OtherError',
    };
    Object.assign(tags, { source: 'react', phase: 'caught', level: 'warn' });
    captureException(error, options);
    captureException(error);
    expect(captured(0)[0]).toBe(error);
    expect(captured(1)[0]).toBe(error);
    const context = captured(0)[1];
    expect(context.tags).toBeInstanceOf(Object);
    expect(context).toEqual({ tags: context.tags, environment: 'prod', release: '2' });
    const report = tracker().beforeSend('error', {
      name: error.name,
      message: error.message,
      stack: error.stack,
      handled: true,
      ...context,
    });
    expect(report).toMatchObject({
      name: 'InvariantError',
      message: 'Missing root',
      stack: error.stack,
      handled: true,
      tags: { source: 'manual', level: 'error' },
    });
    expect(Object.keys(report.tags ?? {})).toHaveLength(20);
    expect(JSON.stringify(report)).not.toMatch(/secret|local-only|phase/);
  });

  it.each(['caught', 'recoverable'] as const)('reports React phase %s', (phase) => {
    captureReactException(new TypeError('invalid'), phase);
    expect(output.error).not.toHaveBeenCalled();
    const [error, context] = captured(0);
    expect(
      tracker().beforeSend('error', { name: error.name, handled: true, ...context })
    ).toMatchObject({
      name: 'TypeError',
      tags: { source: 'react', level: 'error', phase },
    });
  });

  it.each(['missing', 'throwing'])('keeps React diagnostics with a %s tracker', (mode) => {
    cleanup = installConsoleErrorTracking();
    if (mode === 'missing') {
      vi.stubGlobal('window', {});
    } else {
      send.mockImplementationOnce(() => {
        throw new Error('offline');
      });
    }

    const error = new Error('render failed');
    captureReactException(error, 'caught', {});
    expect(output.error).toHaveBeenCalledOnce();
    expect(output.error).toHaveBeenCalledWith('[React] caught error:', error);
    expect(send).toHaveBeenCalledTimes(mode === 'missing' ? 0 : 1);
  });

  it('preserves both console methods and forwards only primitives or the original error', () => {
    cleanup = installConsoleErrorTracking();
    const privateData = { toJSON: vi.fn(() => 'secret') };
    const error = new TypeError('oops');
    console.warn('status', 404, privateData);
    console.error('details', privateData, error);
    console.error('x'.repeat(1000));
    expect(output.warn.mock.contexts[0]).toBe(console);
    expect(output.warn).toHaveBeenCalledWith('status', 404, privateData);
    expect(output.error).toHaveBeenCalledWith('details', privateData, error);
    expect(privateData.toJSON).not.toHaveBeenCalled();
    const [warning, context] = captured(0);
    expect(
      tracker().beforeSend('error', {
        name: warning.name,
        message: warning.message,
        stack: warning.stack,
        ...context,
        handled: true,
      })
    ).toMatchObject({
      name: 'ConsoleWarning',
      stack: '',
      message: 'status 404 [object]',
      tags: { source: 'console', level: 'warn' },
    });
    expect(captured(1)[0]).toBe(error);
    expect(captured(1)[1].tags).toEqual({ source: 'console', level: 'error' });
    expect(captured(2)[0].name).toBe('ConsoleError');
    expect(captured(2)[0].message.length).toBeLessThanOrEqual(500);
  });

  it('isolates recursive, throwing, rejected and missing trackers', async () => {
    cleanup = installConsoleErrorTracking();
    send
      .mockImplementationOnce(() => {
        console.error('internal');
        throw new Error('offline');
      })
      .mockRejectedValueOnce(new Error('offline'));
    console.warn('test');
    console.error('again');
    await Promise.resolve();
    vi.stubGlobal('window', {});
    captureException('lost');
    expect(send).toHaveBeenCalledTimes(2);
    expect(output.error).toHaveBeenCalledTimes(2);
  });

  it('respects opt-outs, repeat installs, later wrappers and stale cleanup', () => {
    const first = installConsoleErrorTracking({ warn: false });
    expect(installConsoleErrorTracking()).toBe(first);
    expect(console.warn).toBe(output.warn);
    const wrapper = vi.fn(console.error);
    console.error = wrapper;
    first();
    expect(console.error).toBe(wrapper);
    cleanup = installConsoleErrorTracking({ error: false });
    first();
    console.error('disabled');
    console.warn('enabled');
    expect(send).toHaveBeenCalledTimes(1);
    expect(output.error).toHaveBeenCalledTimes(1);
    cleanup();
    expect(console.warn).toBe(output.warn);
  });

  it('leaves development and server consoles alone', () => {
    vi.stubEnv('NODE_ENV', 'development');
    installConsoleErrorTracking()();
    expect(console.error).toBe(output.error);
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubGlobal('window', undefined);
    cleanup = installConsoleErrorTracking();
    expect(console.warn).toBe(output.warn);
    captureException('lost');
    expect(send).not.toHaveBeenCalled();
  });

  it.each(['development', 'production'])('respects %s without a browser process global', (mode) => {
    const source = readFileSync(new URL('./browser.ts', import.meta.url), 'utf8');
    const { outputText } = ts.transpileModule(
      source.split('process.env.NODE_ENV').join(JSON.stringify(mode)),
      {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
      }
    );
    const browserConsole = { ...output };
    runInNewContext(outputText + '\nexports.installConsoleErrorTracking({ warn: false });', {
      window: {},
      console: browserConsole,
      exports: {},
      require: () => ({}),
    });
    expect(browserConsole.error !== output.error).toBe(mode === 'production');
    expect(browserConsole.warn).toBe(output.warn);
  });

  it('preserves an error from a different window across every reporting path', () => {
    const error: unknown = runInNewContext('new TypeError("frame failure")');
    cleanup = installConsoleErrorTracking();
    captureException(error);
    captureException(error);
    captureReactException(error, 'caught');
    console.warn('frame', error);
    expect(send).toHaveBeenCalledTimes(4);
    for (const [reported] of send.mock.calls) {
      expect(reported).toBe(error);
      expect(reported.stack).toContain('TypeError: frame failure');
    }
  });

  it('skips locked methods and leaves the rest of the console usable', () => {
    Object.defineProperty(console, 'warn', { writable: false });
    cleanup = installConsoleErrorTracking();
    console.warn('local');
    console.error('forwarded');
    expect(output.warn).toHaveBeenCalledWith('local');
    expect(send).toHaveBeenCalledOnce();
    cleanup();
    expect(console.error).toBe(output.error);
    Object.freeze(console);
    cleanup = installConsoleErrorTracking();
    expect(cleanup).not.toThrow();
  });
});
