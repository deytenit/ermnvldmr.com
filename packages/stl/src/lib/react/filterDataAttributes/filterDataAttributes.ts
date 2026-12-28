import type { DataAttributes } from '../../types/dataAttributes.js';

const isDataAttribute = (key: string): key is `data-${string}` => key.startsWith('data-');

/**
 * Filters and extracts all `data-*` attributes from a props object.
 *
 * @param props - Source props object.
 * @returns An object containing only the `data-*` attributes.
 *
 * @example
 * ```typescript
 * const dataAttrs = filterDataAttributes(props);
 * ```
 */
export function filterDataAttributes<T extends object>(props: T): DataAttributes {
  const result: DataAttributes = {};
  for (const key in props) {
    if (Object.prototype.hasOwnProperty.call(props, key) && isDataAttribute(key)) {
      const value: unknown = props[key];
      if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean' ||
        value === undefined
      ) {
        result[key] = value;
      }
    }
  }
  return result;
}
