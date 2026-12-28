import { describe, expect, expectTypeOf, it } from 'vitest';

import { BaseError, InvalidArgumentError, InvariantError, isError, toError } from './index.js';

/** Application-defined error context. */
interface PageMetadata {
  page: string;
  phase: 'mount' | 'hydrate';
}

class PageError extends BaseError.named('PageError')<PageMetadata> {}

describe('index', () => {
  it('keeps stable names and typed local context across workspaces', () => {
    const cause = new TypeError('bad input');
    const error = new PageError('Failed', { cause, metadata: { page: 'home', phase: 'mount' } });
    expectTypeOf(error.name).toEqualTypeOf<'PageError'>();
    expectTypeOf(error.metadata).toEqualTypeOf<Readonly<PageMetadata>>();
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(BaseError);
    expect(error).toBeInstanceOf(PageError);
    expect(error.name).toBe('PageError');
    expect(error.cause).toBe(cause);
    expect(error.metadata.phase).toBe('mount');
    expect(error.stack).toContain('PageError: Failed');
    expect(Reflect.set(error, 'name', 'OtherError')).toBe(false);
    class EmptyError extends BaseError.named('EmptyError') {}
    expect(new EmptyError('Missing').metadata).toBeUndefined();
  });

  it('provides argument and invariant errors', () => {
    const argument = new InvalidArgumentError('Bad offset', {
      metadata: { argument: 'offset', expected: 'positive integer' },
    });
    const invariant = new InvariantError('Missing root', {
      metadata: { invariant: '#root exists' },
    });
    expect(argument.name).toBe('InvalidArgumentError');
    expect(invariant.name).toBe('InvariantError');
    expect(toError(argument)).toBe(argument);
  });

  it.each([
    '',
    'Error',
    'error',
    'Page',
    'User1Error',
    'A Error',
    '/Error',
    'A'.repeat(196) + 'Error',
  ])('rejects invalid class name %s', (name) => {
    expect(() => BaseError.named(name)).toThrow(TypeError);
  });

  it('wraps unknown values without inspecting or fabricating a stack for them', () => {
    const thrown = {
      toString: () => {
        throw new Error('private');
      },
    };
    expect(toError(thrown).cause).toBe(thrown);
    expect(toError(thrown).message).toBe('Non-Error exception');
    expect(toError('problem')).toMatchObject({ message: 'problem', cause: 'problem', stack: '' });
  });

  it('narrows unknown values to the class that performed the check', () => {
    class RouteError extends PageError {
      readonly route = '/home';
    }
    const value: unknown = new RouteError('Failed', {
      metadata: { page: 'home', phase: 'hydrate' },
    });
    if (!RouteError.is(value)) {
      throw new Error('Expected the original RouteError');
    }
    expectTypeOf(value).toEqualTypeOf<RouteError>();
    expect(value.route).toBe('/home');
    expect(PageError.is(value)).toBe(true);
    expect(BaseError.is(value)).toBe(true);
    expect(isError(value)).toBe(true);
    expect(InvalidArgumentError.is(value)).toBe(false);
    expect(InvariantError.is(value)).toBe(false);
  });

  it('does not trust an error name, copied prototype or hostile object', () => {
    class OtherError extends BaseError.named('PageError') {}
    const proxy = Proxy.revocable({}, {});
    proxy.revoke();
    for (const value of [
      new OtherError('Different class'),
      { name: 'PageError', message: 'Failed' },
      Object.create(PageError.prototype),
      proxy.proxy,
      new Error('PageError'),
      null,
      undefined,
    ]) {
      expect(PageError.is(value)).toBe(false);
    }
    expect(isError(new TypeError())).toBe(true);
    expect(BaseError.is(new Error())).toBe(false);
    expect(isError(proxy.proxy)).toBe(false);
  });
});
