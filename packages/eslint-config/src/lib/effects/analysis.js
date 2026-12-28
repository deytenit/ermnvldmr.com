export function binding(source, node) {
  if (node?.type !== 'Identifier') {
    return undefined;
  }
  for (let scope = source.getScope(node); scope; scope = scope.upper) {
    const variable = scope.set.get(node.name);
    if (variable) {
      return variable;
    }
  }
  return undefined;
}

function reactImport(source, identifier) {
  const definition = binding(source, identifier)?.defs[0];
  if (definition?.type !== 'ImportBinding' || definition.parent.source.value !== 'react') {
    return undefined;
  }
  return definition.node.imported?.name ?? 'default';
}

export function reactCall(source, node) {
  if (node?.type !== 'CallExpression') {
    return undefined;
  }
  let { callee } = node;
  const definition = binding(source, callee)?.defs[0];
  if (definition?.parent?.kind === 'const') {
    const { id, init } = definition.node;
    if (id.type === 'ObjectPattern' && reactImport(source, init) === 'default') {
      return id.properties.find((prop) => prop.value?.name === callee.name)?.key?.name;
    }
    if (id.type === 'Identifier' && init) {
      callee = init;
    }
  }
  if (callee.type === 'MemberExpression') {
    if (reactImport(source, callee.object) !== 'default') {
      return undefined;
    }
    return callee.computed ? callee.property.value : callee.property.name;
  }
  return reactImport(source, callee);
}

export function isFunction(node) {
  return ['FunctionExpression', 'FunctionDeclaration', 'ArrowFunctionExpression'].includes(
    node?.type
  );
}

function callback(source, node) {
  const definition = binding(source, node)?.defs[0]?.node;
  const fn = definition?.type === 'VariableDeclarator' ? definition.init : (definition ?? node);
  if (isFunction(fn)) {
    return fn;
  }
  return undefined;
}

function nodes(source, root, skip = new Set()) {
  const result = [];
  function visit(node) {
    if (!node || skip.has(node)) {
      return;
    }
    result.push(node);
    for (const key of source.visitorKeys[node.type] ?? []) {
      const child = node[key];
      if (Array.isArray(child)) {
        child.forEach(visit);
      } else {
        visit(child);
      }
    }
  }
  visit(root);
  return result;
}

export function enclosingFunction(node) {
  let parent = node.parent;
  while (parent && !isFunction(parent)) {
    parent = parent.parent;
  }
  return parent;
}

export function usedAsCallback(source, fn, matches) {
  function passedToCall(node) {
    return (
      node.parent.type === 'CallExpression' &&
      node.parent.arguments.includes(node) &&
      matches(node.parent)
    );
  }
  if (!fn) {
    return false;
  }
  if (passedToCall(fn)) {
    return true;
  }
  const name = fn.parent.type === 'VariableDeclarator' ? fn.parent.id : fn.id;
  return binding(source, name)?.references.some((ref) => passedToCall(ref.identifier)) ?? false;
}

export function effectRule(message, check) {
  return {
    meta: { type: 'problem', schema: [], messages: { misuse: message } },
    create(context) {
      const source = context.sourceCode;
      return {
        CallExpression(call) {
          if (!['useEffect', 'useLayoutEffect'].includes(reactCall(source, call))) {
            return;
          }
          const effect = callback(source, call.arguments[0]);
          if (!effect) {
            return;
          }
          const body = nodes(source, effect.body);
          const returns =
            effect.body.type === 'BlockStatement'
              ? body
                  .filter(
                    (node) => node.type === 'ReturnStatement' && enclosingFunction(node) === effect
                  )
                  .map((node) => node.argument)
              : [effect.body];
          const cleanups = returns.map((node) => callback(source, node)).filter(Boolean);
          const cleanup = cleanups.flatMap((fn) =>
            nodes(source, fn.body).filter((node) => enclosingFunction(node) === fn)
          );
          const setup = cleanups.length ? nodes(source, effect.body, new Set(cleanups)) : body;
          check({
            source,
            call,
            effect,
            setup,
            cleanup,
            returns,
            report(node, data) {
              context.report({ node, messageId: 'misuse', data });
            },
          });
        },
      };
    },
  };
}

export function method(call) {
  if (call?.type !== 'CallExpression' && call?.type !== 'NewExpression') {
    return undefined;
  }
  const { callee } = call;
  if (callee.type === 'Identifier') {
    return callee.name;
  }
  if (callee.type === 'MemberExpression' && !callee.computed) {
    return callee.property.name;
  }
  return undefined;
}

export function same(source, a, b) {
  if (!a || !b || a.type !== b.type) {
    return false;
  }
  if (a.type === 'Identifier') {
    return a.name === b.name && binding(source, a) === binding(source, b);
  }
  if (a.type === 'Literal') {
    return a.value === b.value;
  }
  if (a.type === 'ThisExpression') {
    return true;
  }
  if (a.type === 'MemberExpression') {
    if (a.computed !== b.computed || !same(source, a.object, b.object)) {
      return false;
    }
    return a.computed ? same(source, a.property, b.property) : a.property.name === b.property.name;
  }
  return false;
}
