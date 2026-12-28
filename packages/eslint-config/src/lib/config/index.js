// @ts-check
import prettier from 'eslint-config-prettier/flat';

import { flagBoundaries } from './flagBoundaries.js';
import { i18nConfig } from './i18n.js';
import { importsConfig } from './imports.js';
import { javascriptConfig } from './javascript.js';
import { jsdocConfig } from './jsdoc.js';
import { defineMonorepoRestrictedImports } from './monorepo.js';
import { reactConfig } from './react.js';
import { testingConfig } from './testing.js';
import { toolingConfig } from './tooling.js';
import { getTypescriptConfig } from './typescript.js';
import { workspaceConfig } from './workspace.js';

/**
 * Common ignores for the entire monorepo.
 */
const ignoresConfig = {
  ignores: [
    '**/dist',
    '**/node_modules',
    '**/.github',
    '**/.changeset',
    '**/coverage',
    '**/storybook-static/**',
    '**/build/**',
    '**/*.d.ts',
    'services/docs/{public,resources,assets,archetypes,themes}/**',
  ],
};

/**
 * Assemble the base ESLint configuration.
 *
 * @param {string} rootDir - The root directory of the project using this config.
 * @returns {import('eslint').Linter.Config[]} The assembled configuration.
 */
export function defineBaseConfig(rootDir) {
  return [
    ignoresConfig,
    ...javascriptConfig,
    ...getTypescriptConfig(rootDir),
    ...importsConfig,
    ...jsdocConfig,
    ...testingConfig,
    ...toolingConfig,
    ...i18nConfig,
    ...defineMonorepoRestrictedImports(rootDir),
    flagBoundaries,
    ...reactConfig,
    ...workspaceConfig,
    { files: ['services/exp/src/**/*.{ts,tsx}'], rules: { 'jsdoc/require-example': 'off' } },
    prettier,
    // These control-flow constraints must survive Prettier's compatibility preset.
    { rules: { curly: ['error', 'all'], 'brace-style': ['error', '1tbs'] } },
  ];
}

export { i18nConfig };
