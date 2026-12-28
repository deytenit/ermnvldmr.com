const nativeError: ErrorConstructor & { isError?: (value: unknown) => boolean } = Error;

/**
 * Recognize errors from other windows without treating arbitrary tagged objects as errors.
 * @example
 * if (isError(value)) return value;
 */
export function isError(value: unknown): value is Error {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  try {
    if (nativeError.isError) {
      return nativeError.isError(value);
    }
    return (
      value instanceof Error ||
      (!(Symbol.toStringTag in value) && Object.prototype.toString.call(value) === '[object Error]')
    );
  } catch {
    // A revoked proxy can throw during a prototype or property check.
    return false;
  }
}
