import { installConsoleErrorTracking } from '@ermnvldmr/error/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPage } from './createPage.js';
import { mountPage } from './mountPage.js';

import type { RootOptions } from 'react-dom/client';

const { render, createRoot, hydrateRoot } = vi.hoisted(() => ({
  render: vi.fn(),
  createRoot: vi.fn<(container: Element, options?: RootOptions) => void>(),
  hydrateRoot: vi.fn<(container: Element, node: unknown, options?: RootOptions) => void>(),
}));

vi.mock('react-dom/client', () => ({
  createRoot: (container: Element, options?: RootOptions) => {
    createRoot(container, options);
    return { render };
  },
  hydrateRoot,
}));

const send = vi.fn();
const Page = () => null;

describe('lib/core/rootReporting', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    document.body.innerHTML = '<div id="root"></div>';
    vi.stubGlobal('umami', { captureException: send });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    installConsoleErrorTracking()();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    document.body.replaceChildren();
  });

  it.each(['csr', 'hydrate', 'fallback'])(
    'reports both production callbacks for %s',
    async (path) => {
      const local = console.error;
      if (path === 'hydrate') {
        document.body.innerHTML = '<div id="root">Existing</div>';
      }
      if (path === 'csr') {
        mountPage(Page);
      } else {
        createPage(Page);
      }

      await vi.waitFor(() =>
        expect(path === 'hydrate' ? hydrateRoot : createRoot).toHaveBeenCalledOnce()
      );
      const options =
        path === 'hydrate' ? hydrateRoot.mock.calls[0]?.[2] : createRoot.mock.calls[0]?.[1];
      const error = new Error('test');
      options?.onCaughtError?.(error, { componentStack: 'Page' });
      options?.onRecoverableError?.(error, { componentStack: 'Page' });
      expect(local).toHaveBeenCalledTimes(2);
      expect(send).toHaveBeenCalledTimes(2);
      for (const [index, phase] of ['caught', 'recoverable'].entries()) {
        expect(local).toHaveBeenNthCalledWith(index + 1, `[React] ${phase} error:`, error, 'Page');
        expect(send.mock.calls[index]?.[0]).toBe(error);
        expect(send.mock.calls[index]?.[1]).toMatchObject({ tags: { source: 'react', phase } });
      }
      expect(options?.onUncaughtError).toBeUndefined();
    }
  );

  it.each(['default', 'locked', 'opted-out', 'development'])(
    'logs startup once and reports production failures with %s console settings',
    async (mode) => {
      const local = { error: vi.fn(), warn: vi.fn() };
      vi.stubGlobal('console', mode === 'locked' ? Object.freeze(local) : { ...local });
      if (mode === 'development') {
        vi.stubEnv('NODE_ENV', 'development');
      }
      if (mode === 'opted-out') {
        installConsoleErrorTracking({ error: false });
      }
      const error = new Error('startup');
      render.mockImplementationOnce(() => {
        throw error;
      });
      createPage(Page);
      await vi.waitFor(() => expect(local.error).toHaveBeenCalledOnce());
      expect(local.error).toHaveBeenCalledWith('[createPage] Client hydration failed:', error);
      if (mode === 'development') {
        expect(send).not.toHaveBeenCalled();
        return;
      }
      expect(send).toHaveBeenCalledOnce();
      expect(send.mock.calls[0]?.[0]).toBe(error);
    }
  );

  it('keeps native development diagnostics', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const original = console.error;
    mountPage(Page);
    createPage(Page);
    await vi.waitFor(() => expect(createRoot).toHaveBeenCalledTimes(2));
    expect(createRoot.mock.calls.every(([, options]) => options === undefined)).toBe(true);
    expect(console.error).toBe(original);
  });

  it('skips missing SSG roots and server rendering', () => {
    document.body.replaceChildren();
    createPage(Page);
    vi.stubGlobal('window', undefined);
    expect(() => createPage(Page)).not.toThrow();
    vi.unstubAllGlobals();
    expect(createRoot).not.toHaveBeenCalled();
    expect(hydrateRoot).not.toHaveBeenCalled();
  });
});
