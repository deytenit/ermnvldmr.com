// @ts-check
import tseslint from 'typescript-eslint';

/**
 * TypeScript configuration.
 *
 * @param {string} rootDir - The root directory for the TypeScript parser.
 * @returns {import('eslint').Linter.Config[]} ESLint configurations.
 */
export function getTypescriptConfig(rootDir) {
  return [
    // TypeScript - Strict Configuration (only for .ts/.tsx files)
    ...[...tseslint.configs.recommendedTypeChecked, ...tseslint.configs.stylisticTypeChecked].map(
      (config) => ({
        ...config,
        files: ['**/*.{ts,tsx,mts,cts}'],
      })
    ),
    {
      files: ['**/*.{ts,tsx,mts,cts}'],
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir: rootDir,
        },
      },
      rules: {
        '@typescript-eslint/switch-exhaustiveness-check': [
          'error',
          { considerDefaultExhaustiveForUnions: false },
        ],
        '@typescript-eslint/consistent-return': 'error',
        '@typescript-eslint/no-floating-promises': [
          'error',
          { ignoreVoid: false, checkThenables: true },
        ],
        '@typescript-eslint/no-misused-spread': 'error',
        '@typescript-eslint/return-await': ['error', 'in-try-catch'],
        '@typescript-eslint/use-unknown-in-catch-callback-variable': 'error',
        '@typescript-eslint/no-unsafe-type-assertion': 'error',
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/no-unused-vars': 'error',
        '@typescript-eslint/prefer-nullish-coalescing': 'error',
        '@typescript-eslint/prefer-optional-chain': 'error',
        '@typescript-eslint/no-unnecessary-condition': 'error',
        '@typescript-eslint/no-non-null-assertion': 'error',
        '@typescript-eslint/prefer-as-const': 'error',
        '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { prefer: 'type-imports', disallowTypeAnnotations: false },
        ],
        '@typescript-eslint/consistent-type-assertions': [
          'error',
          {
            assertionStyle: 'never',
          },
        ],
        '@typescript-eslint/explicit-function-return-type': 'off',
      },
    },
    // Allow triple-slash references in `*.d.ts` files.
    {
      files: ['**/*.d.ts'],
      rules: {
        '@typescript-eslint/triple-slash-reference': 'off',
      },
    },
  ];
}
