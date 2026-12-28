import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { serialize } from 'node:v8';

import React from 'react';

import { getPageOptions } from '../core/createPage.js';

import type { RsbuildPlugin } from '@rsbuild/core';

/**
 * Escapes HTML special characters for safe injection into markup.
 *
 * @param str - The raw string to escape.
 * @returns The escaped HTML string.
 * @example
 * ```ts
 * escapeHtml('<script>alert("xss")</script>');
 * ```
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** The Critters package does not expose its declarations through its exports map. */
type CrittersConstructor = new (options: {
  path: string;
  publicPath: string;
  preload: false;
  inlineFonts: boolean;
  pruneSource: boolean;
  reduceInlineStyles: boolean;
  allowRules: RegExp[];
}) => { process(html: string): Promise<string> };

const isCrittersConstructor = (value: unknown): value is CrittersConstructor => {
  if (typeof value !== 'function') {
    return false;
  }
  const prototype: unknown = value.prototype;
  return (
    typeof prototype === 'object' &&
    prototype !== null &&
    'process' in prototype &&
    typeof prototype.process === 'function'
  );
};

const isPageComponent = (value: unknown): value is React.ComponentType => {
  if (typeof value === 'function') {
    return true;
  }
  if (typeof value !== 'object' || value === null || !('$$typeof' in value)) {
    return false;
  }
  return (
    value.$$typeof === Symbol.for('react.memo') ||
    value.$$typeof === Symbol.for('react.forward_ref') ||
    value.$$typeof === Symbol.for('react.lazy')
  );
};

const SSR_RUNNER_SCRIPT = `
import { buffer } from 'node:stream/consumers';
import { deserialize } from 'node:v8';
import { createRsbuild } from '@rsbuild/core';

async function main() {
  const entries = JSON.parse(process.argv[1]);
  const ssrDistPath = process.argv[2];
  const locale = process.argv[3];
  // On Node 20, readFileSync(0) can break subsequent MDX imports through pnpm symlinks.
  const definitions = deserialize(await buffer(process.stdin));

  const plugins = [];
  try {
    const { pluginMdx } = await import('@rsbuild/plugin-mdx');
    const { default: remarkFrontmatter } = await import('remark-frontmatter');
    const { default: remarkMdxFrontmatter } = await import('remark-mdx-frontmatter');

    plugins.push(
      pluginMdx({
        mdxLoaderOptions: {
          remarkPlugins: [remarkFrontmatter, [remarkMdxFrontmatter, { name: 'frontmatter' }]],
        },
      })
    );
  } catch (_err) {
    // MDX plugins not installed or needed in this service
  }

  if (locale !== 'en') {
    plugins.push({
      name: 'ermnvldmr:ssr-locale-mdx-replacement',
      setup(api) {
        api.modifyRspackConfig((config, { rspack }) => {
          config.plugins = [
            ...(config.plugins ?? []),
            new rspack.NormalModuleReplacementPlugin(
              /\\.en\\.mdx$/,
              (resource) => {
                resource.request = resource.request.replace(/\\.en\\.mdx$/, '.' + locale + '.mdx');
              }
            ),
          ];
          return config;
        });
      },
    });
  }

  const ssrBuild = await createRsbuild({
    rsbuildConfig: {
      plugins,
      // Match the web compiler's JSX runtime for components without a React import.
      tools: {
        swc: { jsc: { transform: { react: { runtime: 'automatic' } } } },
        rspack: {
          resolve: {
            conditionNames: ['@ermnvldmr/source', '...'],
          },
        },
      },
      source: {
        entry: entries,
        include: [{ not: /[\\\\/]node_modules[\\\\/]/ }],
        define: {
          ...definitions,
          'process.env.LOCALE': JSON.stringify(locale),
        },
      },
      output: {
        target: 'node',
        distPath: { root: ssrDistPath, js: '.' },
        filename: { js: '[name].cjs' },
        cleanDistPath: false,
        externals: {
          react: 'commonjs react',
          'react-dom': 'commonjs react-dom',
          'react/jsx-runtime': 'commonjs react/jsx-runtime',
          'react/jsx-dev-runtime': 'commonjs react/jsx-dev-runtime',
        },
      },
    },
  });

  await ssrBuild.build();
}

main().catch((err) => {
  console.error('[ssg-runner] SSR build failed:', err);
  process.exit(1);
});
`;

/**
 * Rsbuild plugin for build-time Static Site Generation.
 *
 * After the web build completes:
 * 1. Builds each entry as a Node.js CJS bundle in a private directory via isolated process
 * 2. Renders each entry with react-dom/server renderToString
 * 3. Injects the rendered HTML into the web build's HTML files
 * 4. Runs critters to inline critical CSS and make the main stylesheet async
 * 5. Removes the private directory even if compilation or rendering fails
 *
 * @param target - Locale and literal definitions shared with the web compiler.
 *
 * @example
 * ```typescript
 * ssgPlugin()
 * ```
 */
