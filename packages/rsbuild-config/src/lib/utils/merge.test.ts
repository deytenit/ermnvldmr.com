import { describe, expect, it } from 'vitest';

import { mergeConfig } from './merge.js';

describe('lib/utils/merge', () => {
  it('merges nested settings and appends entries without changing either configuration', () => {
    const base = {
      source: { include: ['base'] },
      output: { distPath: { root: 'dist', css: 'styles' } },
    };
    const override = {
      source: { include: ['service'] },
      output: { distPath: { root: 'site', css: undefined } },
    };
    expect(mergeConfig(base, override)).toEqual({
      source: { include: ['base', 'service'] },
      output: { distPath: { root: 'site', css: 'styles' } },
    });
    expect(base.source.include).toEqual(['base']);
    expect(override.source.include).toEqual(['service']);
    expect(base.output.distPath.root).toBe('dist');
  });
});
