import { describe, it, expect, expectTypeOf, vi, beforeEach, afterEach } from 'vitest';

import { createLocalStorage } from './localStorage';
import { StorageCapacityError } from '../storage';

describe('lib/window/localStorage', () => {
  const mockStorage: Record<string, string> = {};
  const KEY = 'ermnvldmr/stl/lib/window/test';
  const DEFAULT_VALUE = { foo: 'bar' };

  const decode = (value: unknown) => {
    if (value && typeof value === 'object' && 'foo' in value && typeof value.foo === 'string') {
      return { foo: value.foo };
    }
    return undefined;
  };

  const getItem = vi.fn((key: string) => mockStorage[key] ?? null);
  const setItem = vi.fn((key: string, value: string) => {
    mockStorage[key] = value;
  });
  const removeItem = vi.fn((key: string) => {
    delete mockStorage[key];
  });

  beforeEach(() => {
    getItem.mockClear();
    setItem.mockClear();
    removeItem.mockClear();

    // Mock localStorage
    vi.stubGlobal('window', {
      localStorage: {
        getItem,
        setItem,
        removeItem,
      },
      dispatchEvent: vi.fn(),
    });
    vi.stubGlobal(
      'StorageEvent',
      class {
        constructor(type: string, init: StorageEventInit) {
          Object.assign(this, { type, ...init });
        }
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key in mockStorage) {
      delete mockStorage[key];
    }
  });

  it('round trips the documented string filter without a decoder', () => {
    const manager = createLocalStorage('filter', '');
    expectTypeOf(manager.get()).toEqualTypeOf<string>();
    expect(manager.set('sample')).toBe(true);
    expect(createLocalStorage('filter', '').get()).toBe('sample');
  });

  it('returns a no-op manager when window is undefined (SSR/SSG context)', () => {
    vi.stubGlobal('window', undefined);
    const manager = createLocalStorage(KEY, DEFAULT_VALUE, decode);
    expect(manager.key).toBe(KEY);
    expect(manager.get()).toEqual(DEFAULT_VALUE);
    expect(() => manager.set({ foo: 'x' })).not.toThrow();
    expect(() => manager.remove()).not.toThrow();
    // get() still returns defaultValue after set (no-op in SSR)
    expect(manager.get()).toEqual(DEFAULT_VALUE);
  });

  it('should get default value if empty', () => {
    const manager = createLocalStorage(KEY, DEFAULT_VALUE, decode);
    expect(manager.get()).toEqual(DEFAULT_VALUE);
  });

  it('should set and get values', () => {
    const manager = createLocalStorage(KEY, DEFAULT_VALUE, decode);
    const newValue = { foo: 'updated' };
    manager.set(newValue);
    expect(manager.get()).toEqual(newValue);
    expect(setItem).toHaveBeenCalledWith(KEY, JSON.stringify(newValue));
  });

  it('falls back when valid JSON fails the value decoder', () => {
    mockStorage[KEY] = '"1"';
    const manager = createLocalStorage(KEY, 0, (value) =>
      typeof value === 'number' ? value : undefined
    );
    expect(manager.get()).toBe(0);
    mockStorage[KEY] = '1';
    expect(manager.get()).toBe(1);
  });

  it('should support functional updates', () => {
    const manager = createLocalStorage(KEY, 0, (value) =>
      typeof value === 'number' ? value : undefined
    );
    manager.set((prev) => prev + 1);
    expect(manager.get()).toBe(1);
    manager.set((prev) => prev + 1);
    expect(manager.get()).toBe(2);
  });

  it('rejects UTF-8 JSON above its byte limit without changing the saved value', () => {
    const manager = createLocalStorage(KEY, '', (value) =>
      typeof value === 'string' ? value : undefined
    );
    const atLimit = 'é'.repeat((256 * 1024 - 2) / 2);
    expect(manager.set(atLimit)).toBe(true);
    setItem.mockClear();

    expect(() => manager.set((value) => value + 'a')).toThrow(StorageCapacityError);
    expect(setItem).not.toHaveBeenCalled();
    expect(manager.get()).toBe(atLimit);
  });

  it('should remove items', () => {
    const manager = createLocalStorage(KEY, DEFAULT_VALUE, decode);
    manager.set({ foo: 'baz' });
    manager.remove();
    expect(manager.get()).toEqual(DEFAULT_VALUE);
    expect(removeItem).toHaveBeenCalledWith(KEY);
  });

  it('should dispatch storage event on set', () => {
    const manager = createLocalStorage(KEY, DEFAULT_VALUE, decode);
    manager.set({ foo: 'event' });
    expect(window.dispatchEvent).toHaveBeenCalled();
  });

  it('should fallback to default value on parse error', () => {
    mockStorage[KEY] = 'invalid-json';
    const manager = createLocalStorage(KEY, DEFAULT_VALUE, decode);
    expect(manager.get()).toEqual(DEFAULT_VALUE);
  });
});
