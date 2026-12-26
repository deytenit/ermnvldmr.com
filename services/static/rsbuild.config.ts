import { resolve } from 'node:path';

import { defineCSRServiceConfig } from '@ermnvldmr/csr/dev';
import { localDevServer } from '@ermnvldmr/rsbuild-config/dev';
import { umamiAnalytics } from '@ermnvldmr/ssg/dev';
import { THEME_INIT_SCRIPT, THEME_INIT_STYLES } from '@ermnvldmr/ui/dev';

import { flags } from './.config/rsbuild/flags.config';
import {
  ERROR_DESCRIPTION,
  ERROR_TITLE,
  SITE_DESCRIPTION,
  SITE_TITLE,
} from './src/lib/shared/constants';

const analytics = umamiAnalytics({
  serverUrl: 'https://umami.ermnvldmr.com',
  scriptName: 'trace.js',
  websiteId: 'de274e99-9e1e-41bb-981a-9a4fd21d39c5',
  domains: 'static.ermnvldmr.com',
  doNotTrack: true,
});

export default defineCSRServiceConfig({
  flags,
  platformEntry: resolve(import.meta.dirname, 'src/platform.ts'),
  server: localDevServer({ port: 3001 }),
  source: {
    entry: { index: './src/app/index.tsx', error: './src/app/error.tsx' },
    preEntry: ['./src/static/global.css'],
    // The UI package reads the i18n locale at module load in the browser.
    define: { 'process.env.LOCALE': JSON.stringify(process.env.LOCALE ?? 'en') },
  },
  output: { assetPrefix: '/' },
  html: {
    title: ({ entryName }) => (entryName === 'error' ? ERROR_TITLE : SITE_TITLE),
    meta: ({ entryName }) => ({
      description: entryName === 'error' ? ERROR_DESCRIPTION : SITE_DESCRIPTION,
    }),
    tags: [
      { tag: 'script', children: THEME_INIT_SCRIPT, head: true },
      { tag: 'style', children: THEME_INIT_STYLES, head: true },
      ...analytics.getHtmlTags(process.env.NODE_ENV === 'production'),
    ],
  },
});
