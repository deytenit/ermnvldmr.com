import { isAbsolute } from 'node:path';

import {
  buildDefinitions,
  defineServiceConfig,
  validateServiceDefinitions,
} from '@ermnvldmr/rsbuild-config/dev';

import type { RsbuildConfig } from '@rsbuild/core';

/**
 * Single-build browser service options.
 * @example
 * const options: CSRServiceConfigOptions = { flags: {}, platformEntry: '/app/platform.ts' };
 */
export interface CSRServiceConfigOptions extends RsbuildConfig {
  flags: Readonly<Record<string, boolean>>;
  platformEntry: string;
}

/**
 * Run the browser bootstrap before every page and compile service flags.
 * @example
 * defineCSRServiceConfig({ flags: {}, platformEntry: '/app/platform.ts' });
 */
export function defineCSRServiceConfig(config: CSRServiceConfigOptions): RsbuildConfig {
  const { flags, platformEntry, source = {}, ...rest } = config;
  if (!isAbsolute(platformEntry)) throw new TypeError('Expected an absolute platformEntry');
  const { preEntry = [], define = {} } = source;
  validateServiceDefinitions(define);
  return defineServiceConfig({
    ...rest,
    source: {
      ...source,
      preEntry: [platformEntry, ...(typeof preEntry === 'string' ? [preEntry] : preEntry)],
      define: { ...define, ...buildDefinitions(flags) },
    },
  });
}
