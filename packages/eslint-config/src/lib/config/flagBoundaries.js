import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../../../../..');

function staticValue(node) {
  return node?.type === 'TemplateLiteral' && node.expressions.length === 0
    ? node.quasis[0].value.cooked
    : node?.value;
}

function isDirectRead(identifier) {
  const { parent } = identifier;
  if (parent.type === 'TSTypeQuery' || parent.type === 'TSQualifiedName') {
    return true;
  }
  if (parent.type !== 'MemberExpression' || parent.object !== identifier) {
    return false;
  }
  if (parent.computed && typeof parent.property.value !== 'string') {
    return false;
  }

  const member = parent.parent.type === 'ChainExpression' ? parent.parent : parent;
  return member.parent.callee !== member && member.parent.tag !== member;
}

function readsGlobalFlags(identifier) {
  const { parent } = identifier;
  if (parent.type === 'MemberExpression' && parent.object === identifier) {
    return (parent.computed ? staticValue(parent.property) : parent.property.name) === 'FLAGS';
  }
  const pattern = parent.type === 'VariableDeclarator' ? parent.id : parent.left;
  return (
    pattern?.type === 'ObjectPattern' &&
    pattern.properties.some(
      ({ key, computed }) => (!computed && key?.name === 'FLAGS') || staticValue(key) === 'FLAGS'
    )
  );
}

const boundary = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      shared: 'Only service code may read the FLAGS global.',
      indirect: 'Read service flags directly as FLAGS.name. There is no runtime FLAGS object.',
      foreign: 'Service flag definitions belong to the owning service.',
    },
  },
  create(context) {
    const file = path.relative(root, context.physicalFilename).replaceAll('\\', '/');
    const owner = file.match(/^(packages|services)\/([^/]+)\//);
    if (!owner) {
      return {};
    }
    const service = owner[1] === 'services' ? owner[2] : null;

    function checkImport(node) {
      const request = staticValue(node);
      if (typeof request !== 'string') {
        return;
      }
      const scoped = request.startsWith('@ermnvldmr/');
      const absolute = scoped
        ? request.replace('@ermnvldmr/', '/services/')
        : path.posix.resolve('/', path.posix.dirname(file), request);
      const target = absolute.match(
        /\/services\/([^/]+)\/(?:\.config\/rsbuild\/flags\.config|src\/env)(?:\.d)?(?:\.[cm]?[jt]s)?$/
      );
      if (!target || target[1] === service) {
        return;
      }
      if (scoped && !existsSync(path.join(root, 'services', target[1], 'package.json'))) {
        return;
      }
      context.report({ node, messageId: 'foreign' });
    }

    function checkReference({ identifier }) {
      const { name, parent } = identifier;
      if (name === 'require' && parent.type === 'CallExpression' && parent.callee === identifier) {
        checkImport(parent.arguments[0]);
        return;
      }
      if (name === 'FLAGS') {
        if (service && isDirectRead(identifier)) {
          return;
        }
      } else if ((name !== 'window' && name !== 'globalThis') || !readsGlobalFlags(identifier)) {
        return;
      }
      context.report({ node: identifier, messageId: service ? 'indirect' : 'shared' });
    }

    return {
      'Program:exit'(node) {
        const scope = context.sourceCode.getScope(node);
        scope.through.forEach(checkReference);
        for (const name of ['FLAGS', 'globalThis', 'window', 'require']) {
          const global = scope.set.get(name);
          if (global?.defs.length === 0) {
            global.references.forEach(checkReference);
          }
        }
      },
      ImportDeclaration(node) {
        checkImport(node.source);
      },
      ExportNamedDeclaration(node) {
        checkImport(node.source);
      },
      ExportAllDeclaration(node) {
        checkImport(node.source);
      },
      ImportExpression(node) {
        checkImport(node.source);
      },
      TSImportType(node) {
        checkImport(node.source ?? node.argument?.literal);
      },
      TSExternalModuleReference(node) {
        checkImport(node.expression);
      },
    };
  },
};

/** Applies the service flag boundary under all workspace ESLint entry points. */
export const flagBoundaries = {
  files: ['**/*.{js,jsx,ts,tsx,mts,cts,mjs,cjs}'],
  plugins: { workspace: { rules: { 'service-flags': boundary } } },
  rules: { 'workspace/service-flags': 'error' },
};
