import { resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { defineCSRServiceConfig } from './csrServiceConfig.js';

const platformEntry = resolve('platform.ts');
const flags = { first: true, second: false };
const entry = { index: './index.ts', error: './error.ts' };

describe('lib/config/csrServiceConfig', () => {
  it('prepends the detector and only defines service flags and caller constants', () => {
    const config = defineCSRServiceConfig({
      flags,
      platformEntry,
      source: { entry, preEntry: './global.css', define: { LOCALE: '"en"' } },
    });
    expect(config.source?.entry).toEqual(entry);
    expect(config.source?.preEntry).toEqual([platformEntry, './global.css']);
    expect(config.source?.define).toEqual({
      LOCALE: '"en"',
      'FLAGS.first': true,
      'FLAGS.second': false,
    });
  });

  it('preserves the full caller pre-entry order', () => {
    const preEntry = ['./one.ts', './two.ts'];
    const config = defineCSRServiceConfig({ flags, platformEntry, source: { entry, preEntry } });
    expect(config.source?.preEntry).toEqual([platformEntry, ...preEntry]);
  });

  it('rejects a relative platform entry', () => {
    expect(() => defineCSRServiceConfig({ flags, platformEntry: './platform.ts' })).toThrow(
      /absolute/
    );
  });

  it.each(['MOBILE', 'DESKTOP', 'FLAGS', 'FLAGS.other'])('rejects reserved %s', (key) => {
    expect(() =>
      defineCSRServiceConfig({ flags, platformEntry, source: { define: { [key]: true } } })
    ).toThrow(/reserved/);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('appends production analytics once without adding the SSG plugin', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const script = { tag: 'script', attrs: { src: '/trace.js' } };
    const theme = { tag: 'style', children: 'body {}' };
    const config = defineCSRServiceConfig({
      flags,
      platformEntry,
      html: { tags: [theme] },
      analytics: [{ name: 'tracker', getHtmlTags: (production) => (production ? [script] : []) }],
    });
    expect(config.html?.tags).toEqual([theme, script]);
    expect(config.plugins).not.toContainEqual(
      expect.objectContaining({ name: 'ermnvldmr:ssg-plugin' })
    );
  });
});
