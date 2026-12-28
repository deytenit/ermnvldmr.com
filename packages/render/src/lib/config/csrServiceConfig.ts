import { isAbsolute } from 'node:path';

import {
  buildDefinitions,
  defineServiceConfig,
  validateServiceDefinitions,
} from '@ermnvldmr/rsbuild-config/dev';

import { withAnalytics } from './analytics/config.js';

import type { AnalyticsProvider } from './analytics/types.js';
import type { RsbuildConfig } from '@rsbuild/core';

/**
 * Single-build browser service options.
 * @example
 * const options: CSRServiceConfigOptions = { flags: {}, platformEntry: '/app/platform.ts' };
 */
export interface CSRServiceConfigOptions extends RsbuildConfig {
  flags: Readonly<Record<string, boolean>>;
  platformEntry: string;
  analytics?: AnalyticsProvider[];
}

/**
 * Run the browser bootstrap before every page and compile service flags.
 * @example
 * defineCSRServiceConfig({ flags: {}, platformEntry: '/app/platform.ts' });
 */
export function defineCSRServiceConfig(config: CSRServiceConfigOptions): RsbuildConfig {
  const { flags, platformEntry, analytics, source = {}, ...rest } = config;
  if (!isAbsolute(platformEntry)) {
    throw new TypeError('Expected an absolute platformEntry');
  }
  const { preEntry = [], define = {} } = source;
  validateServiceDefinitions(define);
  const base: RsbuildConfig = {
    ...rest,
    source: {
      ...source,
      preEntry: [platformEntry, ...(typeof preEntry === 'string' ? [preEntry] : preEntry)],
      define: { ...define, ...buildDefinitions(flags) },
    },
  };
  return defineServiceConfig(withAnalytics(base, analytics));
}
