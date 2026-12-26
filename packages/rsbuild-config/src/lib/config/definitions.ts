/** Fixed platform of one prerendered build. */
export type Platform = 'mobile' | 'desktop';

/**
 * Keeps caller definitions from overriding platform and service flag values.
 * @example
 * validateServiceDefinitions({ VERSION: '"1"' });
 */
export function validateServiceDefinitions(define: Readonly<Record<string, unknown>>) {
  for (const key of Object.keys(define)) {
    if (/^(MOBILE|DESKTOP|FLAGS)(\.|$)/.test(key)) {
      throw new TypeError('Cannot define reserved key ' + key);
    }
  }
}

/**
 * Rejects class instances and non-record values from untyped build configurations.
 * @example
 * validateFlagRecord({ search: true });
 */
function validateFlagRecord(flags: unknown) {
  if (!flags || typeof flags !== 'object' || Array.isArray(flags)) {
    throw new TypeError('Expected a flag record');
  }
  const prototype: unknown = Object.getPrototypeOf(flags);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError('Expected a plain flag record');
  }
}

/**
 * Creates literal replacements for direct service flag and split-platform reads.
 * @example
 * buildDefinitions({ search: true }, 'mobile');
 */
export function buildDefinitions(
  flags: Readonly<Record<string, boolean>>,
  platform?: Platform
): Record<string, boolean> {
  validateFlagRecord(flags);

  const definitions: Record<string, boolean> = {};
  for (const key of Reflect.ownKeys(flags)) {
    if (typeof key !== 'string' || !/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) {
      throw new TypeError('Invalid build flag name ' + String(key));
    }
    const value = flags[key];
    if (typeof value !== 'boolean') {
      throw new TypeError('Expected a boolean for build flag ' + key);
    }
    definitions['FLAGS.' + key] = value;
  }

  if (platform !== undefined) {
    if (!['mobile', 'desktop'].includes(platform)) {
      throw new TypeError('Invalid platform');
    }
    definitions.MOBILE = platform === 'mobile';
    definitions.DESKTOP = platform === 'desktop';
  }
  return definitions;
}
