import type { JSONSerializable, LogData, LogMeta } from '../types/log';

/**
 * Accept stable, short, machine-readable logging tokens.
 * @example
 * isLogName('download');
 */
export const isLogName = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9._-]{0,49}$/.test(value);

const reserved = new Set(['__proto__', 'constructor', 'prototype']);

/** Take a value snapshot without invoking accessors or user-defined serialization.
 * @example
 * snapshot(items, new Set());
 */
function snapshot(value: unknown, ancestors: Set<object>): JSONSerializable {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  ) {
    return value;
  }
  if (typeof value !== 'object' || ancestors.has(value)) {
    throw new TypeError('Expected acyclic JSON');
  }
  ancestors.add(value);
  let result: JSONSerializable;
  if (Array.isArray(value)) {
    const items: JSONSerializable[] = [];
    for (let index = 0; index < value.length; index += 1) {
      items.push(snapshot(field(value, String(index)), ancestors));
    }
    result = Object.freeze(items);
  } else {
    result = fields(value, ancestors);
  }
  ancestors.delete(value);
  return result;
}

/** Read own values without invoking getters.
 * @example
 * field(data, 'name');
 */
function field(object: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor || !('value' in descriptor)) {
    throw new TypeError('Expected an own JSON field');
  }
  return descriptor.value;
}

/** Copy plain records while keeping prototype keys out of a spread.
 * @example
 * fields(data);
 */
function fields(
  value: object,
  ancestors = new Set([value])
): Readonly<Record<string, JSONSerializable>> {
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError('Expected a plain object');
  }
  const fields: Record<string, JSONSerializable> = {};
  for (const key of Object.keys(value)) {
    if (!reserved.has(key)) {
      fields[key] = snapshot(field(value, key), ancestors);
    }
  }
  return Object.freeze(fields);
}

/**
 * Copy the action fields without allowing metadata to change the control's type.
 * @example
 * interactionData('download', 'press', { format: 'png' });
 */
export function interactionData(
  name: string,
  type: 'press' | 'submit' | 'change',
  meta?: LogMeta
): LogData {
  const {
    name: override,
    type: ignoredType,
    status: ignoredStatus,
    ...extra
  } = meta === undefined ? {} : fields(meta);
  void ignoredType;
  void ignoredStatus;
  if (override !== undefined && !isLogName(override)) {
    throw new TypeError('Invalid event name');
  }
  return Object.freeze({ ...extra, name: override ?? name, type });
}

/**
 * Validate and snapshot a flat event before passing it to a receiver.
 * @example
 * normalizeLogData({ name: 'ready' });
 */
export function normalizeLogData(data: LogData): LogData {
  const { name, type = 'action', status, ...extra } = fields(data);
  if (!isLogName(name)) {
    throw new TypeError('Invalid event name');
  }
  if (
    type === 'operation' &&
    (status === 'started' ||
      status === 'requested' ||
      status === 'succeeded' ||
      status === 'failed' ||
      status === 'cancelled')
  ) {
    return Object.freeze({ ...extra, name, type, status });
  }
  if (
    status === undefined &&
    (type === 'action' ||
      type === 'state' ||
      type === 'press' ||
      type === 'change' ||
      type === 'submit')
  ) {
    return Object.freeze({ ...extra, name, type });
  }
  throw new TypeError('Invalid log event');
}
