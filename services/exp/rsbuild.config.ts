import { defineSSGServiceConfig, umamiAnalytics } from '@ermnvldmr/render/ssg/dev';
import { localDevServer } from '@ermnvldmr/rsbuild-config/dev';

import { flags } from './.config/rsbuild/flags.config';

const UMAMI_EXP_WEBSITE_ID =
  (process.env.UMAMI_EXP_WEBSITE_ID ?? '').trim() || '0328078e-28e8-48a0-be43-812ff1be27e2';

export default defineSSGServiceConfig({
  platforms: ['mobile', 'desktop'],
  flags,
  server: localDevServer({ port: 3002 }),
  analytics: [
    umamiAnalytics({
      serverUrl: '/trace',
      scriptName: 'trace.js',
      hostUrl: '/trace',
      websiteId: UMAMI_EXP_WEBSITE_ID,
      domains: 'exp.ermnvldmr.com',
      doNotTrack: true,
      excludeSearch: true,
      excludeHash: true,
      errors: true,
      performance: true,
    }),
  ],
  source: {
    entry: { anchorer: './src/app/anchorer.tsx', qriosity: './src/app/qriosity.tsx' },
    preEntry: ['./src/static/global.css'],
    define: {
      // The shared UI reads this at module load. Exp has no locale routing.
      'process.env.LOCALE': JSON.stringify('en'),
    },
  },
  html: {
    title: ({ entryName }) =>
      entryName === 'qriosity' ? 'QRiosity · Experiments' : 'Anchorer · Experiments',
    meta: ({ entryName }) => ({
      description:
        entryName === 'qriosity'
          ? 'Generate and download a QR code for a URL.'
          : 'Generate a clickable link from HTML anchor attributes.',
    }),
  },
});
