/**
 * Options for the merge utility.
 */
export interface MergeOptions {
  /**
   * Whether to override existing primitive values in the source with values from the target.
   * If false, existing primitive values are preserved.
   * @default false
   */
  force?: boolean;
}

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Deeply merges two values (objects, arrays, or primitives).
 *
 * Behavior:
 * - If both values are arrays, they are concatenated.
 * - If both values are objects, they are merged recursively.
 * - If encounter a primitive value, it is overridden only if `force` is set to true.
 * - If a key exists in target but not in source, it is added to the result.
 *
 * @param source - The source value to merge from
 * @param target - The target value to merge with
 * @param options - Merge configuration options
 * @returns The merged result
 *
 * @example
 * ```typescript
 * merge({ a: 1 }, { a: 2 }) // { a: 1 }
 * merge({ a: 1 }, { a: 2 }, { force: true }) // { a: 2 }
 * merge({ a: [1] }, { a: [2] }) // { a: [1, 2] }
 * merge({ a: { b: 1 } }, { a: { c: 2 } }) // { a: { b: 1, c: 2 } }
 * ```
 */
export function merge(source: unknown, target: unknown, options: MergeOptions = {}): unknown {
  if (target === undefined) {
    return source;
  }
  if (source === undefined) {
    return target;
  }

  if (isArray(source) && isArray(target)) {
    return [...source, ...target];
  }
  if (isRecord(source) && isRecord(target)) {
    const overrides = Object.entries(target).map(
      ([key, value]) =>
        [
          key,
          Object.prototype.hasOwnProperty.call(source, key)
            ? merge(source[key], value, options)
            : value,
        ] as const
    );
    return { ...source, ...Object.fromEntries(overrides) };
  }

  return options.force ? target : source;
}
