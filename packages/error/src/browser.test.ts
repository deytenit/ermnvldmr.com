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

const storage = { getItem: vi.fn<(key: string) => string | null>(() => null) };
const tracker = (localStorage: Pick<Storage, 'getItem'> = storage) => {
  const config = {
    domains: 'example.com',
    errors: false,
    beforeSend: (type: string, payload: Record<string, unknown>) => payload,
  };
  const page = {
    umamiConfig: config,
    localStorage,
    location: { origin: 'https://exp.ermnvldmr.com' },
  };
  runInNewContext(script, { window: page, URL });
  return page.umamiConfig;
};

describe('browser', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubGlobal('console', { ...output });
    vi.stubGlobal('window', {
      navigator: {},
      document: { documentElement: { hasAttribute: () => false } },
      localStorage: storage,
      umami: { captureException: send },
    });
  });

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it('keeps only the public page section, coarse context and hourly salt', () => {
    const config = tracker();
    expect(config.errors).toBe(true);
    expect(config.domains).toBe('example.com');
    const page = config.beforeSend('event', {
      website: 'site',
      url: 'https://exp.ermnvldmr.com/qriosity?href=secret#secret',
      id: 'secret',
      title: 'secret',
      referrer: 'https://private.example/',
      screen: '393x855',
      language: 'ru-RU',
      data: { text: 'secret' },
      salt: '2026-12-28T13',
    });
    expect(page).toEqual({
      website: 'site',
      url: '/qriosity',
      screen: '0-599',
      language: 'ru',
      salt: '2026-12-28T13',
    });
  });

  it('permits only known event names and locale targets', () => {
    const { beforeSend } = tracker();
    expect(beforeSend('event', { name: 'theme-toggle', data: { input: 'secret' } })).toEqual({
      name: 'theme-toggle',
      url: '/',
    });
    expect(
      beforeSend('event', { name: 'locale-switch', data: { target: 'en', input: 'secret' } })
    ).toEqual({ name: 'locale-switch', url: '/', data: { target: 'en' } });
    expect(beforeSend('event', { name: 'locale-switch', data: { target: 'secret' } })).toEqual({
      name: 'locale-switch',
      url: '/',
    });
    expect(beforeSend('event', { name: 'secret' })).toBeNull();
    expect(beforeSend('identify', { id: 'secret' })).toBeNull();
    expect(beforeSend('replay', { data: 'secret' })).toBeNull();
  });

  it('limits performance measurements and preserves rotation on all reports', () => {
    const { beforeSend } = tracker();
    const salt = '2026-12-28T13';
    expect(
      beforeSend('performance', {
        salt,
        url: '/ru/apex/secret',
        lcp: 123,
        cls: 0.2,
        inp: 45,
        ttfb: 2,
        fcp: 46,
        duration: 567,
        extra: 'secret',
        screen: '1366x768',
      })
    ).toEqual({
      salt,
      url: '/ru/apex',
      lcp: 123,
      cls: 0.2,
      inp: 45,
      ttfb: 2,
      fcp: 46,
      screen: '1200+',
    });
    expect(beforeSend('performance', { lcp: -1, inp: Infinity, cls: 101, ttfb: 90000 })).toBeNull();
    expect(beforeSend('error', { salt })).toMatchObject({ salt });
    expect(
      beforeSend('event', {
        salt: 'secret',
        url: 'https://other.invalid/private',
        language: 'secret',
      })
    ).toEqual({ url: '/' });
  });

  it.each(['event', 'identify', 'performance', 'error'])(
    'blocks %s when opted out or storage is inaccessible',
    (type) => {
      const optedOut = tracker({ getItem: (key) => (key === 'umami.disabled' ? '1' : null) });
      const unavailable = tracker({
        getItem: () => {
          throw new Error('Storage disabled');
        },
      });
      expect(optedOut.beforeSend(type, {})).toBeNull();
      expect(unavailable.beforeSend(type, {})).toBeNull();
    }
  );

  it.each(['TypeError', 'Error', '/orders/123', 'PrivateNameError', 'ConsoleWarning'])(
    'serializes only safe automatic report fields for %s',
    (name) => {
      const payload = {
        name,
        handled: false,
        message: 'Entered text, https://example.com/orders/123?email=user@example.com#private',
        stack: 'Error: private\n    at private (https://example.com/static/js/index.js:2:3)',
        cause: 'private',
        metadata: { id: 1 },
        tags: { source: 'console', level: 'warn', phase: 'caught', user: 'private' },
        fingerprint: ['private'],
        release: 'private',
        environment: 'private',
        url: '/orders/123?private#private',
        id: 'private',
        salt: 'private',
        extra: { toJSON: () => 'private' },
      };
      const report = tracker().beforeSend('error', payload);
      expect(JSON.parse(JSON.stringify(report))).toEqual({
        name: name === 'TypeError' ? name : 'Error',
        handled: false,
        message: 'Unhandled exception',
        stack: '',
        tags: { source: 'browser', level: 'error' },
        url: '/',
      });
    }
  );

  it('keeps bounded same-origin bundle locations without function names, paths or hashes', () => {
    const stack = [
      'TypeError: form value',
      '    at private (https://exp.ermnvldmr.com/desktop/static/js/anchorer.abcde123.js:2:321)',
      'private@https://exp.ermnvldmr.com/mobile/static/js/lib-react.abcde123.js:3:42',
      '    at /en/desktop/static/js/async/1234.abcdef12.js:1:12345',
      '    at https://exp.ermnvldmr.com/private/index.js:4:5',
      '    at /static/js/private.abcde123.js:3:5',
      '    at /static/js/index.abcde123.js?input=private:1:2',
      '    at /static/js/index.abcde123.js:1:123456789012',
      '    at private (file:///private.js:1:2)',
    ].join('\n');
    const config = tracker();
    const report = config.beforeSend('error', { stack, url: '/anchorer?input=private#private' });
    expect(report.url).toBe('/anchorer');
    expect(report.stack).toBe('at /anchorer.js:2:321\nat /lib-react.js:3:42\nat /chunk.js:1:12345');
    const repeated = config.beforeSend('error', { stack: stack.repeat(20) });
    expect(String(repeated.stack).split('\n')).toHaveLength(10);
  });

  it('honors an existing asynchronous hook and removes any extra fields it returns', async () => {
    const previous = vi.fn((_type: string, payload: object) =>
      Promise.resolve({ ...payload, id: 'private' })
    );
    const page = { umamiConfig: { beforeSend: previous }, localStorage: storage };
    runInNewContext(script, { window: page, URL });
    const report = await page.umamiConfig.beforeSend('error', { name: 'RangeError' });
    expect(previous).toHaveBeenCalledOnce();
    expect(report).toMatchObject({ name: 'RangeError' });
    expect(JSON.stringify(report)).not.toContain('private');
  });

  it('rechecks opt-out after an asynchronous hook and respects browser DNT', async () => {
    const previous = vi.fn((_type: string, payload: object) => Promise.resolve(payload));
    const page = {
      umamiConfig: { beforeSend: previous },
      localStorage: storage,
      navigator: { doNotTrack: '0' },
    };
    runInNewContext(script, { window: page, URL });
    const pending = page.umamiConfig.beforeSend('error', { name: 'Error' });
    storage.getItem.mockReturnValueOnce('1');
    expect(await pending).toBeNull();
    page.navigator.doNotTrack = '1';
    expect(page.umamiConfig.beforeSend('event', {})).toBeNull();
    expect(previous).toHaveBeenCalledOnce();
  });

  it('drops buffered timings across preference changes until the next document', () => {
    const events = new EventTarget();
    const page = {
      umamiConfig: { beforeSend: (_type: string, payload: object) => payload },
      location: { hostname: 'example.com' },
      localStorage: storage,
      addEventListener: events.addEventListener.bind(events),
    };
    runInNewContext(script, { window: page, URL });
    const { beforeSend } = page.umamiConfig;
    events.dispatchEvent(Object.assign(new Event('storage'), { key: 'theme' }));
    expect(beforeSend('performance', { ttfb: 45 })).toMatchObject({ ttfb: 45 });
    for (const newValue of ['1', null]) {
      storage.getItem.mockReturnValue(newValue);
      events.dispatchEvent(
        Object.assign(new Event('storage'), { key: 'umami.disabled', newValue })
      );
    }
    expect(beforeSend('performance', { inp: 456 })).toBeNull();
    expect(beforeSend('event', { name: 'theme-toggle' })).toMatchObject({ name: 'theme-toggle' });
    expect(tracker().beforeSend('performance', { inp: 25 })).toMatchObject({ inp: 25 });
  });

  it('discards document timings when reporting was disabled on initial load', () => {
    storage.getItem.mockReturnValueOnce('1');
    const { beforeSend } = tracker();
    expect(beforeSend('performance', { lcp: 100 })).toBeNull();
    expect(beforeSend('error', { name: 'TypeError' })).toMatchObject({ name: 'TypeError' });
  });

  it('blocks automatic reports and console forwarding when opt-out cannot be saved', () => {
    cleanup = installConsoleErrorTracking();
    const page = {
      document: window.document,
      umamiConfig: { beforeSend: (_type: string, payload: object) => payload },
      localStorage: storage,
    };
    runInNewContext(script, { window: page, URL });
    vi.spyOn(window.document.documentElement, 'hasAttribute').mockImplementation(
      (attribute) => attribute === 'data-telemetry-disabled'
    );
    console.error('Failed to write the preference');
    expect(output.error).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
    const { beforeSend } = page.umamiConfig;
    expect(beforeSend('event', { name: 'theme-toggle' })).toBeNull();
    expect(beforeSend('performance', { lcp: 100 })).toBeNull();
    expect(beforeSend('error', { name: 'TypeError' })).toBeNull();
  });

  it('checks the current Do Not Track signal before retrying an error', async () => {
    const post = vi.fn<typeof fetch>(() => Promise.resolve(new Response('{}')));
    const page = {
      umamiConfig: {
        websiteId: 'site',
        hostUrl: '/trace',
        beforeSend: (_type: string, payload: object) => payload,
      },
      navigator: { doNotTrack: '0' },
      localStorage: storage,
      fetch: post,
    };
    runInNewContext(script, { window: page, URL, Response });
    const data = page.umamiConfig.beforeSend('error', { eventId: 'retry' });
    const body = JSON.stringify({
      type: 'error',
      payload: { ...data, website: 'site', eventId: 'retry' },
    });
    await page.fetch('/trace/api/send', { body });
    page.navigator.doNotTrack = '1';
    expect((await page.fetch('/trace/api/send', { body })).status).toBe(403);
    expect(post).toHaveBeenCalledOnce();
    await page.fetch('/application', { body });
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('revokes queued and retrying Umami error bodies across a quick opt-out and opt-in', async () => {
    const post = vi.fn<typeof fetch>(() => Promise.resolve(new Response('{}')));
    const events = new EventTarget();
    const page = {
      umamiConfig: {
        websiteId: 'site',
        hostUrl: '/trace',
        beforeSend: (_type: string, payload: object) => payload,
      },
      localStorage: storage,
      addEventListener: events.addEventListener.bind(events),
      fetch: post,
    };
    runInNewContext(script, { window: page, URL, Response });
    const envelope = (eventId: string) => {
      const fields = { name: 'TypeError', eventId };
      const data = page.umamiConfig.beforeSend('error', fields);
      return {
        method: 'POST',
        body: JSON.stringify({ type: 'error', payload: { ...data, website: 'site', eventId } }),
      };
    };
    const endpoint = '/trace/api/send';
    const retry = envelope('first');
    const queued = envelope('queued');
    await page.fetch(endpoint, retry);
    for (const newValue of ['1', null]) {
      events.dispatchEvent(
        Object.assign(new Event('storage'), { key: 'umami.disabled', newValue })
      );
    }
    expect((await page.fetch(endpoint, retry)).status).toBe(403);
    expect((await page.fetch(endpoint, queued)).status).toBe(403);
    expect(post).toHaveBeenCalledOnce();
    await page.fetch(endpoint, envelope('current'));
    await page.fetch('/application', retry);
    await page.fetch(endpoint, {
      body: JSON.stringify({ type: 'event', payload: { website: 'site' } }),
    });
    expect(post).toHaveBeenCalledTimes(4);
  });

  it('honors a named hook that cancels collection', () => {
    const page = {
      umamiConfig: { beforeSend: 'cancel' },
      cancel: () => null,
      localStorage: storage,
    };
    runInNewContext(script, { window: page, URL });
    const { beforeSend } = page.umamiConfig;
    expect(
      typeof beforeSend === 'function' && Reflect.apply(beforeSend, page, ['error', {}])
    ).toBeNull();
  });

  it('keeps manual error identity locally and discards free-form reporting options', () => {
    const error = new InvariantError('Missing private root', {
      cause: 'secret',
      metadata: { invariant: 'local-only' },
    });
    const options = { tags: { feature: 'private' }, environment: 'private', release: 'private' };
    captureException(error, options);
    captureException(error);
    expect(captured(0)[0]).toBe(error);
    expect(captured(1)[0]).toBe(error);
    const context = captured(0)[1];
    expect(context).toEqual({ tags: { source: 'manual', level: 'error' } });
    const report = tracker().beforeSend('error', {
      name: error.name,
      message: error.message,
      stack: error.stack,
      handled: true,
      url: '/ru/articles/private',
      ...context,
    });
    expect(report).toEqual({
      name: 'InvariantError',
      message: 'Handled exception',
      stack: '',
      handled: true,
      tags: { source: 'manual', level: 'error' },
      url: '/ru/articles',
    });
    expect(error.message).toBe('Missing private root');
    expect(error.metadata.invariant).toBe('local-only');
    expect(error.cause).toBe('secret');
  });

  it('does not forward a thrown string or rejection object', () => {
    captureException('private input');
    captureException({ message: 'private input', toJSON: () => 'private' });
    for (const [report] of send.mock.calls) {
      expect(report.message).toBe('Handled exception');
      expect(report.stack).toBe('');
    }
    expect(send).toHaveBeenCalledTimes(2);
  });

  it.each(['caught', 'recoverable'] as const)('reports React phase %s', (phase) => {
    const failure = new TypeError('private');
    captureReactException(failure, phase, { componentStack: 'private component' });
    expect(output.error).toHaveBeenCalledWith(
      `[React] ${phase} error:`,
      failure,
      'private component'
    );
    const [error, context] = captured(0);
    expect(
      tracker().beforeSend('error', {
        name: error.name,
        message: error.message,
        handled: true,
        ...context,
      })
    ).toMatchObject({
      name: 'TypeError',
      message: 'React exception',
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

  it('preserves local console arguments while reporting only summaries and safe tags', () => {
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
      message: 'Console warning',
      tags: { source: 'console', level: 'warn' },
    });
    expect(captured(1)[0]).toBe(error);
    expect(captured(1)[1].tags).toEqual({ source: 'console', level: 'error' });
    expect(captured(2)[0].name).toBe('ConsoleError');
    expect(captured(2)[0].message).toBe('Console error');
    expect(warning.message).toBe('Console warning');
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
