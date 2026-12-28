import { isError } from './isError.js';

import { toError } from './index.js';

declare const process: { env: { NODE_ENV?: string } };

/** Extra reporting context. Only include non-sensitive string tags. */
export interface CaptureExceptionOptions {
  tags?: Readonly<Record<string, string>> & { source?: never; level?: never; phase?: never };
  release?: string;
  environment?: string;
}

/** Console levels to forward in production. Both are enabled by default. */
export interface ConsoleErrorTrackingOptions {
  error?: boolean;
  warn?: boolean;
}

/** Values read by Umami before it scrubs and normalizes an error. */
interface Report {
  name: string;
  message: string;
  stack?: string;
}

/** The only tracker method needed by this package. */
interface Tracker {
  captureException: (error: Report, options: object) => unknown;
}

const isTracker = (value: unknown): value is Tracker =>
  typeof value === 'object' &&
  value !== null &&
  'captureException' in value &&
  typeof value.captureException === 'function';

let reporting = false;

const report = (
  getError: () => Report,
  tags: Record<string, string>,
  options?: CaptureExceptionOptions
): void => {
  if (reporting || typeof window === 'undefined') {
    return;
  }
  reporting = true;
  try {
    const tracker = 'umami' in window ? window.umami : undefined;
    if (!isTracker(tracker)) {
      return;
    }

    for (const [key, value] of Object.entries(options?.tags ?? {})) {
      if (key !== 'phase' && !(key in tags) && typeof value === 'string') {
        tags[key] = value;
      }
    }
    const result: unknown = tracker.captureException(getError(), {
      release: options?.release,
      environment: options?.environment,
      tags,
    });
    Promise.resolve(result).catch(() => undefined);
  } catch {
    // Tracking failures must not replace the original application error.
  } finally {
    reporting = false;
  }
};

/**
 * Report a handled failure without changing the original error or its stack.
 * @example
 * captureException(error, { tags: { feature: 'search' } });
 */
export function captureException(error: unknown, options?: CaptureExceptionOptions): void {
  report(() => toError(error), { source: 'manual', level: 'error' }, options);
}

const consoleReport = (level: 'error' | 'warn', args: unknown[]): Report => {
  const error = args.find(isError);
  if (error) {
    return error;
  }

  const name = level === 'warn' ? 'ConsoleWarning' : 'ConsoleError';
  const message = args
    .slice(0, 20)
    .map((arg) => {
      if (arg !== null && (typeof arg === 'object' || typeof arg === 'function')) {
        return '[object]';
      }
      return String(arg);
    })
    .join(' ')
    .slice(0, 500);
  return { name, message: message || name, stack: '' };
};

const isProduction = (): boolean => {
  try {
    return process.env.NODE_ENV === 'production';
  } catch {
    // Unbundled browsers have no process global or build mode.
    return false;
  }
};

const tryConsole = (update: () => void): void => {
  try {
    update();
  } catch {
    // Host accessors can throw even when just reading a console method.
  }
};

const logLocally = (...args: unknown[]): void => {
  // The local diagnostic must not generate a second report through our wrapper.
  const previous = reporting;
  reporting = true;
  tryConsole(() => console.error(...args));
  reporting = previous;
};

/**
 * Report a React error. Pass the root callback's info to log its component stack locally.
 * @example
 * captureReactException(error, 'caught', info);
 */
export function captureReactException(
  error: unknown,
  phase: 'caught' | 'recoverable',
  info?: { componentStack?: string }
): void {
  report(() => toError(error), { source: 'react', level: 'error', phase });
  if (info) {
    const stack = info.componentStack ? [info.componentStack] : [];
    logLocally(`[React] ${phase} error:`, error, ...stack);
  }
}

/**
 * Report a handled production failure even when passive console forwarding is disabled.
 * @example
 * logException('Client startup failed', error);
 */
export function logException(message: string, error: unknown): void {
  if (isProduction()) {
    captureException(error);
  }

  logLocally(message, error);
}

let activeCleanup: (() => void) | undefined;

/**
 * Forward production console calls until the returned cleanup function runs.
 * @example
 * const uninstall = installConsoleErrorTracking({ warn: false });
 */
export function installConsoleErrorTracking(options: ConsoleErrorTrackingOptions = {}): () => void {
  if (typeof window === 'undefined' || !isProduction()) {
    return () => undefined;
  }
  if (activeCleanup) {
    return activeCleanup;
  }

  const restore: (() => void)[] = [];
  const cleanup = (): void => {
    if (activeCleanup !== cleanup) {
      return;
    }
    activeCleanup = undefined;
    for (const undo of restore) {
      tryConsole(undo);
    }
  };
  activeCleanup = cleanup;

  const wrap = (level: 'error' | 'warn'): void => {
    if (options[level] === false) {
      return;
    }
    const original = console[level];
    if (typeof original !== 'function') {
      return;
    }
    const forward = (...args: unknown[]): void => {
      original.apply(console, args);
      if (activeCleanup === cleanup) {
        report(() => consoleReport(level, args), { source: 'console', level });
      }
    };
    if (!Reflect.set(console, level, forward)) {
      return;
    }
    restore.push(() => {
      if (console[level] === forward) {
        Reflect.set(console, level, original);
      }
    });
  };
  tryConsole(() => wrap('error'));
  tryConsole(() => wrap('warn'));
  return cleanup;
}
