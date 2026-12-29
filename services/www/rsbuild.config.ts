import { createReadStream, existsSync } from 'node:fs';
import { extname, join, sep } from 'node:path';

import { localeRsbuildConfig } from '@ermnvldmr/i18n/dev';
import {
  defineSSGServiceConfig,
  discoverEntries,
  mergeConfig,
  umamiAnalytics,
} from '@ermnvldmr/render/ssg/dev';
import { localDevServer } from '@ermnvldmr/rsbuild-config/dev';
import { THEME_INIT_SCRIPT, THEME_INIT_STYLES } from '@ermnvldmr/ui/dev';
import { pluginMdx } from '@rsbuild/plugin-mdx';
import { RsdoctorRspackPlugin } from '@rsdoctor/rspack-plugin';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';

import { flags } from './.config/rsbuild/flags.config';
import { TRUSTED_TYPES_INIT_SCRIPT } from './src/lib/security';

import type { SetupMiddlewaresFn } from '@rsbuild/core';

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.txt': 'text/plain',
};

const UMAMI_WWW_WEBSITE_ID = '41c7699a-0675-4f49-bcd0-3df47a66b6b1';

const serveStatic: SetupMiddlewaresFn = (middlewares) => {
  middlewares.unshift((req, res, next) => {
    const url = req.url ?? '';
    if (!url.startsWith('/static/')) {
      next();
      return;
    }

    // Strip the leading slash so the '/static/...' segment is treated as
    // relative to public/ (an absolute segment would otherwise let a
    // resolved path escape it), then confine the result to public/ to
    // block '..' path traversal.
    const publicDir = join(import.meta.dirname, 'public');
    const requestedPath = (url.split('?')[0] ?? url).replace(/^\/+/, '');
    const filePath = join(publicDir, requestedPath);
    if (!filePath.startsWith(publicDir + sep) || !existsSync(filePath)) {
      next();
      return;
    }

    const mime = MIME[extname(filePath)] ?? 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    createReadStream(filePath).pipe(res);
  });
};

export default defineSSGServiceConfig(
  mergeConfig(localeRsbuildConfig(), {
    platforms: ['mobile', 'desktop'],
    flags,
    server: localDevServer({ port: 3000 }),
    analytics: [
      umamiAnalytics({
        serverUrl: '/trace',
        scriptName: 'trace.js',
        hostUrl: '/trace',
        websiteId: UMAMI_WWW_WEBSITE_ID,
        domains: 'www.ermnvldmr.com',
        doNotTrack: true,
        errors: true,
        performance: true,
      }),
    ],
    dev: {
      // Serve public/static/* at /static/* directly, bypassing server.base.
      // Without this, server.base (e.g. /en) would push the public dir to
      // /en/static/*, making /static/* unreachable in dev.
      setupMiddlewares: [serveStatic],
    },
    tools: {
      rspack: {
        plugins: [
          process.env.RSDOCTOR === 'true' &&
            new RsdoctorRspackPlugin({
              disableClientServer: true,
              output: { reportDir: './rsdoctor', mode: 'brief' },
            }),
        ].filter(Boolean),
      },
    },
    plugins: [
      pluginMdx({
        mdxLoaderOptions: {
          remarkPlugins: [remarkFrontmatter, [remarkMdxFrontmatter, { name: 'frontmatter' }]],
        },
      }),
    ],
    source: {
      entry: discoverEntries(import.meta.dirname, './src/app/**/*.tsx'),
      preEntry: ['./src/static/global.css'],
    },
    performance: {
      preload: {
        type: 'all-assets',
        include: [/(lato-400|lato-700|eb-garamond-var)\..*\.woff2$/],
      },
    },
    html: {
      tags: [
        { tag: 'script', children: TRUSTED_TYPES_INIT_SCRIPT, head: true },
        { tag: 'script', children: THEME_INIT_SCRIPT, head: true },
        { tag: 'style', children: THEME_INIT_STYLES, head: true },
      ],
    },
  })
);
