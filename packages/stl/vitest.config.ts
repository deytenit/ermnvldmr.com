import { baseVitestConfig, previewDefinitions } from '@ermnvldmr/rsbuild-config/dev';
import { mergeConfig } from 'vitest/config';

export default mergeConfig(baseVitestConfig, {
  define: previewDefinitions(),
  test: {
    environment: 'jsdom',
  },
});
