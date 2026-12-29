/// <reference lib="es2022.error" preserve="true" />

import { isError } from './isError.js';

export { isError };

/** Values suitable for local, structured error metadata. */
export type JSONSerializable =
  | string
  | number
  | boolean
  | null
  | readonly JSONSerializable[]
  | { readonly [key: string]: JSONSerializable };

/** Call and construct signatures have no enumerable keys to check in a mapped type. */
type Callable = ((...args: never[]) => unknown) | (abstract new (...args: never[]) => unknown);

/** Require known fields so a bare object type cannot hide a non-JSON value. */
type JSONRecordFields<T> = keyof T extends never
  ? never
  : T extends JSONSerializable
    ? T
    : { [K in keyof T]: JSONField<T[K]> };

/** Check nested interfaces without requiring a string index signature. */
type JSONField<T> = T extends Callable
  ? never
  : T extends object
    ? JSONRecordFields<T>
    : T extends JSONSerializable
      ? T
      : never;

/** Invalid roots must fail the generic constraint even when there are no keys to map. */
type InvalidRoot<M> = M extends Callable | readonly unknown[]
  ? 'Expected a metadata record'
  : keyof M extends never
    ? 'Expected declared metadata fields'
    : never;

/** Arrays are valid inside a metadata record. */
type MetadataShape<M> = object & { [K in keyof M]: JSONField<M[K]> } & Record<
    InvalidRoot<M>,
    never
  >;

/** A class with declared context always requires that context at construction. */
type ErrorArguments<M> = [M] extends [never]
  ? [options?: ErrorOptions]
  : [options: ErrorOptions & { metadata: M }];

/** Constructor shared by subclasses without exposing host-specific Error statics. */
interface NamedErrorClass<Name extends string> {
  readonly prototype: BaseError & { readonly name: Name };
  readonly is: typeof BaseError.is;
  new <M extends MetadataShape<M> = never>(
    message: string,
    ...args: ErrorArguments<M>
  ): BaseError & {
    readonly name: Name;
    readonly metadata: [M] extends [never] ? undefined : Readonly<M>;
  };
}

/** Shared identity for application errors across workspace packages. */
export abstract class BaseError extends Error {
  declare private readonly baseErrorBrand: void;
  static readonly #instances = new WeakSet<object>();

  private constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    BaseError.#instances.add(this);
  }

  /**
   * Narrow a caught value by constructor identity, including subclasses.
   * @example
   * if (InvalidArgumentError.is(error)) {
   *   console.warn(error.metadata.argument);
   * }
   */
  static is<T extends BaseError>(
    this: { readonly prototype: T; [Symbol.hasInstance](value: unknown): boolean },
    value: unknown
  ): value is T {
    return (
      typeof value === 'object' &&
      value !== null &&
      BaseError.#instances.has(value) &&
      value instanceof this
    );
  }

  /**
   * Fix the public error name independently of bundler class renaming.
   * @example
   * class PageError extends BaseError.named('PageError')<{ page: string }> {}
   */
  static named<const Name extends string>(name: Name): NamedErrorClass<Name> {
    if (name.length > 200 || !/^[A-Z][a-zA-Z]*Error$/.test(name)) {
      throw new TypeError('Expected a PascalCase name ending in Error (maximum 200 letters)');
    }

    return class NamedError<M extends MetadataShape<M> = never> extends BaseError {
      declare readonly name: Name;
      declare readonly metadata: [M] extends [never] ? undefined : Readonly<M>;

      constructor(message: string, ...[options]: ErrorArguments<M>) {
        super(message, options);
        Object.defineProperties(this, {
          name: { value: name },
          metadata: { value: options && 'metadata' in options ? options.metadata : undefined },
        });
      }
    };
  }
}

/** An input failed a caller-facing requirement. */
export class InvalidArgumentError extends BaseError.named('InvalidArgumentError')<{
  argument: string;
  expected: string;
}> {}

/** An assumption about internal application state no longer holds. */
export class InvariantError extends BaseError.named('InvariantError')<{ invariant: string }> {}

/**
 * Preserve native errors and keep unrecognized thrown values local as their cause.
 * @example
 * const error = toError('Unavailable');
 */
export function toError(value: unknown): Error {
  if (isError(value)) {
    return value;
  }
  const error = new Error(typeof value === 'string' ? value : 'Non-Error exception', {
    cause: value,
  });
  error.stack = '';
  return error;
}
