import { afterEach, describe, expect, it } from 'vitest';

import { themeStorage } from './storage';

describe('lib/theme/storage', () => {
  afterEach(() => {
    localStorage.removeItem(themeStorage.key);
  });

  it.each(['light', 'dark', 'system'])('reads the %s preference', (value) => {
    localStorage.setItem(themeStorage.key, JSON.stringify(value));
    expect(themeStorage.get()).toBe(value);
  });

  it('uses the system preference when stored JSON has an unexpected shape', () => {
    localStorage.setItem(themeStorage.key, JSON.stringify({ dark: true }));
    expect(themeStorage.get()).toBe('system');
  });
});
