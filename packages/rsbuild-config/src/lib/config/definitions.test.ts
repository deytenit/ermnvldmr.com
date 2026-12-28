import { describe, expect, it, vi } from 'vitest';

import { buildDefinitions } from './definitions.js';
import { previewDefinitions } from './preview.js';

describe('lib/config/definitions', () => {
  it('keeps CSR platforms out of compile-time flags', () => {
    expect(buildDefinitions({ search: true, comments: false })).toEqual({
      'FLAGS.search': true,
      'FLAGS.comments': false,
    });
  });

  const platforms: ('mobile' | 'desktop')[] = ['mobile', 'desktop'];
  it.each(platforms)('sets mutually exclusive values for %s', (target) => {
    expect(buildDefinitions({}, target)).toEqual({
      MOBILE: target === 'mobile',
      DESKTOP: target === 'desktop',
    });
  });

  it('rejects invalid external inputs', () => {
    const call = (flags: unknown, platform?: unknown) => {
      Reflect.apply(buildDefinitions, undefined, [flags, platform]);
    };
    for (const flags of [
      null,
      [],
      42,
      new Date(),
      { visible: 'false' },
      { 'a.b': true },
      { '2x': false },
      { [Symbol('flag')]: true },
    ]) {
      expect(() => call(flags)).toThrow(TypeError);
    }
    expect(() => call({}, 'tablet')).toThrow(TypeError);
  });

  it('sets preview values without changing the app build', () => {
    try {
      vi.stubEnv('PLATFORM', undefined);
      expect(previewDefinitions()).toEqual({ MOBILE: false, DESKTOP: true });
      vi.stubEnv('PLATFORM', 'mobile');
      expect(previewDefinitions({ sample: false })).toEqual({
        MOBILE: true,
        DESKTOP: false,
        'FLAGS.sample': false,
      });
      vi.stubEnv('PLATFORM', 'desktop');
      expect(previewDefinitions()).toEqual({ MOBILE: false, DESKTOP: true });
      vi.stubEnv('PLATFORM', 'tablet');
      expect(() => previewDefinitions()).toThrow(TypeError);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
