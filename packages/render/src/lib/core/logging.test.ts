import { afterEach, describe, expect, it, vi } from 'vitest';

import { logUnsafeDetached, pageLogger, subscribePageLogs } from '../../index.js';

import type { LogRecord } from '@ermnvldmr/stl';

const cleanups: (() => void)[] = [];

describe('lib/core/logging', () => {
  afterEach(() => {
    for (const unsubscribe of cleanups.splice(0)) {
      unsubscribe();
    }
    localStorage.clear();
    document.documentElement.removeAttribute('data-telemetry-disabled');
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('snapshots detached calls with no tree or tracker and isolates failing listeners', () => {
    const listener = vi.fn<(record: LogRecord) => void>();
    cleanups.push(
      subscribePageLogs(() => {
        throw new Error('observer');
      }),
      subscribePageLogs(listener)
    );
    const sizes = [4];
    logUnsafeDetached({ name: 'startup', sizes });
    sizes.push(9);
    expect(listener).toHaveBeenCalledWith({
      source: 'detached',
      node: null,
      data: { name: 'startup', type: 'action', sizes: [4] },
    });
    logUnsafeDetached({ name: 'invalid name' });
    logUnsafeDetached({ name: 'invalid', duration: Number.NaN });
    expect(listener).toHaveBeenCalledOnce();
  });

  it('keeps new events local even when their names match a legacy action', async () => {
    const track = vi.fn();
    vi.stubGlobal('umami', { track });
    const listener = vi.fn();
    cleanups.push(subscribePageLogs(listener));
    const data = { name: 'theme-toggle', private: 'secret' };
    logUnsafeDetached(data);
    await pageLogger.emit({
      source: 'interaction',
      node: { name: 'toggle', path: 'toggle', parent: null },
      data,
    });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(track).not.toHaveBeenCalled();
    pageLogger.legacy?.('unknown', data);
    pageLogger.legacy?.('theme-toggle', data);
    expect(track.mock.calls).toEqual([['theme-toggle', undefined]]);
  });

  it('blocks local and legacy delivery for opted-out, DNT and server callers', () => {
    const track = vi.fn();
    const listener = vi.fn();
    cleanups.push(subscribePageLogs(listener));
    vi.stubGlobal('umami', { track });
    localStorage.setItem('umami.disabled', '1');
    logUnsafeDetached({ name: 'startup' });
    pageLogger.legacy?.('theme-toggle');
    localStorage.clear();
    document.documentElement.setAttribute('data-telemetry-disabled', '');
    logUnsafeDetached({ name: 'startup' });
    pageLogger.legacy?.('theme-toggle');
    document.documentElement.removeAttribute('data-telemetry-disabled');
    vi.stubGlobal('doNotTrack', 'yes');
    logUnsafeDetached({ name: 'startup' });
    pageLogger.legacy?.('theme-toggle');
    vi.stubGlobal('window', undefined);
    logUnsafeDetached({ name: 'startup' });
    vi.unstubAllGlobals();
    expect(listener).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it('invalidates captured versions on opt-out, opt-in and navigation only while subscribed', () => {
    const changed = vi.fn();
    const unsubscribe = pageLogger.subscribe?.(changed);
    const start = pageLogger.getVersion?.();
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
    expect(changed).not.toHaveBeenCalled();
    for (const newValue of ['1', null]) {
      window.dispatchEvent(new StorageEvent('storage', { key: 'umami.disabled', newValue }));
    }
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(pageLogger.getVersion?.()).not.toBe(start);
    unsubscribe?.();
    window.dispatchEvent(new Event('pagehide'));
    expect(changed).toHaveBeenCalledTimes(4);
  });

  it('survives initial pageshow and query edits and expires on every pathname change', () => {
    const replace = window.history.replaceState.bind(window.history);
    const changed = vi.fn();
    const unsubscribe = pageLogger.subscribe?.(changed);
    const version = pageLogger.getVersion?.();
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    window.history.replaceState(null, '', '/?href=sample#fragment');
    window.history.pushState(null, '', '/#other');
    window.dispatchEvent(new Event('popstate'));
    expect(pageLogger.getVersion?.()).toBe(version);
    expect(changed).not.toHaveBeenCalled();
    window.history.pushState(null, '', '/other');
    expect(pageLogger.getVersion?.()).not.toBe(version);
    window.history.replaceState(null, '', '/third');
    replace(null, '', '/previous');
    window.dispatchEvent(new Event('popstate'));
    expect(changed).toHaveBeenCalledTimes(3);
    unsubscribe?.();
    window.history.pushState(null, '', '/unobserved');
    window.history.replaceState(null, '', '/');
    expect(changed).toHaveBeenCalledTimes(3);
    expect(pageLogger.getVersion?.()).toBe((version ?? 0) + 3);
  });
});
