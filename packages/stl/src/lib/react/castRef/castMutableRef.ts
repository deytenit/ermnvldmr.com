import type React from 'react';

/**
 * Accepts writable object refs, excluding callbacks and absent refs.
 *
 * @example
 * castMutableRef<HTMLDivElement>(ref).current = element;
 */
export function castMutableRef<T>(ref: React.RefObject<T | null>): React.RefObject<T | null> {
  return ref;
}
