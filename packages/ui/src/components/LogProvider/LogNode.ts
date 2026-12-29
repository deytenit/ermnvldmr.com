import { interactionData, normalizeLogData, isLogName } from '@ermnvldmr/stl';

import type { Interaction, LogFn, LogNodeInput } from './types';
import type { LogBranch, LogData, LogMeta, LogSink } from '@ermnvldmr/stl';

/** A root captures the sink version that was current at render time. */
interface Session {
  readonly sink?: LogSink;
  readonly legacy?: LogFn;
  readonly version: number;
}

const idle: Session = { version: 0 };
const mounted = new WeakSet<LogNode>();

/**
 * Register just the hook that owns the node, never a component reusing it.
 * @example
 * useLayoutEffect(() => mountNode(node), [node]);
 */
export function mountNode(node: LogNode): () => void {
  mounted.add(node);
  return () => {
    mounted.delete(node);
  };
}

/** Opaque node identity is local to one mounted branch. */
export class LogNode implements LogBranch {
  readonly name: string;
  readonly path: string;
  readonly parent: LogNode | null;
  readonly #session: Session;

  constructor(name: string, parent: LogNode | null, session: Session = idle) {
    this.name = isLogName(name) ? name : 'invalid';
    this.parent = parent;
    this.path = parent ? parent.path + '/' + this.name : this.name;
    this.#session = isLogName(name) ? session : idle;
    Object.freeze(this);
  }

  static resolve(parent: LogNode, input?: LogNodeInput): LogNode {
    if (input === undefined || input === parent) {
      return parent;
    }
    if (typeof input === 'string') {
      return new LogNode(input, parent === unscoped ? null : parent, parent.#session);
    }
    if (
      input instanceof LogNode &&
      #session in input &&
      (input.parent === parent || (parent === unscoped && input.parent === null)) &&
      input.#session === parent.#session
    ) {
      return input;
    }
    return unscoped;
  }

  private get live(): boolean {
    const { sink, version } = this.#session;
    if (!mounted.has(this) || this.#session === idle || (sink?.getVersion?.() ?? 0) !== version) {
      return false;
    }
    for (let node = this.parent; node; node = node.parent) {
      if (!mounted.has(node)) {
        return false;
      }
    }
    return true;
  }

  static log(node: LogNode, data: LogData): void {
    node.send('manual', () => normalizeLogData(data));
  }

  static record(node: LogNode, type: Interaction, meta?: LogMeta): void {
    node.send('interaction', () => interactionData(node.name, type, meta));
  }

  static legacy(node: LogNode, ...args: Parameters<LogFn>): void {
    try {
      if (node.live) {
        const result: unknown = node.#session.legacy?.(...args);
        Promise.resolve(result).catch(() => undefined);
      }
    } catch {
      // A broken logging adapter cannot cancel an interaction.
    }
  }

  private send(source: 'interaction' | 'manual', create: () => LogData): void {
    try {
      const { sink } = this.#session;
      if (sink && this.live && typeof window !== 'undefined') {
        const result = sink.emit({ source, node: this, data: create() });
        if (result) {
          result.catch(() => undefined);
        }
      }
    } catch {
      // Invalid caller data and transport failures are isolated from the control.
    }
  }
}

export const unscoped = new LogNode('unscoped', null);
