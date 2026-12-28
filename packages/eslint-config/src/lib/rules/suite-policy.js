import { binding, usedAsCallback } from '../effects/analysis.js';

const factories = new Set(['each', 'for', 'extend', 'skipIf', 'runIf']);

function memberName(node) {
  return node.computed ? node.property.value : node.property.name;
}

// The Node test function doubles as a namespace on default and CommonJS imports.
function nodeTestBinding(methods) {
  const isTest = methods.length === 0 || ['only', 'skip', 'todo'].includes(methods.at(-1));
  const name = isTest ? 'test' : methods.pop();
  return { name, runner: 'node:test' };
}

function testBinding(source, node, methods, seen = new Set()) {
  if (!node || seen.has(node)) {
    return undefined;
  }
  if (node.type === 'MemberExpression') {
    methods.push(memberName(node));
    return testBinding(source, node.object, methods, seen);
  }
  if (node.type === 'CallExpression' || node.type === 'TaggedTemplateExpression') {
    const callee = node.callee ?? node.tag;
    if (
      callee.type === 'Identifier' &&
      callee.name === 'require' &&
      !binding(source, callee)?.defs.length &&
      node.arguments?.[0]?.value === 'node:test'
    ) {
      return nodeTestBinding(methods);
    }
    if (callee.type !== 'MemberExpression' || !factories.has(memberName(callee))) {
      return undefined;
    }
    return testBinding(source, callee, methods, seen);
  }
  if (node.type !== 'Identifier') {
    return undefined;
  }
  seen.add(node);
  const definition = binding(source, node)?.defs[0];
  if (!definition) {
    return { name: node.name };
  }
  if (definition.parent?.kind === 'const') {
    const { id, init } = definition.node;
    if (id.type === 'ObjectPattern') {
      const field = id.properties.find((prop) => prop.value === definition.name);
      if (!field) {
        return undefined;
      }
      methods.push(field.computed ? field.key.value : (field.key.name ?? field.key.value));
    } else if (id.type !== 'Identifier') {
      return undefined;
    }
    return testBinding(source, init, methods, seen);
  }
  if (
    definition.type !== 'ImportBinding' ||
    !['node:test', 'vitest'].includes(definition.parent.source.value)
  ) {
    return undefined;
  }
  const runner = definition.parent.source.value;
  if (definition.node.type === 'ImportNamespaceSpecifier') {
    return { name: methods.pop(), runner };
  }
  if (
    definition.node.type === 'ImportDefaultSpecifier' ||
    definition.node.imported?.name === 'default'
  ) {
    return runner === 'node:test' ? nodeTestBinding(methods) : undefined;
  }
  const name = definition.node.imported.name;
  return runner === 'node:test' && name === 'test' ? nodeTestBinding(methods) : { name, runner };
}

function testCall(source, node) {
  const methods = [];
  return { ...testBinding(source, node.callee, methods), methods };
}

export function testDeclaration(source, node) {
  // The inner factory receives rows, conditions or fixtures, not a test declaration.
  if (node.callee.type === 'MemberExpression' && factories.has(memberName(node.callee))) {
    return undefined;
  }
  const call = testCall(source, node);
  return /^[fx]?(?:it|test|describe|suite)$/.test(call.name) ? call : undefined;
}

// Vitest collects declarations without a handler as implicit todos.
function isPlaceholder(node, methods, runner) {
  if (
    runner === 'node:test' ||
    methods.some(
      (method) => !['concurrent', 'sequential', 'fails', 'each', 'for', 'extend'].includes(method)
    )
  ) {
    return false;
  }
  const [title, handler] = node.arguments;
  if (!title || title.type === 'SpreadElement') {
    return false;
  }
  if (node.arguments.length === 1) {
    return true;
  }
  return (
    node.arguments.length === 2 &&
    (handler.type === 'ObjectExpression' || handler.name === 'undefined')
  );
}

// Follow the callback parameter binding so unrelated objects with a skip method stay valid.
function isContextSkip(source, node, method, seen = new Set()) {
  if (node?.type === 'MemberExpression' && !method) {
    return isContextSkip(
      source,
      node.object,
      node.computed ? node.property.value : node.property.name,
      seen
    );
  }
  const def = binding(source, node)?.defs[0];
  if (!def || seen.has(def)) {
    return false;
  }
  seen.add(def);
  const pattern =
    def.type === 'Parameter'
      ? def.node.params.find(
          (param) => param === def.name || param.properties?.some((prop) => prop.value === def.name)
        )
      : def.node.id;
  if (pattern?.type === 'ObjectPattern' && !method) {
    const prop = pattern.properties.find((item) => item.value === def.name);
    if (!prop) {
      return false;
    }
    method = prop.key.name ?? prop.key.value;
  } else if (pattern !== def.name) {
    return false;
  }
  if (def.parent?.kind === 'const') {
    return isContextSkip(source, def.node.init, method, seen);
  }
  if (def.type !== 'Parameter' || !['skip', 'todo'].includes(method)) {
    return false;
  }
  return usedAsCallback(source, def.node, (call) => {
    const { name, methods } = testCall(source, call);
    // each spreads the row into the arguments. for supplies context after the row.
    if (methods.includes('each') || (name !== 'it' && name !== 'test')) {
      return false;
    }
    return pattern === def.node.params[methods.includes('for') ? 1 : 0];
  });
}

export const testDiscipline = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      focused: 'Remove focused tests before running the suite.',
      skipped:
        'Explain this skipped test in a preceding comment with an issue reference, e.g. #123 waiting for browser support.',
    },
  },
  create(context) {
    const source = context.sourceCode;
    function checkSkip(node) {
      const comment = source.getCommentsBefore(node).at(-1);
      if (
        !comment ||
        comment.loc.end.line < node.loc.start.line - 1 ||
        !/#\d+\b/.test(comment.value) ||
        !/[a-z]{3}/i.test(comment.value.replace(/https?:\S+/g, ''))
      ) {
        context.report({ node, messageId: 'skipped' });
      }
    }

    return {
      CallExpression(node) {
        if (isContextSkip(source, node.callee)) {
          checkSkip(node);
          return;
        }
        const declaration = testDeclaration(source, node);
        if (!declaration) {
          return;
        }
        const { name, methods, runner } = declaration;
        const options = node.arguments.find((arg) => arg.type === 'ObjectExpression');
        const placeholder = isPlaceholder(node, methods, runner);
        if (options) {
          for (const prop of options.properties) {
            if (prop.value?.value !== false) {
              methods.push(prop.key?.name ?? prop.key?.value);
            }
          }
        }
        if (name.startsWith('f') || methods.includes('only')) {
          context.report({ node, messageId: 'focused' });
        } else if (
          placeholder ||
          name.startsWith('x') ||
          methods.some((method) => ['skip', 'todo', 'skipIf', 'runIf'].includes(method))
        ) {
          checkSkip(node);
        }
      },
    };
  },
};
