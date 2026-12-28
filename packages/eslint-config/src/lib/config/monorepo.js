// @ts-check
import fs from 'node:fs';
import path from 'node:path';

import { binding } from '../effects/analysis.js';

// ESLint's no-restricted-imports only handles static imports and re-exports.
function dynamicImports(boundaries) {
  return {
    meta: { type: 'problem', schema: [], messages: { boundary: '{{message}}' } },
    create(context) {
      function check(node) {
        const name =
          node?.type === 'TemplateLiteral' && !node.expressions.length
            ? node.quasis[0].value.cooked
            : node?.value;
        if (typeof name !== 'string') {
          return;
        }
        const boundary = boundaries.find(({ group }) =>
          group.some((prefix) => name === prefix || name.startsWith(prefix + '/'))
        );
        if (boundary) {
          context.report({ node, messageId: 'boundary', data: { message: boundary.message } });
        }
      }
      return {
        ImportExpression(node) {
          check(node.source);
        },
        TSImportType(node) {
          check(node.source ?? node.argument?.literal);
        },
        TSExternalModuleReference(node) {
          check(node.expression);
        },
        CallExpression(node) {
          if (
            node.callee.name === 'require' &&
            !binding(context.sourceCode, node.callee)?.defs.length
          ) {
            check(node.arguments[0]);
          }
        },
      };
    },
  };
}

/**
 * Dynamically generates restricted import rules for monorepo packages
 * to ensure they use relative imports for internal code.
 *
 * @param {string} rootDir - The root directory of the monorepo.
 * @returns {import('eslint').Linter.Config[]} An array of ESLint configurations.
 */
export function defineMonorepoRestrictedImports(rootDir) {
  const workspaces = ['packages', 'services'];
  const configs = [];

  for (const workspace of workspaces) {
    const workspacePath = path.join(rootDir, workspace);
    if (!fs.existsSync(workspacePath)) {
      continue;
    }

    const entries = fs.readdirSync(workspacePath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const pkgPath = path.join(workspacePath, entry.name);
      const pkgJsonPath = path.join(pkgPath, 'package.json');

      if (fs.existsSync(pkgJsonPath)) {
        const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
        const pkgName = pkgJson.name;
        // Use relative path from root to package for 'files' pattern
        const relativePkgPath = path.relative(rootDir, pkgPath);

        const boundaries = [];
        if (pkgName === '@ermnvldmr/stl') {
          boundaries.push({
            group: ['@ermnvldmr/ui', '@ermnvldmr/kits', '@ermnvldmr/render'],
            message: 'Keep UI and page rendering in their owning packages.',
          });
        }
        if (pkgName === '@ermnvldmr/static') {
          boundaries.push({
            group: ['@ermnvldmr/render/ssg'],
            message: 'Static uses @ermnvldmr/render/csr and shared analytics.',
          });
        }

        boundaries.push({
          group: [pkgName],
          message: `Use relative imports within ${pkgName}.`,
        });
        configs.push({
          files: [`${relativePkgPath}/**/*`],
          plugins: { 'repo-imports': { rules: { dynamic: dynamicImports(boundaries) } } },
          rules: {
            'repo-imports/dynamic': 'error',
            'no-restricted-imports': ['error', { patterns: boundaries }],
          },
        });
      }
    }
  }

  return configs;
}
