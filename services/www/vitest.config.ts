import { reactVitestConfig, previewDefinitions } from '@ermnvldmr/rsbuild-config/dev';
import { mergeConfig } from 'vitest/config';

import { flags } from './.config/rsbuild/flags.config';

export default mergeConfig(reactVitestConfig, {
  define: previewDefinitions(flags),
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    setupFiles: ['./.config/vitest/setup.ts'],
  },
});
