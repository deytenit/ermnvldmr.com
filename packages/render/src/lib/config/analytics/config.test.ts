// @vitest-environment node
import { resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { umamiAnalytics } from './umami.js';
import { defineCSRServiceConfig } from '../csrServiceConfig.js';
import { defineSSGServiceConfig } from '../ssgServiceConfig.js';

describe('lib/config/analytics/config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(['csr', 'ssg', 'split'])(
    'preserves %s scripts and copy settings with error tracking',
    (mode) => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('PLATFORM', 'desktop');
      const script = { tag: 'script', attrs: { src: '/theme.js' }, publicPath: false };
      const assets = { from: 'assets', to: 'assets' };
      const options = { concurrency: 1 };
      const provider = umamiAnalytics({ websiteId: 'site', serverUrl: '/trace', errors: true });
      const asset = provider.assets?.[0];
      if (!asset) {
        throw new Error('Missing error bootstrap asset');
      }
      expect(asset.to).toContain('umami-errors.');
      const base = {
        html: { tags: script },
        output: { copy: { patterns: [assets], options } },
        analytics: [provider],
      };
      const config =
        mode === 'csr'
          ? defineCSRServiceConfig({ ...base, flags: {}, platformEntry: resolve('platform.ts') })
          : defineSSGServiceConfig(
              mode === 'split' ? { ...base, flags: {}, platforms: ['mobile', 'desktop'] } : base
            );

      expect(config.output?.copy).toEqual({
        patterns: [assets, asset],
        options,
      });
      const tags = config.html?.tags;
      if (!Array.isArray(tags)) {
        throw new Error('Missing tags');
      }
      expect(tags[0]).toEqual(script);
      const inject = tags[1];
      if (typeof inject !== 'function') {
        throw new Error('Missing analytics');
      }
      expect(
        inject([], { hash: '', entryName: 'index', outputName: 'index.html', publicPath: '/' })
      ).toMatchObject([{ attrs: { src: asset.to } }, { attrs: { src: '/trace/script.js' } }]);
      expect(base.output.copy.patterns).toEqual([assets]);
    }
  );
});
