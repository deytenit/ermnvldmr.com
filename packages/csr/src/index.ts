import { createElement, StrictMode, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';

let initialized = false;

/**
 * Install immutable browser globals once per document.
 * @example
 * initializePlatform(() => window.matchMedia('(pointer: coarse)').matches);
 */
export function initializePlatform(detectMobile: () => boolean): void {
  if (initialized) return;
  if ('MOBILE' in window || 'DESKTOP' in window) {
    throw new Error('Platform global already defined');
  }
  const mobile: unknown = detectMobile();
  if (typeof mobile !== 'boolean') throw new TypeError('Expected a boolean platform decision');
  Object.defineProperties(window, {
    MOBILE: { value: mobile, writable: false, configurable: false },
    DESKTOP: { value: !mobile, writable: false, configurable: false },
  });
  initialized = true;
}

/**
 * Mount a single client-rendered page.
 * @example
 * mountPage(Index);
 */
export function mountPage(Component: ComponentType): void {
  const root = document.getElementById('root');
  if (!root) throw new Error('Missing #root');
  createRoot(root).render(createElement(StrictMode, null, createElement(Component)));
}
