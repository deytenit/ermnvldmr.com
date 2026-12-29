import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import type { AnalyticsHtmlTag, AnalyticsProvider } from './types.js';

/**
 * Configuration options for the Umami Analytics provider.
 */
export interface UmamiAnalyticsOptions {
  /** Base URL of the Umami server (e.g., 'https://umami.ermnvldmr.com'). */
  serverUrl: string;
  /** Unique website ID UUID assigned by Umami. */
  websiteId: string;
  /** Comma-separated list of allowed domains (e.g., 'ermnvldmr.com,www.ermnvldmr.com'). */
  domains?: string;
  /** Custom tracker script name. Defaults to 'script.js'. */
  scriptName?: string;
  /** Whether to respect the browser's Do Not Track setting. Defaults to true. */
  doNotTrack?: boolean;
  /** Omit the query string when tracking page URLs and referrers. Defaults to true. */
  excludeSearch?: boolean;
  /** Omit the fragment when tracking page URLs and referrers. Defaults to true. */
  excludeHash?: boolean;
  /** Optional data tag for event categorization. */
  tag?: string;
  /** Optional custom host URL for event endpoint. */
  hostUrl?: string;
  /** Whether to auto-track page views. Defaults to true. */
  autoTrack?: boolean;
  /** Whether to enable automatic client-side error tracking (Umami v3.5+). Defaults to false. */
  errors?: boolean;
  /** Send supported page performance measurements. */
  performance?: boolean;
  /** Optional release version tag for error tracking (e.g., '1.2.0'). */
  release?: string;
  /** Optional environment name for error tracking (e.g., 'production'). */
  environment?: string;
  /** Whether to force tag injection in non-production builds. Defaults to false. */
  force?: boolean;
}

const errorBootstrap = () => {
  const from = createRequire(import.meta.url).resolve('@ermnvldmr/error/umami.js');
  const hash = createHash('sha256').update(readFileSync(from)).digest('hex').slice(0, 12);
  return { from, to: `static/js/umami-errors.${hash}.js` };
};

/**
 * Creates an Umami Analytics provider for CSR and SSG service configurations.
 *
 * Automatically produces `<script>` tags in production builds and suppresses
 * injection in development to keep analytics clean.
 *
 * @param options - Umami configuration options.
 * @returns An AnalyticsProvider instance for Umami.
 *
 * @example
 * ```typescript
 * import { defineSSGServiceConfig, umamiAnalytics } from '@ermnvldmr/render/ssg/dev';
 *
 * export default defineSSGServiceConfig({
 *   analytics: [
 *     umamiAnalytics({
 *       serverUrl: 'https://umami.ermnvldmr.com',
 *       websiteId: '4fca5ac2-4fe4-4626-b708-933c37bfe918',
 *       domains: 'ermnvldmr.com,www.ermnvldmr.com',
 *       doNotTrack: true,
 *     }),
 *   ],
 * });
 * ```
 */
export function umamiAnalytics(options: UmamiAnalyticsOptions): AnalyticsProvider {
  const bootstrap = options.errors ? errorBootstrap() : undefined;
  return {
    name: 'umami',
    assets: bootstrap ? [bootstrap] : [],
    getHtmlTags: (isProduction: boolean): AnalyticsHtmlTag[] => {
      if (!isProduction && !options.force) {
        return [];
      }

      const serverUrl = options.serverUrl.replace(/\/+$/, '');
      const scriptName = options.scriptName ?? 'script.js';
      const scriptSrc = `${serverUrl}/${scriptName}`;

      const attrs: Record<string, string | boolean | undefined> = {
        defer: true,
        src: scriptSrc,
        ...(!bootstrap && { 'data-website-id': options.websiteId }),
        'data-salt-rotation': 'hourly',
      };

      if (options.performance) {
        attrs['data-performance'] = 'true';
      }

      if (options.domains) {
        attrs['data-domains'] = options.domains;
      }

      if (options.doNotTrack !== false) {
        attrs['data-do-not-track'] = 'true';
      }

      if (options.excludeSearch !== false) {
        attrs['data-exclude-search'] = 'true';
      }

      if (options.excludeHash !== false) {
        attrs['data-exclude-hash'] = 'true';
      }

      if (options.tag) {
        attrs['data-tag'] = options.tag;
      }

      if (options.hostUrl) {
        attrs['data-host-url'] = options.hostUrl;
      }

      if (options.autoTrack === false) {
        attrs['data-auto-track'] = 'false';
      }

      if (options.release) {
        attrs['data-release'] = options.release;
      }

      if (options.environment) {
        attrs['data-environment'] = options.environment;
      }

      const tags: AnalyticsHtmlTag[] = [];
      if (bootstrap) {
        tags.push({
          tag: 'script',
          head: true,
          append: false,
          attrs: {
            defer: true,
            src: bootstrap.to,
            'data-collector': options.hostUrl ?? serverUrl,
            'data-website-id': options.websiteId,
          },
        });
      }
      tags.push({
        tag: 'script',
        attrs,
        head: true,
        publicPath: false,
        append: bootstrap ? false : undefined,
      });
      return tags;
    },
  };
}
