// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { createRsbuild } from '@rsbuild/core';
import { pluginMdx } from '@rsbuild/plugin-mdx';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { defineSSGServiceConfig } from './ssgServiceConfig.js';

import type { SSGServiceConfigOptions } from './ssgServiceConfig.js';

const split: SSGServiceConfigOptions = {
  platforms: ['mobile', 'desktop'],
  flags: { enabled: true, disabled: false },
};

describe('lib/config/ssgServiceConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    'MOBILE',
    'DESKTOP',
    'FLAGS',
    'FLAGS.enabled',
    'FLAGS.other',
    'MOBILE.extra',
    'DESKTOP.extra',
  ])('rejects reserved %s in caller definitions', (key) => {
    vi.stubEnv('PLATFORM', 'mobile');
    expect(() => defineSSGServiceConfig({ ...split, source: { define: { [key]: true } } })).toThrow(
      /reserved/
    );
  });

  it('rejects definitions that cannot be sent to the SSR compiler', () => {
    vi.stubEnv('PLATFORM', 'mobile');
    expect(() =>
      defineSSGServiceConfig({ ...split, source: { define: { EXTRA: () => true } } })
    ).toThrow(/source.define/);
  });

  it('renders the same definitions and MDX frontmatter in HTML and browser code', async () => {
    vi.stubEnv('PLATFORM', 'mobile');
    vi.stubEnv('NODE_ENV', 'production');
    const root = await mkdtemp(join(process.cwd(), '.ssg-test-'));
    try {
      const entry = join(root, 'index.js');
      const template = join(root, 'index.html');
      await writeFile(join(root, 'article.mdx'), '---\ntitle: Article\n---\n');
      await writeFile(template, '<html><body><div id="root"></div></body></html>');
      await writeFile(
        entry,
        `
        import { frontmatter } from './article.mdx';
        export default function Page() {
          return [frontmatter.title, process.env.LOCALE, MOBILE, DESKTOP, FLAGS.enabled, FLAGS.disabled,
            EXTRA, ZERO, OFF, OPTIONS.labels.join('-'), PATTERN.test('ab')].join(':');
        }
        if (typeof window !== 'undefined') window.result = Page();
      `
      );
      const app = await createRsbuild({
        rsbuildConfig: defineSSGServiceConfig({
          ...split,
          plugins: [
            pluginMdx({
              mdxLoaderOptions: {
                remarkPlugins: [remarkFrontmatter, [remarkMdxFrontmatter, { name: 'frontmatter' }]],
              },
            }),
          ],
          html: { template },
          source: {
            entry: { index: entry },
            define: {
              'process.env.LOCALE': '"ru"',
              EXTRA: '"custom"',
              ZERO: 0,
              OFF: false,
              OPTIONS: { labels: ['"a"', '"b"'] },
              PATTERN: /^a/,
            },
          },
          output: { distPath: { root: join(root, 'dist'), js: '.' }, filename: { js: 'index.js' } },
        }),
      });
      app.removePlugins(['rsbuild:type-check']);
      const build = await app.build();
      await build.close();
      const dist = join(root, 'dist/mobile');
      const window = {};
      runInNewContext(await readFile(join(dist, 'index.js'), 'utf8'), { window });
      const expected = 'Article:ru:true:false:true:false:custom:0:false:a-b:true';
      expect(window).toEqual({ result: expected });
      expect(await readFile(join(dist, 'index.html'), 'utf8')).toContain(
        `<div id="root">${expected}</div>`
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 30_000);

  it.each(['mobile', 'desktop'])('keeps locale and scopes the %s build', (platform) => {
    vi.stubEnv('PLATFORM', platform);
    vi.stubEnv('NODE_ENV', 'production');
    const config = defineSSGServiceConfig({
      ...split,
      source: { define: { 'process.env.LOCALE': '"ru"', EXTRA: '1' } },
      output: { distPath: { root: 'dist/ru', css: 'static/styles' }, assetPrefix: '/ru/' },
    });
    expect(config.source?.define).toMatchObject({
      'process.env.LOCALE': '"ru"',
      EXTRA: '1',
      MOBILE: platform === 'mobile',
      DESKTOP: platform === 'desktop',
      'FLAGS.enabled': true,
      'FLAGS.disabled': false,
    });
    expect(config.output).toMatchObject({
      distPath: { root: `dist/ru/${platform}`, css: 'static/styles', font: 'static/font' },
      assetPrefix: `/ru/${platform}/`,
    });
  });

  it('matches localized assets after preview strips the server base', async () => {
    vi.stubEnv('PLATFORM', 'mobile');
    vi.stubEnv('NODE_ENV', 'production');
    const app = await createRsbuild({
      rsbuildConfig: defineSSGServiceConfig({
        ...split,
        server: { base: '/en' },
        output: { assetPrefix: '/en/' },
        source: { entry: { index: './src/index.ts' } },
        tools: { htmlPlugin: false },
      }),
    });

    await app.initConfigs({ action: 'preview' });
    expect(app.getNormalizedConfig().output.assetPrefix).toBe('/mobile/');
  });

  it('keeps a nonlocalized target independent of the shell locale', () => {
    vi.stubEnv('PLATFORM', 'desktop');
    vi.stubEnv('LOCALE', 'ru');
    vi.stubEnv('NODE_ENV', 'production');
    const config = defineSSGServiceConfig(split);
    expect(config.source?.define?.['process.env.LOCALE']).toBe('"en"');
    expect(config.output).toMatchObject({
      distPath: { root: 'dist/desktop' },
      assetPrefix: '/desktop/',
    });
  });

  it('keeps dev routes while setting the platform before compilation', () => {
    vi.stubEnv('PLATFORM', 'mobile');
    vi.stubEnv('NODE_ENV', 'development');
    const config = defineSSGServiceConfig({
      ...split,
      server: { base: '/en' },
      output: { assetPrefix: '/en/' },
    });
    expect(config.server?.base).toBe('/en');
    expect(config.output?.assetPrefix).toBe('/en/');
    expect(config.source?.define).toMatchObject({ MOBILE: true, DESKTOP: false });
  });

  it.each([undefined, '', 'tablet', '../mobile'])('rejects PLATFORM=%s', (value) => {
    vi.stubEnv('PLATFORM', value);
    expect(() => defineSSGServiceConfig(split)).toThrow(/PLATFORM/);
  });

  it('rejects a partial opt-in, inconsistent lists and invalid locale expressions', () => {
    vi.stubEnv('PLATFORM', 'mobile');
    expect(() => defineSSGServiceConfig({ flags: {} })).toThrow(/platforms/);
    expect(() => defineSSGServiceConfig({ platforms: ['mobile', 'desktop'] })).toThrow(/flags/);
    expect(() => defineSSGServiceConfig({ ...split, platforms: ['mobile'] })).toThrow(/platforms/);
    expect(() => defineSSGServiceConfig({ ...split, platforms: ['mobile', 'mobile'] })).toThrow(
      /platforms/
    );
    expect(() =>
      defineSSGServiceConfig({ ...split, source: { define: { 'process.env.LOCALE': '42' } } })
    ).toThrow(/LOCALE/);
  });

  it('leaves legacy services unsplit', () => {
    vi.stubEnv('PLATFORM', undefined);
    const config = defineSSGServiceConfig({
      source: { define: { 'FLAGS.custom': true } },
      output: { distPath: { root: 'dist/base' } },
    });
    expect(config.output?.distPath).toMatchObject({ root: 'dist/base' });
    expect(config.source?.define).toEqual({ 'FLAGS.custom': true });
  });
});
