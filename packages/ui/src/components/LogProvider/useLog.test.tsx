import { act, render, renderHook } from '@testing-library/react';
import React, { StrictMode } from 'react';
import { createPortal } from 'react-dom';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

import { LogProvider } from './LogProvider';
import { useLog, useLogEffect } from './useLog';

import type { LogRecord, LogSink } from '@ermnvldmr/stl';

function mount(logger: LogSink) {
  return function Wrapper({ children }: React.PropsWithChildren) {
    return (
      <StrictMode>
        <LogProvider logNode="page" logger={logger}>
          {children}
        </LogProvider>
      </StrictMode>
    );
  };
}

function Ready({ when }: { when: boolean }) {
  useLogEffect(when, { name: 'ready', type: 'state' });
  const { logNode } = useLog();
  return <span data-log-name={logNode.name} />;
}

describe('components/LogProvider/useLog', () => {
  it('keeps stable callbacks, reuses child nodes once and distinguishes sibling instances across await', async () => {
    const emit = vi.fn<(record: LogRecord) => void>();
    const { result, rerender, unmount } = renderHook(
      () => {
        const first = useLog('download');
        const second = useLog('download');
        return { first, second, shared: useLog(first.logNode) };
      },
      { wrapper: mount({ emit }) }
    );
    const { first, second, shared } = result.current;
    expect(shared.logNode).toBe(first.logNode);
    expect(first.logNode).not.toBe(second.logNode);
    expect(first.logNode.path).toBe('page/download');
    rerender();
    expect(result.current.first).toBe(first);
    const finish = Promise.resolve().then(() =>
      first.log({ name: 'finish', type: 'operation', status: 'succeeded' })
    );
    second.log({ name: 'start' });
    await finish;
    expect(emit.mock.calls.map(([r]) => r.node)).toEqual([second.logNode, first.logNode]);
    expect(emit.mock.calls[0]?.[0].node).toBe(second.logNode);
    expect(emit.mock.calls[1]?.[0].node).toBe(first.logNode);
    unmount();
    first.log({ name: 'stale' });
    expect(emit).toHaveBeenCalledTimes(2);
  });

  it('keeps the portal branch through Strict Mode and consumes each true interval once', () => {
    const emit = vi.fn<(record: LogRecord) => void>();
    const wrapper = mount({ emit });
    const target = document.createElement('div');
    const view = (when: boolean) => (
      <LogProvider logNode="dialog">{createPortal(<Ready when={when} />, target)}</LogProvider>
    );
    const { rerender } = render(view(true), { wrapper });
    rerender(view(true));
    rerender(view(false));
    rerender(view(true));
    expect(emit.mock.calls.map(([r]) => [r.node?.path, r.data])).toEqual(
      Array(2).fill(['page/dialog', { name: 'ready', type: 'state' }])
    );
  });

  it('never sends through an unrelated parent and expires a removed child of a live page', () => {
    const emit = vi.fn();
    const { result, rerender } = renderHook((name: string) => useLog(name), {
      initialProps: 'list',
      wrapper: mount({ emit }),
    });
    const child = result.current;
    const { result: wrong } = renderHook(() => useLog(child.logNode), { wrapper: mount({ emit }) });
    wrong.current.log({ name: 'wrong' });
    rerender('profile');
    child.log({ name: 'stale' });
    result.current.log({ name: 'ok' });
    expect(emit).toHaveBeenCalledOnce();
    expect(emit).toHaveBeenCalledWith(expect.objectContaining({ node: result.current.logNode }));
  });

  it('invalidates captured calls synchronously on navigation or opt-out and never replays effects', () => {
    let version = 0;
    const emit = vi.fn();
    const listeners = new Set<() => void>();
    const sink = {
      getVersion: () => version,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      emit,
    };
    const { result } = renderHook(
      () => {
        useLogEffect(true, { name: 'once' });
        return useLog();
      },
      { wrapper: mount(sink) }
    );
    const previous = result.current;
    version += 1;
    previous.log({ name: 'late' });
    act(() => {
      for (const changed of listeners) {
        changed();
      }
    });
    previous.log({ name: 'stale' });
    result.current.log({ name: 'fresh' });
    expect(emit).toHaveBeenCalledTimes(2);
    expect(result.current.logNode).not.toBe(previous.logNode);
  });

  it('produces the same host on the server and during hydration without server-side reporting', () => {
    const emit = vi.fn();
    const root = (
      <LogProvider logNode="page" logger={{ emit }}>
        <Ready when />
      </LogProvider>
    );
    const html = renderToString(root);
    expect(emit).not.toHaveBeenCalled();
    const container = document.createElement('div');
    container.innerHTML = html;
    const host = container.firstChild;
    render(root, { container, hydrate: true });
    expect(container.firstChild).toBe(host);
    expect(emit).toHaveBeenCalledOnce();
  });

  it('contains rejected promises and malformed data without falling back to legacy logging', async () => {
    const emit = vi.fn().mockRejectedValue(new Error('unavailable'));
    const legacy = vi.fn();
    const { result } = renderHook(() => useLog(), { wrapper: mount({ emit, legacy }) });
    result.current.log({ name: 'invalid name' });
    result.current.log({ name: 'request' });
    await Promise.resolve();
    expect(emit).toHaveBeenCalledOnce();
    expect(legacy).not.toHaveBeenCalled();
  });
});
