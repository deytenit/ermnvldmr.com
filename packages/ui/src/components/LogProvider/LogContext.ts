import { createContext, useCallback, useContext } from 'react';

import { LogNode, unscoped } from './LogNode';

import type { LogFn } from './types';

export const LogContext = createContext(unscoped);

/**
 * Compatibility entry for existing manually instrumented controls.
 * @example
 * const report = useLogger();
 */
export function useLogger(): LogFn {
  const node = useContext(LogContext);
  return useCallback((...args: Parameters<LogFn>) => LogNode.legacy(node, ...args), [node]);
}
