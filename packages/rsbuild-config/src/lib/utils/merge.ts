import type { RsbuildConfig } from '@rsbuild/core';

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Concatenates lists and merges nested settings, retaining defaults for omitted values.
 *
 * @example
 * mergeValue([1], [2]) // [1, 2]
 */
function mergeValue(source: unknown, target: unknown): unknown {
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
            ? mergeValue(source[key], value)
            : value,
        ] as const
    );
    return { ...source, ...Object.fromEntries(overrides) };
  }

  return target;
}

/**
 * Combines Rsbuild defaults with service-specific overrides without mutating either.
 *
 * @example
 * const config = mergeConfig(defaults, { output: { target: 'web' } });
 */
export function mergeConfig<T extends RsbuildConfig>(
  source: RsbuildConfig,
  target: T
): RsbuildConfig {
  const merged = mergeValue(source, target);
  if (!isRecord(merged)) {
    throw new TypeError('Expected an Rsbuild configuration object');
  }
  return merged;
}
