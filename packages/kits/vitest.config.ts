import { reactVitestConfig, previewDefinitions } from '@ermnvldmr/rsbuild-config/dev';
import { mergeConfig } from 'vitest/config';

export default mergeConfig(reactVitestConfig, {
  define: previewDefinitions(),
  test: {
    // Package specific overrides
  },
});
