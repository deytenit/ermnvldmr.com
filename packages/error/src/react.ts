import { useEffect, useRef } from 'react';

import { canCaptureException, captureException } from './browser.js';

import { BaseError } from './index.js';

/**
 * Lazily report once per committed failure interval. Skipped failures are never replayed.
 * @example
 * useErrorEffect(failed, () => new RequestError('Request failed'));
 */
export function useErrorEffect(when: boolean, createError: () => BaseError): void {
  const previous = useRef(false);
  useEffect(() => {
    const fire = when && !previous.current;
    previous.current = when;
    if (!fire || !canCaptureException()) {
      return;
    }
    try {
      const error = createError();
      if (BaseError.is(error)) {
        captureException(error);
      }
    } catch {
      // A broken factory must not replace the original failure or its UI.
    }
  }, [when, createError]);
}
