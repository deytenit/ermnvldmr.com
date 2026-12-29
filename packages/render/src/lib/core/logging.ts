import { isReportingAllowed } from '@ermnvldmr/error/browser';
import { normalizeLogData } from '@ermnvldmr/stl';

import { trackEvent } from './analytics.js';

import type { LogData, LogRecord, LogSink } from '@ermnvldmr/stl';

/** Optional local diagnostic receiver. */
type Listener = LogSink['emit'];
const listeners = new Set<Listener>();
let version = 0;

/**
 * Observe local records while debugging. No history is stored or replayed.
 * @example
 * const unsubscribe = subscribePageLogs(record => inspect(record.data));
 */
export function subscribePageLogs(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Deliver to current observers without retaining history.
 * @example
 * publish(record);
 */
function publish(record: LogRecord): void {
  if (!isReportingAllowed()) {
    return;
  }
  for (const listener of listeners) {
    try {
      const result = listener(Object.freeze(record));
      if (result) {
        result.catch(() => undefined);
      }
    } catch {
      // One faulty subscriber should not affect another or the originating action.
    }
  }
}

const changes = new Set<() => void>();

/** Invalidate captured callbacks before notifying React.
 * @example
 * invalidate();
 */
function invalidate(): void {
  version += 1;
  for (const changed of changes) {
    changed();
  }
}

/** Storage clear and preference changes both end a session.
 * @example
 * onStorage(event);
 */
function onStorage(event: StorageEvent): void {
  if (event.key === null || event.key === 'umami.disabled') {
    invalidate();
  }
}

/**
 * History changes do not fire popstate. Observe only pathname changes, so editing
 * the QR query or a fragment never cuts off the originating action.
 * @example
 * const stop = observeNavigation();
 */
function observeNavigation(): () => void {
  let active = true;
  let path = window.location.pathname;
  const sync = (): void => {
    if (active && path !== window.location.pathname) {
      path = window.location.pathname;
      invalidate();
    }
  };
  const restore = (event: PageTransitionEvent): void => {
    if (event.persisted) {
      invalidate();
    }
  };
  const history = window.history;
  const cleanups = (['pushState', 'replaceState'] as const).map((method) => {
    const original = history[method];
    const observe: History['pushState'] = function (this: History, ...args) {
      original.apply(this, args);
      sync();
    };
    history[method] = observe;
    return () => {
      if (history[method] === observe) {
        history[method] = original;
      }
    };
  });

  window.addEventListener('popstate', sync);
  window.addEventListener('pagehide', invalidate);
  window.addEventListener('pageshow', restore);
  window.addEventListener('storage', onStorage);
  return () => {
    active = false;
    window.removeEventListener('popstate', sync);
    window.removeEventListener('pagehide', invalidate);
    window.removeEventListener('pageshow', restore);
    window.removeEventListener('storage', onStorage);
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}

let stopObserving: (() => void) | undefined;

/**
 * Share browser listeners across mounted roots.
 * @example
 * const unsubscribe = subscribe(rerender);
 */
function subscribe(changed: () => void): () => void {
  changes.add(changed);
  stopObserving ??= observeNavigation();
  return () => {
    changes.delete(changed);
    if (!changes.size) {
      stopObserving?.();
      stopObserving = undefined;
    }
  };
}

/** The local tree and the existing explicit analytics channel are separate. */
export const pageLogger: LogSink = {
  emit: publish,
  getVersion: () => version,
  subscribe,
  legacy(name) {
    if (name === 'theme-toggle' && isReportingAllowed()) {
      trackEvent('theme-toggle');
    }
  },
};

/**
 * Log at call time without component ancestry or a previous action's identity.
 * Prefer a captured useLog callback whenever the originating branch is known.
 * @example
 * logUnsafeDetached({ name: 'startup', duration: 120 });
 */
export function logUnsafeDetached(data: LogData): void {
  if (!isReportingAllowed()) {
    return;
  }
  try {
    publish({ source: 'detached', node: null, data: normalizeLogData(data) });
  } catch {
    // Reject malformed data without disrupting the caller.
  }
}
