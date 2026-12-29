/** Structured fields may contain nested values, but never executable objects. */
export type JSONSerializable =
  | string
  | number
  | boolean
  | null
  | readonly JSONSerializable[]
  | { readonly [key: string]: JSONSerializable };

/** A flat event. Omitting type denotes a custom action. */
export type LogData = {
  readonly name: string;
  readonly [key: string]: JSONSerializable;
} & (
  | { type?: 'action' | 'press' | 'change' | 'submit' | 'state'; status?: never }
  | { type: 'operation'; status: 'started' | 'requested' | 'succeeded' | 'failed' | 'cancelled' }
);

/** Extra action fields. A control owns the type, and only operations can set a status. */
export type LogMeta = Readonly<Record<string, JSONSerializable>> & {
  readonly name?: string;
  readonly type?: never;
  readonly status?: never;
};

/** Local ancestry, never serialized into the event payload. */
export interface LogBranch {
  readonly name: string;
  readonly parent: LogBranch | null;
  readonly path: string;
}

/** Component identity and event data are kept separate to prevent field overrides. */
export interface LogRecord {
  readonly data: LogData;
  readonly node: LogBranch | null;
  readonly source: 'interaction' | 'manual' | 'detached';
}

/** A local receiver can optionally invalidate captured callbacks on navigation or opt-out. */
export interface LogSink {
  readonly emit: (record: LogRecord) => void | Promise<void>;
  readonly legacy?: (name: string, data?: Record<string, string | number | boolean>) => void;
  readonly getVersion?: () => number;
  readonly subscribe?: (changed: () => void) => () => void;
}
