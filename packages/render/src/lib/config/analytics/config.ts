import type { AnalyticsProvider } from './types.js';
import type { RsbuildConfig } from '@rsbuild/core';

/**
 * Append enabled tracker tags without replacing service HTML settings.
 * @example
 * withAnalytics(base, analytics);
 */
export function withAnalytics(
  base: RsbuildConfig,
  providers: AnalyticsProvider[] = []
): RsbuildConfig {
  const production = process.env.NODE_ENV === 'production';
  const copy: { from: string; to: string }[] = [];
  const tags = providers.flatMap((provider) => {
    const scripts = provider.getHtmlTags(production);
    if (scripts.length && provider.assets) {
      copy.push(...provider.assets);
    }
    return scripts;
  });
  if (!tags.length) {
    return base;
  }

  const existing = base.html?.tags ?? [];
  const scripts = Array.isArray(existing) ? existing : [existing];
  if (!copy.length) {
    return { ...base, html: { ...base.html, tags: [...scripts, ...tags] } };
  }

  const assets = base.output?.copy ?? [];
  const combined = Array.isArray(assets)
    ? [...assets, ...copy]
    : { ...assets, patterns: [...assets.patterns, ...copy] };

  // Rsbuild writes the prefixed URL back to each tag. Reusing it doubles the prefix on later pages.
  return {
    ...base,
    html: {
      ...base.html,
      tags: [...scripts, (current) => [...current, ...tags.map((tag) => ({ ...tag }))]],
    },
    output: { ...base.output, copy: combined },
  };
}
