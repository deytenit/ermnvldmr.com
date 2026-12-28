// @vitest-environment jsdom
import { InvariantError } from '@ermnvldmr/error';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountPage } from './mountPage.js';

describe('lib/core/mountPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it.each([true, false])('locks both globals once for mobile=%s', async (mobile) => {
    vi.resetModules();
    const { initializePlatform } = await import('./mountPage.js');
    const scope = {};
    vi.stubGlobal('window', scope);
    const detect = vi.fn(() => mobile);
    initializePlatform(detect);
    detect.mockReturnValue(!mobile);
    initializePlatform(detect);
    expect(detect).toHaveBeenCalledTimes(1);
    for (const [key, value] of Object.entries({ MOBILE: mobile, DESKTOP: !mobile })) {
      expect(Object.getOwnPropertyDescriptor(scope, key)).toMatchObject({
        value,
        writable: false,
        configurable: false,
      });
      expect(Reflect.set(scope, key, !value)).toBe(false);
      expect(Reflect.deleteProperty(scope, key)).toBe(false);
    }
  });

  it('propagates detector errors without publishing a platform', async () => {
    vi.resetModules();
    const { initializePlatform } = await import('./mountPage.js');
    const scope = {};
    vi.stubGlobal('window', scope);
    const detect = () => {
      throw new Error('Capability unavailable');
    };
    expect(() => initializePlatform(detect)).toThrow('Capability unavailable');
    expect(Object.getOwnPropertyNames(scope)).toEqual([]);
  });

  it('fails before publishing a malformed detector result or replacing a global', async () => {
    vi.resetModules();
    const { initializePlatform } = await import('./mountPage.js');
    const scope = {};
    vi.stubGlobal('window', scope);
    const invalid = vi.fn<() => boolean>();
    expect(() => initializePlatform(invalid)).toThrow(TypeError);
    expect(Object.getOwnPropertyNames(scope)).toEqual([]);
    Object.defineProperty(scope, 'DESKTOP', { value: true });
    expect(() => initializePlatform(() => true)).toThrow(/already/);
    expect(Object.getOwnPropertyNames(scope)).toEqual(['DESKTOP']);
  });

  it('mounts into an empty root and reports a missing root', async () => {
    const Page = () => createElement('h1', null, 'mounted');
    expect(() => mountPage(Page)).toThrow(InvariantError);
    document.body.innerHTML = '<div id="root"></div>';
    mountPage(Page);
    await vi.waitFor(() => {
      expect(document.querySelectorAll('#root h1')).toHaveLength(1);
      expect(document.querySelector('#root h1')?.textContent).toBe('mounted');
    });
  });
});
