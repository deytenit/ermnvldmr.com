import React, { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

import { LogContext } from './LogContext';
import { LogNode, mountNode } from './LogNode';
import { useLog } from './useLog';

import type { LogFn, LogProps } from './types';
import type { LogSink } from '@ermnvldmr/stl';

/** A named logging root with its own receiver. */
interface RootProps {
  /** A static token naming the root. */
  logNode: string;
  /** A tree-aware receiver or an existing explicit event callback. */
  logger: LogFn | LogSink;
  /** Descendants of this root. */
  children: React.ReactNode;
}

/** An explicit receiver starts an isolated root. */
export type LogProviderProps =
  | RootProps
  | (LogProps & {
      /** Nested nodes inherit the enclosing logger. */
      logger?: undefined;
      /** Descendants sharing this node. */
      children: React.ReactNode;
    });

const zero = () => 0;
const noopSubscribe = () => () => undefined;

/** Subscribe once at the tree boundary.
 * @example
 * <Root logger={pageLogger} logNode="app"><App /></Root>
 */
function Root({ logger, logNode, children }: RootProps): React.JSX.Element {
  const sink = typeof logger === 'function' ? undefined : logger;
  const version = useSyncExternalStore(
    sink?.subscribe ?? noopSubscribe,
    sink?.getVersion ?? zero,
    zero
  );
  const node = useMemo(
    () =>
      new LogNode(logNode, null, {
        sink,
        version,
        legacy: typeof logger === 'function' ? logger : logger.legacy,
      }),
    [logNode, logger, sink, version]
  );
  useLayoutEffect(() => mountNode(node), [node]);
  return <LogContext.Provider value={node}>{children}</LogContext.Provider>;
}

/** A nested provider inherits its parent receiver and lifecycle.
 * @example
 * <Branch logNode="list"><Items /></Branch>
 */
function Branch({
  logNode: input,
  children,
}: LogProps & { children: React.ReactNode }): React.JSX.Element {
  const { logNode } = useLog(input);
  return <LogContext.Provider value={logNode}>{children}</LogContext.Provider>;
}

/**
 * Propagate one logging node without adding another element to the DOM.
 * @example
 * <LogProvider logger={pageLogger} logNode="page"><App /></LogProvider>
 */
export function LogProvider(props: LogProviderProps): React.JSX.Element {
  if (props.logger !== undefined) {
    return <Root {...props} />;
  }
  return <Branch {...props} />;
}
