import path from 'node:path';

import { testDeclaration } from './suite-policy.js';
import { isFunction } from '../effects/analysis.js';

function suiteTitle({ cwd, filename }) {
  // Tooling tests outside src keep their workspace-relative path.
  const relative = path.isAbsolute(filename) ? path.relative(cwd, filename) : filename;
  return relative
    .replaceAll('\\', '/')
    .replace(/^(?:packages|services)\/[^/]+\//, '')
    .replace(/^src\//, '')
    .replace(/\.(?:test|spec)\.[cm]?[jt]sx?$/, '');
}

function isRootSuite(source, node) {
  if (node?.type !== 'CallExpression') {
    return false;
  }
  const call = testDeclaration(source, node);
  return call?.name === 'describe' && call.methods.length === 0 && node.arguments.some(isFunction);
}

export const topLevelDescribe = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      missing: "Wrap the tests in a top-level describe('{{title}}', () => { … }).",
      title: "Use '{{title}}' as the top-level describe title.",
      outside: "Move this test or suite inside describe('{{title}}', …).",
    },
  },
  create(context) {
    const source = context.sourceCode;
    const title = suiteTitle(context);
    let suite;
    let callback;
    return {
      Program(node) {
        suite = node.body.find(
          (statement) =>
            statement.type === 'ExpressionStatement' && isRootSuite(source, statement.expression)
        )?.expression;
        if (!suite) {
          context.report({ node, messageId: 'missing', data: { title } });
          return;
        }
        callback = suite.arguments.find(isFunction);
        const [label] = suite.arguments;
        const value =
          label.type === 'TemplateLiteral' && !label.expressions.length
            ? label.quasis[0].value.cooked
            : label.value;
        if (value !== title) {
          context.report({ node: label, messageId: 'title', data: { title } });
        }
      },
      CallExpression(node) {
        if (!suite || node === suite || source.getAncestors(node).includes(callback)) {
          return;
        }
        if (testDeclaration(source, node)) {
          context.report({ node, messageId: 'outside', data: { title } });
        }
      },
    };
  },
};
