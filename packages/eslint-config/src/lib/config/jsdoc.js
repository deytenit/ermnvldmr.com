// @ts-check
import jsdoc from 'eslint-plugin-jsdoc';

/**
 * JSDoc documentation requirements.
 */
const propMembers = [
  'TSInterfaceDeclaration[id.name=/Props$/] > TSInterfaceBody > TSPropertySignature',
  'TSInterfaceDeclaration[id.name=/Props$/] > TSInterfaceBody > TSMethodSignature',
  'TSTypeAliasDeclaration[id.name=/Props$/] TSTypeLiteral > TSPropertySignature',
  'TSTypeAliasDeclaration[id.name=/Props$/] TSTypeLiteral > TSMethodSignature',
];
export const jsdocConfig = [
  {
    files: ['src/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}', 'services/**/*.{ts,tsx}'],
    plugins: { jsdoc },
    rules: {
      'jsdoc/require-jsdoc': [
        'error',
        {
          enableFixer: false,
          contexts: [
            ...propMembers,
            'ExportNamedDeclaration > FunctionDeclaration',
            'ExportDefaultDeclaration > FunctionDeclaration',
            'TSInterfaceDeclaration',
            'TSTypeAliasDeclaration',
          ],
        },
      ],
      'jsdoc/require-description': [
        'error',
        { contexts: ['any', 'TSInterfaceDeclaration', 'TSTypeAliasDeclaration', ...propMembers] },
      ],
      'jsdoc/no-blank-blocks': 'error',
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
      'jsdoc/require-example': ['error', { enableFixer: false }],
      'jsdoc/check-alignment': 'error',
      'jsdoc/check-indentation': 'error',
      'jsdoc/check-syntax': 'error',
      'jsdoc/check-tag-names': 'error',
      'jsdoc/check-types': 'error',
      'jsdoc/valid-types': 'error',
    },
  },
];
