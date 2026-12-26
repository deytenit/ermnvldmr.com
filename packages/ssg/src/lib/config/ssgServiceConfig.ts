import {
  buildDefinitions,
  defineServiceConfig,
  mergeConfig,
  validateServiceDefinitions,
} from '@ermnvldmr/rsbuild-config/dev';

import { ssgPlugin } from './ssg.js';

import type { AnalyticsProvider } from './analytics/types.js';
import type { Platform } from '@ermnvldmr/rsbuild-config/dev';
import type { RsbuildConfig } from '@rsbuild/core';

/**
 * Configuration options for SSG services, extending standard Rsbuild config.
 */
export interface SSGServiceConfigOptions extends RsbuildConfig {
  /**
   * Optional analytics integrations (e.g., Umami, Plausible).
   * Providers generate HTML script tags that are injected into `html.tags` in production builds.
   */
  analytics?: AnalyticsProvider[];
  /** Both production variants for a service that selects HTML at request time. */
  platforms?: readonly Platform[];
  /** Service-local flag values to compile into both renderers. */
  flags?: Readonly<Record<string, boolean>>;
}

/**
 * Defines a complete Rsbuild configuration for SSG services.
 *
 * Wraps `defineServiceConfig` from `@ermnvldmr/rsbuild-config`, pre-injects
 * `ssgPlugin()`, and automatically resolves analytics provider HTML tags for production builds.
 *
 * @param config - Optional Rsbuild configuration overrides with analytics integrations.
 * @returns A complete Rsbuild configuration object.
 *
 * @example
 * ```typescript
 * import { defineSSGServiceConfig, discoverEntries, umamiAnalytics } from '@ermnvldmr/ssg/dev';
 *
 * export default defineSSGServiceConfig({
 *   source: { entry: discoverEntries(import.meta.dirname, './src/app/**\/*.tsx') },
 *   analytics: [
 *     umamiAnalytics({
 *       serverUrl: 'https://umami.ermnvldmr.com',
 *       websiteId: '4fca5ac2-4fe4-4626-b708-933c37bfe918',
 *       domains: 'ermnvldmr.com,www.ermnvldmr.com',
 *     }),
 *   ],
 * });
 * ```
 */
export function defineSSGServiceConfig(config: SSGServiceConfigOptions = {}): RsbuildConfig {
  const { analytics, platforms, flags, ...base } = config;
  const production = process.env.NODE_ENV === 'production';
  const tags = analytics?.flatMap((provider) => provider.getHtmlTags(production)) ?? [];
  const analyticsConfig: RsbuildConfig = tags.length ? { html: { tags } } : {};

  if (platforms === undefined && flags === undefined) {
    return defineServiceConfig(
      mergeConfig(mergeConfig(base, { plugins: [ssgPlugin()] }), analyticsConfig)
    );
  }
  if (
    !Array.isArray(platforms) ||
    platforms.length !== 2 ||
    !platforms.includes('mobile') ||
    !platforms.includes('desktop')
  ) {
    throw new Error('SSG platforms must contain mobile and desktop exactly once');
  }
  if (flags === undefined) throw new Error('Split SSG requires flags');
  const platform = process.env.PLATFORM;
  if (platform !== 'mobile' && platform !== 'desktop') {
    throw new Error('PLATFORM must be mobile or desktop');
  }

  const { source, ...rest } = base;
  const define = source?.define ?? {};
  validateServiceDefinitions(define);
  const configured: unknown = define['process.env.LOCALE'];
  const literal = configured === undefined ? '"en"' : configured;
  if (literal !== '"en"' && literal !== '"ru"') {
    throw new Error('LOCALE must be a quoted en or ru literal');
  }
  const locale = literal === '"ru"' ? 'ru' : 'en';
  const definitions = {
    ...define,
    ...buildDefinitions(flags, platform),
    'process.env.LOCALE': literal,
  };
  const path = base.output?.distPath;
  const root = typeof path === 'string' ? path : (path?.root ?? 'dist');
  const prefix = base.output?.assetPrefix ?? '/';
  const target: RsbuildConfig = {
    plugins: [ssgPlugin({ locale, definitions })],
    source: { ...source, define: definitions },
    output: {
      distPath: { root: `${root.replace(/\/+$/, '')}/${platform}` },
      ...(production && { assetPrefix: `${prefix.replace(/\/+$/, '')}/${platform}/` }),
    },
  };
  return defineServiceConfig(mergeConfig(mergeConfig(rest, target), analyticsConfig));
}
