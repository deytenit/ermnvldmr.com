import { captureReactException, installConsoleErrorTracking } from '@ermnvldmr/error/browser';

import type { RootOptions } from 'react-dom/client';

/**
 * Leave React's development diagnostics intact and let Umami handle uncaught errors.
 * @example
 * createRoot(container, productionRootOptions());
 */
export function productionRootOptions(): RootOptions | undefined {
  if (typeof window === 'undefined' || process.env.NODE_ENV !== 'production') {
    return undefined;
  }
  installConsoleErrorTracking();
  return {
    onCaughtError: (error, info) => captureReactException(error, 'caught', info),
    onRecoverableError: (error, info) => captureReactException(error, 'recoverable', info),
  };
}
