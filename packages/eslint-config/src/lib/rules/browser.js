import { binding, reactCall } from '../effects/analysis.js';

function globalName(source, node) {
  if (node?.type !== 'Identifier' || binding(source, node)?.defs.length) {
    return undefined;
  }
  return node.name;
}

function property(node) {
  return node.computed ? node.property.value : node.property.name;
}

function browserField(source, node) {
  if (
    node?.type === 'MemberExpression' &&
    ['window', 'globalThis'].includes(globalName(source, node.object))
  ) {
    return property(node);
  }
  return globalName(source, node);
}

export const noDirectErrorReporting = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      report: 'Report errors through @ermnvldmr/error/browser so Umami receives normalized errors.',
    },
  },
  create(context) {
    const source = context.sourceCode;
    function isTracker(node, seen = new Set()) {
      if (browserField(source, node) === 'umami') {
        return true;
      }
      const def = binding(source, node)?.defs[0];
      if (def?.parent?.kind !== 'const' || seen.has(def)) {
        return false;
      }
      if (def.node.id.type === 'ObjectPattern') {
        return (
          ['window', 'globalThis'].includes(globalName(source, def.node.init)) &&
          def.node.id.properties.some(
            (prop) => prop.key?.name === 'umami' && prop.value?.name === node.name
          )
        );
      }
      seen.add(def);
      return isTracker(def.node.init, seen);
    }
    return {
      MemberExpression(node) {
        if (property(node) === 'captureException' && isTracker(node.object)) {
          context.report({ node, messageId: 'report' });
        }
      },
      VariableDeclarator(node) {
        if (
          node.id.type === 'ObjectPattern' &&
          isTracker(node.init) &&
          node.id.properties.some(
            (prop) => (prop.key?.name ?? prop.key?.value) === 'captureException'
          )
        ) {
          context.report({ node, messageId: 'report' });
        }
      },
    };
  },
};

const observers = new Map([
  ['ResizeObserver', 'useResizeObserver'],
  ['IntersectionObserver', 'useIntersectionObserver'],
]);

export const preferStlHooks = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: { hook: 'Use {{hook}} from @ermnvldmr/stl for this browser subscription.' },
  },
  create(context) {
    const source = context.sourceCode;
    function recommend(node, hook) {
      if (!hook) {
        return;
      }
      if (
        source
          .getAncestors(node)
          .some((parent) => ['useEffect', 'useLayoutEffect'].includes(reactCall(source, parent)))
      ) {
        context.report({ node, messageId: 'hook', data: { hook } });
      }
    }
    return {
      NewExpression(node) {
        const name = browserField(source, node.callee);
        const input = node.arguments[0];
        if (
          name === 'URLSearchParams' &&
          input?.type === 'MemberExpression' &&
          property(input) === 'search' &&
          browserField(source, input.object) === 'location'
        ) {
          recommend(node, 'useSearchParams');
        }
        recommend(node, observers.get(name));
      },
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== 'MemberExpression' || property(callee) !== 'addEventListener') {
          return;
        }
        if (!['window', 'globalThis'].includes(globalName(source, callee.object))) {
          return;
        }
        const event = node.arguments[0]?.value;
        if (event === 'scroll') {
          recommend(node, 'useScroll');
        }
        if (event === 'storage') {
          recommend(node, 'useStorage');
        }
      },
    };
  },
};
