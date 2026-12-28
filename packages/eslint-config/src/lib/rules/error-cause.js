import { binding, isFunction } from '../effects/analysis.js';

function enclosingCatch(node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'CatchClause') {
      return parent;
    }
    if (isFunction(parent) || parent.type === 'StaticBlock') {
      break;
    }
  }
  return undefined;
}

// Resolve the inherited signature so aliases work and custom constructors keep their own API.
function usesNamedErrorOptions(services, node) {
  const checker = services.program.getTypeChecker();
  const signature = checker.getResolvedSignature(services.esTreeNodeToTSNodeMap.get(node));
  const declaration = signature?.declaration;
  return (
    declaration?.parent.name?.text === 'NamedErrorClass' &&
    /\/packages\/error\/(?:src\/index\.ts|dist\/index\.d\.ts)$/.test(
      declaration.getSourceFile().fileName
    )
  );
}

export const preserveErrorCause = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      missing: 'Pass the caught error as cause when wrapping it in an application error.',
    },
  },
  create(context) {
    const source = context.sourceCode;
    return {
      ThrowStatement(node) {
        const error = node.argument;
        if (error.type !== 'NewExpression') {
          return;
        }
        const caught = enclosingCatch(node);
        if (!caught || !usesNamedErrorOptions(source.parserServices, error)) {
          return;
        }

        const options = error.arguments[1];
        // As with preserve-caught-error, leave dynamically assembled options to review.
        if (error.arguments.some((arg) => arg.type === 'SpreadElement')) {
          return;
        }
        if (options && options.type !== 'ObjectExpression' && options.name !== 'undefined') {
          return;
        }
        const properties = options?.properties ?? [];
        if (
          properties.some(
            (prop) =>
              prop.type === 'SpreadElement' || (prop.computed && prop.key.type !== 'Literal')
          )
        ) {
          return;
        }
        const cause = properties.findLast(
          (prop) => (prop.key.name ?? prop.key.value) === 'cause'
        )?.value;
        if (
          caught.param?.type !== 'Identifier' ||
          cause?.type !== 'Identifier' ||
          binding(source, cause) !== binding(source, caught.param)
        ) {
          context.report({ node, messageId: 'missing' });
        }
      },
    };
  },
};
