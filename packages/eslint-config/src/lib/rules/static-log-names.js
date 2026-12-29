import { each, isRange, logSources } from './log-sources.js';

const token = /^[a-z][a-z0-9._-]{0,49}$/;

function loggingDeclaration(declaration) {
  return /\/packages\/ui\/(?:src|dist)\/components\/LogProvider\//.test(
    declaration.getSourceFile().fileName
  );
}

function eventDeclaration(declaration) {
  if (
    !/\/packages\/stl\/(?:src|dist)\/lib\/types\/log(?:\.d)?\.ts$/.test(
      declaration.getSourceFile().fileName
    )
  ) {
    return false;
  }
  // LogBranch also has a name, but it represents an existing node.
  for (let owner = declaration.parent; owner; owner = owner.parent) {
    if (owner.name?.text === 'LogMeta' || owner.name?.text === 'LogData') {
      return true;
    }
  }
  return false;
}

function loggingType(symbol, name) {
  return symbol?.name === name && symbol.declarations?.some(loggingDeclaration);
}

export const staticLogNames = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      unsafe: 'Use a static logging token, a forwarded logging prop or a node from useLog().',
    },
  },
  create(context) {
    const { program, esTreeNodeToTSNodeMap } = context.sourceCode.parserServices;
    const checker = program.getTypeChecker();
    const tsNode = (node) => esTreeNodeToTSNodeMap.get(node);
    const typeOf = (node) => checker.getTypeAtLocation(tsNode(node));
    const signature = (node) => checker.getResolvedSignature(tsNode(node))?.declaration;
    const nodeInput = (type) => loggingType(type.aliasSymbol, 'LogNodeInput');
    const eventType = (type) => type.getProperty('name')?.declarations?.some(eventDeclaration);

    function elementType(type) {
      if (checker.isArrayType(type) || checker.isTupleType(type)) {
        return type.getNumberIndexType();
      }
      const symbol = type.getSymbol();
      if (
        [
          'Set',
          'ReadonlySet',
          'Iterable',
          'IterableIterator',
          'SetIterator',
          'ArrayIterator',
        ].includes(symbol?.name) &&
        symbol.declarations?.some((declaration) =>
          program.isSourceFileDefaultLibrary(declaration.getSourceFile())
        )
      ) {
        return checker.getTypeArguments(type)[0];
      }
      return undefined;
    }

    // Types identify the fields being consumed. Local values still need to be
    // checked at their origins, even if a generic or a union erased their source.
    const pathsByType = new Map();
    function loggingPaths(expected) {
      const type = checker.getNonNullableType(expected);
      if (pathsByType.has(type)) {
        return pathsByType.get(type);
      }
      // Break recursive references before expanding tuple or iterable elements.
      pathsByType.set(type, []);
      const paths = [];
      const element = elementType(type);
      if (nodeInput(type)) {
        paths.push([]);
      } else if (eventType(type)) {
        paths.push(['name']);
      } else if (checker.isTupleType(type)) {
        for (const [index, item] of checker.getTypeArguments(type).entries()) {
          for (const path of loggingPaths(item)) {
            paths.push([index, ...path]);
          }
        }
      } else if (element) {
        for (const path of loggingPaths(element)) {
          paths.push([each, ...path]);
        }
      } else {
        for (const prop of type.getProperties()) {
          const field = checker.getNonNullableType(checker.getTypeOfSymbol(prop));
          if (nodeInput(field)) {
            paths.push([prop.name]);
          } else if (eventType(field)) {
            paths.push([prop.name, 'name']);
          } else if (
            prop.declarations?.some((declaration) => {
              const file = declaration.getSourceFile();
              return (
                declaration.type &&
                !file.isDeclarationFile &&
                !program.isSourceFileFromExternalLibrary(file)
              );
            })
          ) {
            for (const nested of loggingPaths(field)) {
              paths.push([prop.name, ...nested]);
            }
          }
        }
      }
      pathsByType.set(type, paths);
      return paths;
    }

    // At a boundary without a local initializer, accept the real forwarding
    // contracts and finite token choices. A plain string is never a proof.
    function trusted(type, path, forwarded) {
      if (forwarded && !path.length && nodeInput(checker.getNonNullableType(type))) {
        return true;
      }
      if (type.isUnion()) {
        return type.types.every((part) => trusted(part, path, forwarded));
      }
      if (!path.length) {
        return (
          type === checker.getUndefinedType() ||
          loggingType(type.getSymbol(), 'LogNode') ||
          (type.isStringLiteral() && token.test(type.value))
        );
      }
      const [key, ...rest] = path;
      if (isRange(key) || typeof key === 'number') {
        const element = elementType(type);
        return element && trusted(element, rest, forwarded);
      }
      const field = type.getProperty(key);
      if (key === 'name' && field?.declarations?.some(eventDeclaration)) {
        return true;
      }
      const value = field ? checker.getTypeOfSymbol(field) : type.getStringIndexType();
      return !value || trusted(value, rest, forwarded);
    }

    const reported = new Set();
    const { trace, definesField } = logSources(context.sourceCode, {
      typeOf,
      signature,
      checkLeaf,
    });

    function checkLeaf(node, path) {
      if (reported.has(node)) {
        return;
      }
      const safe =
        node.type === 'Literal' && typeof node.value === 'string' && !path.length
          ? token.test(node.value)
          : trusted(typeOf(node), path, node.type === 'Identifier');
      if (!safe) {
        reported.add(node);
        context.report({ node, messageId: 'unsafe' });
      }
    }

    function overwrittenProp(attribute, path) {
      const attributes = attribute.parent.attributes;
      return attributes
        .slice(attributes.indexOf(attribute) + 1)
        .some((later) =>
          later.type === 'JSXAttribute'
            ? later.name.name === path[0]
            : definesField(later.argument, path)
        );
    }

    // A JSX spread is checked once at its boundary. Rechecking its nested
    // literal fields independently would lose the order of the attributes.
    function insideSpread(node) {
      let parent = node.parent;
      while (
        [
          'Property',
          'ObjectExpression',
          'ArrayExpression',
          'SpreadElement',
          'ConditionalExpression',
          'LogicalExpression',
          'TSAsExpression',
          'TSSatisfiesExpression',
          'TSNonNullExpression',
        ].includes(parent.type)
      ) {
        parent = parent.parent;
      }
      return parent.type === 'JSXSpreadAttribute';
    }

    function checkContext(node, spread) {
      if (!node || (!spread && insideSpread(node))) {
        return;
      }
      const expected = checker.getContextualType(tsNode(node));
      if (expected) {
        for (const path of loggingPaths(expected)) {
          if (spread && overwrittenProp(spread, path)) {
            continue;
          }
          trace(node, path);
        }
      }
    }

    // Object and array literals have their own visitors. A returned factory
    // call constructs its own result, while a returned alias has a local origin.
    function checkReturnedAlias(node) {
      if (['Identifier', 'MemberExpression', 'ChainExpression'].includes(node?.type)) {
        checkContext(node);
      }
    }

    function checkArguments(node) {
      let position = 0;
      for (const argument of node.arguments) {
        if (argument.type !== 'SpreadElement') {
          checkContext(argument);
          position++;
          continue;
        }
        // A spread tuple has no contextual type for each of its original entries.
        const parameters = checker.getResolvedSignature(tsNode(node))?.parameters ?? [];
        const type = typeOf(argument.argument);
        const count = checker.isTupleType(type)
          ? checker.getTypeArguments(type).length
          : parameters.length - position;
        for (let index = 0; index < count && position < parameters.length; index++, position++) {
          const parameter = checker.getTypeOfSymbolAtLocation(parameters[position], tsNode(node));
          for (const path of loggingPaths(parameter)) {
            trace(argument.argument, [index, ...path]);
          }
        }
      }
    }

    return {
      JSXAttribute(node) {
        if (!['logNode', 'logMeta'].includes(node.name.name) || !node.value) {
          return;
        }
        if (overwrittenProp(node, [node.name.name])) {
          return;
        }
        const props = checker.getContextualType(tsNode(node).parent);
        const logNode = props?.getProperty('logNode');
        if (!logNode || !nodeInput(checker.getNonNullableType(checker.getTypeOfSymbol(logNode)))) {
          return;
        }
        const input =
          node.value.type === 'JSXExpressionContainer' ? node.value.expression : node.value;
        trace(input, node.name.name === 'logNode' ? [] : ['name']);
      },
      JSXSpreadAttribute(node) {
        checkContext(node.argument, node);
      },
      Property(node) {
        if (node.parent.type === 'ObjectExpression' && node.kind === 'init') {
          checkContext(node.value);
        }
      },
      ArrayExpression: checkContext,
      ObjectExpression: checkContext,
      ConditionalExpression: checkContext,
      LogicalExpression: checkContext,
      VariableDeclarator(node) {
        if (node.id.typeAnnotation) {
          checkContext(node.init);
        }
      },
      AssignmentExpression(node) {
        checkContext(node.right);
      },
      ReturnStatement(node) {
        checkReturnedAlias(node.argument);
      },
      ArrowFunctionExpression(node) {
        if (node.expression) {
          checkReturnedAlias(node.body);
        }
      },
      NewExpression: checkArguments,
      CallExpression(node) {
        const declaration = signature(node);
        if (declaration?.name?.text === 'useLog' && loggingDeclaration(declaration)) {
          const [input] = node.arguments;
          if (input && input.type !== 'SpreadElement') {
            trace(input, []);
            return;
          }
        }
        checkArguments(node);
      },
    };
  },
};
