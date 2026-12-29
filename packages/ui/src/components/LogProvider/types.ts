import type { LogNode } from './LogNode';
import type { LogMeta } from '@ermnvldmr/stl';

/** Create a child by name or retain a node from this branch. */
export type LogNodeInput = string | LogNode;

/** Every UI component names a child or continues a node created by its owner. */
export interface LogProps {
  /** Static name or a node from useLog in this branch. */
  logNode: LogNodeInput;
}

/** Props for a control with a semantic action. */
export interface InteractionLogProps extends LogProps {
  /** Extra JSON fields for this action only. Pass undefined for none. */
  logMeta: LogMeta | undefined;
}

/** Compatibility callback for explicitly instrumented controls. */
export type LogFn = (event: string, data?: Record<string, string | number | boolean>) => void;
/** Semantic actions owned by controls. */
export type Interaction = 'press' | 'change' | 'submit';
