import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

/**
 * Base Vitest configuration for the monorepo.
 */
export const baseVitestConfig = defineConfig({
  plugins: [tsconfigPaths()],
  resolve: {
    conditions: ['@ermnvldmr/source'],
  },
  // Vitest's Node environment resolves workspace exports through Vite's SSR pipeline.
  ssr: {
    resolve: { conditions: ['@ermnvldmr/source', 'module', 'node', 'development|production'] },
  },
  test: {
    globals: true,
    environment: 'node',
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: ['node_modules/**', 'dist/**', '**/*.d.ts', '**/*.config.*', '**/*.stories.tsx'],
    },
  },
});

/**
 * React-specific Vitest configuration.
 */
export const reactVitestConfig = defineConfig({
  resolve: {
    conditions: ['@ermnvldmr/source'],
  },
  ssr: baseVitestConfig.ssr,
  test: {
    ...baseVitestConfig.test,
    environment: 'jsdom',
    setupFiles: ['./.config/vitest/setup.ts'],
    alias: {
      // Handle asset mocks if needed
      '.(css|less|scss|sass)$': 'identity-obj-proxy',
    },
  },
  plugins: [tsconfigPaths()],
});
