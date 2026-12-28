import { useSyncExternalStore } from 'react';

/** Result of useScroll */
export interface UseScrollResult {
  /** x scroll position */
  x: number;
  /** y scroll position */
  y: number;
}

const origin = { x: 0, y: 0 };
let snapshot = origin;

const getScrollSnapshot = (): UseScrollResult => {
  const { scrollX: x, scrollY: y } = window;
  if (snapshot.x !== x || snapshot.y !== y) {
    snapshot = { x, y };
  }
  return snapshot;
};

const subscribeToScroll = (notify: () => void): (() => void) => {
  let frame: number | undefined;
  const handleScroll = () => {
    if (frame !== undefined) {
      return;
    }
    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      notify();
    });
  };

  window.addEventListener('scroll', handleScroll);
  return () => {
    window.removeEventListener('scroll', handleScroll);
    if (frame !== undefined) {
      window.cancelAnimationFrame(frame);
    }
  };
};

/**
 * A hook to track window scroll position.
 * Hydrates at the origin before applying any position restored by the browser.
 *
 * @returns An object containing the x and y scroll position.
 *
 * @example
 * ```tsx
 * const { x, y } = useScroll();
 * ```
 */
export const useScroll = (): UseScrollResult =>
  useSyncExternalStore(subscribeToScroll, getScrollSnapshot, () => origin);
