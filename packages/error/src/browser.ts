import { isError } from './index.js';

declare const process: { env: { NODE_ENV?: string } };

/** Legacy reporting options. Free-form values are ignored for privacy. */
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

/**
 * Check preferences at dispatch time, failing closed when storage is unavailable.
 * @example
 * if (isReportingAllowed()) {
 *   send();
 * }
 */
export function isReportingAllowed(): boolean {
  try {
    const navigator = window.navigator;
    const flags: unknown[] = [
      navigator.doNotTrack,
      'msDoNotTrack' in navigator ? navigator.msDoNotTrack : undefined,
      'doNotTrack' in window ? window.doNotTrack : undefined,
    ];
    return (
      !flags.some((flag) => flag === '1' || flag === 1 || flag === 'yes') &&
      !window.document.documentElement.hasAttribute('data-telemetry-disabled') &&
      window.localStorage.getItem('umami.disabled') === null
    );
  } catch {
    return false;
  }
}

/**
 * Check eligibility before creating a potentially expensive application error.
 * @example
 * if (canCaptureException()) {
 *   captureException(createError());
 * }
 */
export function canCaptureException(): boolean {
  try {
    return isReportingAllowed() && 'umami' in window && isTracker(window.umami);
  } catch {
    return false;
  }
}

let reporting = false;

const report = (getError: () => Report, tags: Record<string, string>): void => {
  if (reporting || !isReportingAllowed()) {
    return;
  }
  reporting = true;
  try {
    const tracker = 'umami' in window ? window.umami : undefined;
    if (!isTracker(tracker)) {
      return;
    }

    const result: unknown = tracker.captureException(getError(), { tags });
    Promise.resolve(result).catch(() => undefined);
  } catch {
    // Tracking failures must not replace the original application error.
  } finally {
    reporting = false;
  }
};

const exceptionReport = (error: unknown): Report =>
  isError(error) ? error : { name: 'Error', message: 'Handled exception', stack: '' };

/**
 * Report a handled failure without changing the original error or its stack.
 * @example
 * captureException(error);
 */
export function captureException(error: unknown, options?: CaptureExceptionOptions): void {
  void options;
  report(() => exceptionReport(error), { source: 'manual', level: 'error' });
}

const consoleReport = (level: 'error' | 'warn', args: unknown[]): Report => {
  const error = args.find(isError);
  if (error) {
    return error;
  }

  return level === 'warn'
    ? { name: 'ConsoleWarning', message: 'Console warning', stack: '' }
    : { name: 'ConsoleError', message: 'Console error', stack: '' };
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
  report(() => exceptionReport(error), { source: 'react', level: 'error', phase });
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
