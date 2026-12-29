import { useCallback } from 'react';

import { LogNode } from './LogNode';
import { useLog } from './useLog';

import type { Interaction, LogProps } from './types';
import type { LogMeta } from '@ermnvldmr/stl';

/** Strip even accidental metadata spreads on passive native hosts.
 * @example
 * const native = stripLogProps(props);
 */
export function stripLogProps<T extends LogProps & { logMeta?: LogMeta }>(
  props: T
): Omit<T, 'logNode' | 'logMeta'> {
  const { logNode, logMeta, ...rest } = props;
  void logNode;
  void logMeta;
  return rest;
}

/** Keep component data out of DOM attributes and descendant logging metadata.
 * @example
 * const { attributes } = useLogHost(props);
 */
export function useLogHost(props: LogProps & { logMeta?: LogMeta }): {
  logNode: LogNode;
  attributes: { 'data-log-name': string };
  record: (type: Interaction) => void;
} {
  const { logNode } = useLog(props.logNode);
  const { logMeta } = props;
  const record = useCallback(
    (type: Interaction) => LogNode.record(logNode, type, logMeta),
    [logMeta, logNode]
  );
  return { logNode, attributes: { 'data-log-name': logNode.name }, record };
}
