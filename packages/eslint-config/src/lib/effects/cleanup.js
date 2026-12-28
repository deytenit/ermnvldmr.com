import { binding, effectRule, method, same } from './analysis.js';

const timers = new Map([
  ['setTimeout', 'clearTimeout'],
  ['setInterval', 'clearInterval'],
  ['requestAnimationFrame', 'cancelAnimationFrame'],
]);
const observers = new Set([
  'IntersectionObserver',
  'ResizeObserver',
  'MutationObserver',
  'PerformanceObserver',
]);

function assignedTo(node) {
  if (node.parent.type === 'VariableDeclarator') {
    return node.parent.id;
  }
  if (node.parent.type === 'AssignmentExpression') {
    return node.parent.left;
  }
  return undefined;
}

function isGlobal(source, node) {
  const name = node.callee.object ?? node.callee;
  if (node.callee.object && !['window', 'globalThis', 'self'].includes(name.name)) {
    return false;
  }
  return !binding(source, name)?.defs.length;
}

function option(options, name) {
  return options?.properties?.find((p) => p.key?.name === name)?.value;
}

function capture(options) {
  if (options?.type === 'ObjectExpression') {
    return option(options, 'capture');
  }
  return options;
}

function listenerRemoved(source, call, cleanup) {
  const [event, handler, options] = call.arguments;
  const signal = option(options, 'signal');
  return cleanup.some((other) => {
    if (method(other) === 'abort' && signal?.property?.name === 'signal') {
      return same(source, signal.object, other.callee.object);
    }
    if (method(other) !== 'removeEventListener') {
      return false;
    }
    const target = call.callee.object;
    const receiver = other.callee.object;
    const a = capture(options);
    const b = capture(other.arguments[2]);
    return (
      ((!target && !receiver) || same(source, target, receiver)) &&
      same(source, event, other.arguments[0]) &&
      same(source, handler, other.arguments[1]) &&
      (same(source, a, b) || ((!a || a.value === false) && (!b || b.value === false)))
    );
  });
}

function observerDisconnected(source, handle, setup, cleanup) {
  const owned = (node) => same(source, handle, node.callee?.object);
  if (cleanup.some((node) => method(node) === 'disconnect' && owned(node))) {
    return true;
  }
  const targets = setup.filter((node) => method(node) === 'observe' && owned(node));
  return (
    targets.length > 0 &&
    targets.every((target) =>
      cleanup.some(
        (node) =>
          method(node) === 'unobserve' &&
          owned(node) &&
          same(source, node.arguments[0], target.arguments[0])
      )
    )
  );
}

function subscriptionReleased(source, call, handle, returns, cleanup) {
  if (returns.some((result) => result === call || same(source, result, handle))) {
    return true;
  }
  return cleanup.some((other) => {
    if (other.type !== 'CallExpression') {
      return false;
    }
    if (same(source, other.callee, handle)) {
      return true;
    }
    if (method(other) !== 'unsubscribe') {
      return false;
    }
    if (same(source, other.callee.object, handle)) {
      return true;
    }
    return (
      same(source, call.callee.object, other.callee.object) &&
      same(source, call.arguments[0], other.arguments[0])
    );
  });
}

export const requireEffectCleanup = effectRule(
  'Release {{resource}} in the cleanup returned from this effect.',
  ({ source, setup, cleanup, returns, report }) => {
    for (const node of setup) {
      const resource = method(node);
      if (!resource) {
        continue;
      }
      const handle = assignedTo(node);
      if (timers.has(resource) && isGlobal(source, node)) {
        const cancel = timers.get(resource);
        if (
          cleanup.some(
            (other) =>
              method(other) === cancel &&
              isGlobal(source, other) &&
              same(source, handle, other.arguments[0])
          )
        ) {
          continue;
        }
      } else if (
        resource === 'addEventListener' &&
        (node.callee.object || isGlobal(source, node))
      ) {
        if (listenerRemoved(source, node, cleanup)) {
          continue;
        }
      } else if (
        node.type === 'NewExpression' &&
        observers.has(resource) &&
        isGlobal(source, node)
      ) {
        if (observerDisconnected(source, handle, setup, cleanup)) {
          continue;
        }
      } else if (resource === 'subscribe') {
        if (subscriptionReleased(source, node, handle, returns, cleanup)) {
          continue;
        }
      } else {
        continue;
      }
      report(node, { resource });
    }
  }
);
