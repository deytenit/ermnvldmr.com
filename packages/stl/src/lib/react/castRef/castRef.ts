import type React from 'react';

/**
 * Forwards a compatible object or callback ref without changing its identity.
 *
 * @example
 * <Component ref={castRef<HTMLDivElement>(ref)} />
 */
export function castRef<T>(ref: React.Ref<T>): React.Ref<T> {
  return ref;
}
