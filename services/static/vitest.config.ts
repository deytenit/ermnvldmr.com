import { baseVitestConfig, previewDefinitions } from '@ermnvldmr/rsbuild-config/dev';
import { mergeConfig } from 'vitest/config';

import { flags } from './.config/rsbuild/flags.config';

export default mergeConfig(baseVitestConfig, {
  define: previewDefinitions(flags),
  test: { environment: 'jsdom', passWithNoTests: false },
});
