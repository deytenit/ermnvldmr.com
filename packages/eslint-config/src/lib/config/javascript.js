// @ts-check
import eslint from '@eslint/js';
import globals from 'globals';

/**
 * Core JavaScript and Prettier configuration.
 */
export const javascriptConfig = [
  // JavaScript recommended rules
  eslint.configs.recommended,

  // Browser and Service Worker globals
  {
    languageOptions: {
      globals: {
        ...globals.serviceworker,
        ...globals.browser,
      },
    },
  },

  {
    rules: {
      'array-callback-return': 'error',
      'no-promise-executor-return': 'error',
      'no-void': ['error', { allowAsStatement: true }],
      'preserve-caught-error': ['error', { requireCatchParameter: true }],
    },
  },
  { files: ['**/*.{js,jsx,mjs,cjs}'], rules: { 'consistent-return': 'error' } },
];
