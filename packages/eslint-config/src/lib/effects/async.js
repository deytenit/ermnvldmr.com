import {
  binding,
  effectRule,
  enclosingFunction,
  method,
  reactCall,
  same,
  usedAsCallback,
} from './analysis.js';

function isSetter(source, identifier, seen = new Set()) {
  if (identifier?.type !== 'Identifier') {
    return false;
  }
  const definition = binding(source, identifier)?.defs[0];
  if (!definition && ['setTimeout', 'setInterval', 'setImmediate'].includes(identifier.name)) {
    return false;
  }
  const { id, init } = definition?.node ?? {};
  if (definition?.parent?.kind === 'const' && id.type === 'Identifier' && !seen.has(definition)) {
    seen.add(definition);
    return isSetter(source, init, seen);
  }
  if (id?.type === 'ArrayPattern' && ['useState', 'useReducer'].includes(reactCall(source, init))) {
    return id.elements[1]?.name === identifier.name;
  }
  return (
    (!definition || definition.type === 'Parameter') &&
    /^(?:set[A-Z]|dispatch$)/.test(identifier.name)
  );
}

function isContinuation(call) {
  return call?.callee?.object && ['then', 'catch', 'finally'].includes(method(call));
}

function cancels(source, cleanup, condition, expected) {
  if (condition.type === 'UnaryExpression' && condition.operator === '!') {
    return cancels(source, cleanup, condition.argument, !expected);
  }
  if (condition.type === 'LogicalExpression' && condition.operator === (expected ? '&&' : '||')) {
    return (
      cancels(source, cleanup, condition.left, expected) ||
      cancels(source, cleanup, condition.right, expected)
    );
  }
  if (condition.property?.name === 'aborted' && condition.object.property?.name === 'signal') {
    return (
      !expected &&
      cleanup.some(
        (node) =>
          method(node) === 'abort' && same(source, node.callee.object, condition.object.object)
      )
    );
  }
  return cleanup.some(
    (node) =>
      node.type === 'AssignmentExpression' &&
      node.operator === '=' &&
      same(source, node.left, condition) &&
      node.right.value === !expected
  );
}

function guarded(source, cleanup, update, fn, after) {
  function checks(condition, expected) {
    return condition.range[0] >= after && cancels(source, cleanup, condition, expected);
  }
  for (let child = update; child !== fn; child = child.parent) {
    const parent = child.parent;
    if (
      ['IfStatement', 'ConditionalExpression'].includes(parent.type) &&
      child !== parent.test &&
      checks(parent.test, child === parent.consequent)
    ) {
      return true;
    }
    if (
      parent.type === 'LogicalExpression' &&
      child === parent.right &&
      checks(parent.left, parent.operator === '&&')
    ) {
      return true;
    }
    if (parent.type === 'BlockStatement') {
      for (const statement of parent.body) {
        if (statement === child) {
          break;
        }
        if (statement.type !== 'IfStatement') {
          continue;
        }
        const branch = statement.consequent;
        const last = branch.type === 'BlockStatement' ? branch.body.at(-1) : branch;
        if (last?.type === 'ReturnStatement' && checks(statement.test, false)) {
          return true;
        }
      }
    }
  }
  return false;
}

export const noUnsafeAsyncEffect = effectRule(
  'Keep the effect synchronous and guard asynchronous state updates against stale results.',
  ({ source, setup, effect, cleanup, report }) => {
    if (effect.async) {
      report(effect);
      return;
    }
    const awaits = setup.filter((node) => node.type === 'AwaitExpression');
    for (const node of setup) {
      if (node.type !== 'CallExpression') {
        continue;
      }
      if (isContinuation(node)) {
        for (const handler of node.arguments) {
          if (isSetter(source, handler)) {
            report(handler);
          }
        }
      }
      if (!isSetter(source, node.callee)) {
        continue;
      }
      const fn = enclosingFunction(node);
      const awaited = awaits.findLast(
        (candidate) => enclosingFunction(candidate) === fn && candidate.range[0] < node.range[1]
      );
      if (!awaited && !usedAsCallback(source, fn, isContinuation)) {
        continue;
      }
      if (!guarded(source, cleanup, node, fn, awaited?.range[1] ?? 0)) {
        report(node);
      }
    }
  }
);
