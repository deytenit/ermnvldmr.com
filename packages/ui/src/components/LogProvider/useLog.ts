import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';

import { LogContext } from './LogContext';
import { LogNode, mountNode } from './LogNode';

import type { LogNodeInput } from './types';
import type { LogData } from '@ermnvldmr/stl';

/**
 * Resolve an enclosing node, create a named child, or reuse a child identity.
 * @example
 * const { log, logNode } = useLog('download');
 */
export function useLog(input?: LogNodeInput): { logNode: LogNode; log: (data: LogData) => void } {
  const parent = useContext(LogContext);
  const resolved = useMemo(() => {
    const logNode = LogNode.resolve(parent, input);
    return { logNode, log: (data: LogData) => LogNode.log(logNode, data) };
  }, [input, parent]);
  useLayoutEffect(() => {
    if (
      process.env.NODE_ENV === 'development' &&
      input !== undefined &&
      ((typeof input === 'string' && resolved.logNode.name !== input) ||
        (typeof input !== 'string' && resolved.logNode !== input))
    ) {
      console.warn('Invalid log node or parent. Logging is disabled for this branch.');
    }
    if (typeof input === 'string') {
      return mountNode(resolved.logNode);
    }
    return undefined;
  }, [input, resolved]);
  return resolved;
}

/**
 * Emit once per committed false-to-true transition, including initial true.
 * @example
 * useLogEffect(ready, { name: 'ready', type: 'state' });
 */
export function useLogEffect(when: boolean, data: LogData): void {
  const { log } = useLog();
  const previous = useRef(false);
  useEffect(() => {
    const fire = when && !previous.current;
    previous.current = when;
    if (fire) {
      log(data);
    }
  }, [when, data, log]);
}
