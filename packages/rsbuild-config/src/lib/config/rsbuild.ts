import { join } from 'node:path';

import { defineConfig, type RsbuildConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';
import { pluginTypeCheck } from '@rsbuild/plugin-type-check';
import { pluginDts } from 'rsbuild-plugin-dts';

import { findWorkspaceRoot } from './server.js';
import { mergeConfig } from '../utils/merge.js';

/**
 * Defines a standard Rsbuild configuration for services (apps).
 *
 * @param config - Optional Rsbuild configuration overrides
 * @returns A complete Rsbuild configuration object
 *
 * @example
 * ```typescript
 * import { defineServiceConfig } from '@ermnvldmr/rsbuild-config/dev';
 * export default defineServiceConfig({
 *   source: { entry: { index: './src/main.ts' } }
 * });
 * ```
 */
export function defineServiceConfig(config: RsbuildConfig = {}): RsbuildConfig {
  const workspacePackagesDir = join(findWorkspaceRoot(), 'packages');

  const defaultConfig: RsbuildConfig = {
    plugins: [pluginReact(), pluginTypeCheck()],
    source: {
      // Transpile workspace package TypeScript/JSX directly from `packages/*/src`
      // so services see changes immediately without prebuilding packages.
      include: [workspacePackagesDir],
    },
    tools: {
      rspack: {
        resolve: {
          conditionNames: ['@ermnvldmr/source', '...'],
        },
      },
    },
    output: {
      distPath: {
        font: 'static/font',
      },
    },
    html: {
      template: './src/static/index.html',
      meta: {
        description: 'Thoughts and creations of mine',
      },
    },
  };

  return defineConfig(mergeConfig(defaultConfig, config));
}

/**
 * Defines a standard Rsbuild configuration for packages (libraries).
 *
 * @param config - Optional Rsbuild configuration overrides
 * @returns A complete Rsbuild configuration object
 *
 * @example
 * ```typescript
 * import { definePackageConfig } from '@ermnvldmr/rsbuild-config/dev';
 * export default definePackageConfig({
 *   output: { target: 'node' }
 * });
 * ```
 */
export function definePackageConfig(config: RsbuildConfig = {}): RsbuildConfig {
  const defaultConfig: RsbuildConfig = {
    plugins: [pluginReact(), pluginTypeCheck(), pluginDts()],
    output: {
      distPath: {
        root: './dist',
        js: '.',
      },
      target: 'web',
    },
    tools: {
      htmlPlugin: false,
    },
  };

  return defineConfig(mergeConfig(defaultConfig, config));
}