export function ssgPlugin(target?: {
  locale: string;
  definitions: Readonly<Record<string, unknown>>;
}): RsbuildPlugin {
  let definitions: Buffer;
  try {
    definitions = serialize(target?.definitions ?? {});
  } catch (cause) {
    throw new TypeError('Split SSG requires serializable source.define values', { cause });
  }

  return {
    name: 'ermnvldmr:ssg-plugin',
    setup(api) {
      if (target && api.context.action === 'preview') {
        api.modifyRsbuildConfig(({ server, output }) => {
          // Rsbuild strips the server base before matching preview asset paths.
          const base = server?.base?.replace(/\/+$/, '');
          if (base && output?.assetPrefix?.startsWith(`${base}/`)) {
            output.assetPrefix = output.assetPrefix.slice(base.length);
          }
        });
      }

      api.onAfterBuild(async ({ stats }) => {
        if (!stats) {
          console.warn('[ssg-plugin] No stats available, skipping SSG.');
          return;
        }

        const config = api.getRsbuildConfig();
        const rawEntries = config.source?.entry;

        if (!rawEntries || typeof rawEntries !== 'object' || Array.isArray(rawEntries)) {
          console.warn('[ssg-plugin] source.entry is not an object map, skipping SSG.');
          return;
        }

        const entries: Record<string, string> = {};
        for (const [name, value] of Object.entries(rawEntries)) {
          if (typeof value === 'string') {
            entries[name] = value;
          } else if (typeof value === 'object' && 'import' in value) {
            const entry = Array.isArray(value.import) ? value.import[0] : value.import;
            if (entry) {
              entries[name] = entry;
            }
          }
        }

        const entryNames = Object.keys(entries);
        if (entryNames.length === 0) {
          console.warn('[ssg-plugin] No entries to process, skipping SSG.');
          return;
        }

        const webDistPath = api.context.distPath;
        const locale = target?.locale ?? process.env.LOCALE ?? 'en';
        const ssrDistPath = await fs.mkdtemp(path.join(api.context.rootPath, '.dist-ssr-'));
        try {
          console.log('[ssg-plugin] Building SSR bundles...');
          execFileSync(
            process.execPath,
            [
              '--input-type=module',
              '-e',
              SSR_RUNNER_SCRIPT,
              JSON.stringify(entries),
              ssrDistPath,
              locale,
            ],
            {
              cwd: api.context.rootPath,
              input: definitions,
              stdio: ['pipe', 'inherit', 'inherit'],
              // Rsbuild would start a second, persistent analyzer in the SSR subprocess.
              env: { ...process.env, LOCALE: locale, RSDOCTOR: 'false' },
            }
          );
          console.log('[ssg-plugin] SSR bundles ready.');

          const { renderToString } = await import('react-dom/server');
          const _require = createRequire(import.meta.url);

          const Critters: unknown = _require('critters');
          if (!isCrittersConstructor(Critters)) {
            throw new TypeError('Expected Critters to expose a CSS processor');
          }

          const critters = new Critters({
            path: webDistPath,
            publicPath: config.output?.assetPrefix ?? '/',
            preload: false,
            inlineFonts: false,
            pruneSource: false,
            reduceInlineStyles: false,
            allowRules: [/\.dark/],
          });

          for (const entryName of entryNames) {
            const ssrBundlePath = path.join(ssrDistPath, `${entryName}.cjs`);
            const webHtmlPath = path.join(webDistPath, `${entryName}.html`);

            const resolved = _require.resolve(ssrBundlePath);
            delete _require.cache[resolved];

            const mod: unknown = _require(ssrBundlePath);
            const Component =
              typeof mod === 'object' && mod !== null && 'default' in mod ? mod.default : undefined;
            if (!isPageComponent(Component)) {
              console.warn(
                `[ssg-plugin] Entry "${entryName}" has no default React component — skipping.`
              );
              continue;
            }

            const renderedHtml = renderToString(
              React.createElement(React.StrictMode, null, React.createElement(Component))
            );

            const pageOptions = getPageOptions(Component);

            const source = await fs.readFile(webHtmlPath, 'utf8');
            let injected = source.replace(
              /<div id="root"[^>]*>\s*<\/div>/,
              `<div id="root">${renderedHtml}</div>`
            );

            if (injected === source) {
              console.warn(
                `[ssg-plugin] Could not find <div id="root"> in ${webHtmlPath} — injection skipped.`
              );
            }

            if (pageOptions?.title) {
              injected = injected.replace(
                /<title>[^<]*<\/title>/i,
                `<title>${escapeHtml(pageOptions.title)}</title>`
              );
            }

            if (pageOptions?.description) {
              if (/<meta\s+[^>]*name=["']description["'][^>]*>/i.test(injected)) {
                injected = injected.replace(
                  /<meta\s+[^>]*name=["']description["'][^>]*>/i,
                  `<meta name="description" content="${escapeHtml(pageOptions.description)}">`
                );
              } else {
                injected = injected.replace(
                  /<\/head>/i,
                  `  <meta name="description" content="${escapeHtml(pageOptions.description)}">\n</head>`
                );
              }
            }

            const processed = await critters.process(injected);

            const localized = processed.replace(
              /<html([^>]*)\slang="[^"]*"/,
              `<html$1 lang="${locale}"`
            );

            await fs.writeFile(webHtmlPath, localized, 'utf8');
            console.log(`[ssg-plugin] ✓ ${entryName}`);
          }
        } finally {
          await fs.rm(ssrDistPath, { recursive: true, force: true });
        }
        console.log('[ssg-plugin] SSG complete.');
      });
    },
  };
}
