// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { createElement, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useErrorEffect } from './react.js';

import { BaseError } from './index.js';

class ExportError extends BaseError.named('ExportError') {}

const captureException = vi.fn();
const createError = vi.fn(() => new ExportError('Unavailable'));

describe('react', () => {
  beforeEach(() => {
    vi.stubGlobal('umami', { captureException });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('creates a subclass only on a committed rising edge, including initial true', () => {
    const { rerender } = renderHook((when: boolean) => useErrorEffect(when, () => createError()), {
      initialProps: true,
      wrapper: StrictMode,
    });
    rerender(true);
    rerender(false);
    rerender(true);
    expect(createError).toHaveBeenCalledTimes(2);
    expect(captureException).toHaveBeenCalledTimes(2);
    expect(captureException).toHaveBeenCalledWith(expect.any(ExportError), {
      tags: { source: 'manual', level: 'error' },
    });
  });

  it('consumes disabled transitions without backfilling after opt-in', () => {
    localStorage.setItem('umami.disabled', '1');
    const { rerender } = renderHook((when: boolean) => useErrorEffect(when, createError), {
      initialProps: true,
    });
    localStorage.clear();
    rerender(true);
    expect(createError).not.toHaveBeenCalled();
    rerender(false);
    rerender(true);
    expect(captureException).toHaveBeenCalledOnce();
  });

  it('does not call the factory if the tracker is absent, DNT is on or storage is blocked', () => {
    vi.stubGlobal('umami', undefined);
    renderHook(() => useErrorEffect(true, createError));
    vi.stubGlobal('umami', { captureException });
    vi.stubGlobal('doNotTrack', '1');
    renderHook(() => useErrorEffect(true, createError));
    vi.stubGlobal('doNotTrack', '0');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderHook(() => useErrorEffect(true, createError));
    expect(createError).not.toHaveBeenCalled();
  });

  it('contains factory exceptions and rejects ordinary errors returned by JavaScript', () => {
    renderHook(() =>
      useErrorEffect(true, () => {
        throw new Error('factory');
      })
    );
    renderHook(() => {
      Reflect.apply(useErrorEffect, undefined, [true, () => new Error('wrong')]);
    });
    expect(captureException).not.toHaveBeenCalled();
  });

  it('does not report server renders', () => {
    function Server() {
      useErrorEffect(true, createError);
      return null;
    }
    renderToString(createElement(Server));
    expect(createError).not.toHaveBeenCalled();
  });
});
