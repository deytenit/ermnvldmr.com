import globals from 'globals';

export const toolingConfig = [
  {
    files: ['**/*.{mjs,cjs}', '**/*.config.{ts,js}', 'packages/eslint-config/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.config.ts', '**/.config/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: { projectService: false, project: './tsconfig.tooling.json' },
    },
    rules: { 'jsdoc/require-example': 'off' },
  },
];
