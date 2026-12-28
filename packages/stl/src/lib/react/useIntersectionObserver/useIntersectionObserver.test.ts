import { renderHook, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

import { useIntersectionObserver } from './useIntersectionObserver';

describe('lib/react/useIntersectionObserver/useIntersectionObserver', () => {
  let observerCallback: (entries: IntersectionObserverEntry[]) => void;

  function intersect(target: Element) {
    const rect = target.getBoundingClientRect();
    const entry: IntersectionObserverEntry = {
      boundingClientRect: rect,
      intersectionRatio: 1,
      intersectionRect: rect,
      isIntersecting: true,
      rootBounds: null,
      target,
      time: performance.now(),
    };
    act(() => observerCallback([entry]));
  }

  let observeMock = vi.fn();
  let unobserveMock = vi.fn();
  let disconnectMock = vi.fn();

  beforeEach(() => {
    observeMock = vi.fn();
    unobserveMock = vi.fn();
    disconnectMock = vi.fn();

    class MockIntersectionObserver {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        observerCallback = (entries) => callback(entries, this);
        this.root = options?.root ?? null;
        this.rootMargin = options?.rootMargin ?? '';
        this.thresholds = options?.threshold
          ? Array.isArray(options.threshold)
            ? options.threshold
            : [options.threshold]
          : [0];
      }
      root: Element | Document | null;
      rootMargin: string;
      scrollMargin = '';
      thresholds: readonly number[];
      takeRecords = vi.fn();
      observe = observeMock;
      unobserve = unobserveMock;
      disconnect = disconnectMock;
    }

    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('should return initial state as not intersecting', () => {
    const ref = { current: document.createElement('div') };
    const { result } = renderHook(() => useIntersectionObserver(ref));
    expect(result.current).toBe(false);
  });

  it('should call observe on mount', () => {
    const element = document.createElement('div');
    const ref = { current: element };
    renderHook(() => useIntersectionObserver(ref));

    expect(observeMock).toHaveBeenCalledWith(element);
  });

  it('should update isIntersecting when observer triggers', () => {
    const element = document.createElement('div');
    const ref = { current: element };
    const { result } = renderHook(() => useIntersectionObserver(ref));

    intersect(element);

    expect(result.current).toBe(true);
  });

  it('should disconnect after first intersection if once is true', () => {
    const element = document.createElement('div');
    const ref = { current: element };
    renderHook(() => useIntersectionObserver(ref, { once: true }));

    intersect(element);

    expect(disconnectMock).toHaveBeenCalled();
  });

  it('should not disconnect after first intersection if once is false', () => {
    const element = document.createElement('div');
    const ref = { current: element };
    renderHook(() => useIntersectionObserver(ref, { once: false }));

    intersect(element);

    expect(disconnectMock).not.toHaveBeenCalled();
  });

  it('should call disconnect on unmount', () => {
    const element = document.createElement('div');
    const ref = { current: element };
    const { unmount } = renderHook(() => useIntersectionObserver(ref));

    unmount();

    expect(disconnectMock).toHaveBeenCalled();
  });

  it('should not observe if ref is null', () => {
    const ref = { current: null };
    renderHook(() => useIntersectionObserver(ref));

    expect(observeMock).not.toHaveBeenCalled();
  });

  it('should return true immediately if IntersectionObserver is not available', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const ref = { current: document.createElement('div') };
    const { result } = renderHook(() => useIntersectionObserver(ref));
    expect(result.current).toBe(true);
  });
});
