import { binding, isFunction, reactCall } from '../effects/analysis.js';

function named(type) {
  if (type?.type !== 'TSTypeReference') {
    return false;
  }
  const name = type.typeName.name ?? type.typeName.right?.name;
  if (['FunctionComponent', 'FC', 'ComponentType', 'PropsWithChildren'].includes(name)) {
    return named(type.typeArguments?.params[0]);
  }
  return !type.typeArguments?.params.some((arg) => arg.type === 'TSTypeLiteral');
}

function wrapper(source, node) {
  if (node.callee.object?.name === 'Object' && node.callee.property?.name === 'assign') {
    return 'assign';
  }
  const name = reactCall(source, node);
  if (name === 'forwardRef' || name === 'memo') {
    return name;
  }
  const definition = binding(source, node.callee)?.defs[0];
  if (
    !definition &&
    node.callee.object?.name === 'React' &&
    ['memo', 'forwardRef'].includes(node.callee.property?.name)
  ) {
    return node.callee.property.name;
  }
  if (definition?.node.imported?.name === 'genericMemo' || node.callee.name === 'genericMemo') {
    return 'memo';
  }
  return undefined;
}

export const namedProps = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { props: 'Declare a named props type for the exported {{name}} component.' },
  },
  create(context) {
    const source = context.sourceCode;
    const visited = new Set();

    function report(node, name) {
      context.report({ node, messageId: 'props', data: { name } });
    }

    function check(node, name) {
      if (!node || visited.has(node) || !/^[A-Z]/.test(name)) {
        return;
      }
      visited.add(node);
      if (node.type === 'Identifier') {
        check(binding(source, node)?.defs[0]?.node, name);
        return;
      }
      if (node.type === 'VariableDeclarator' || node.type === 'TSSatisfiesExpression') {
        const annotation =
          node.type === 'VariableDeclarator'
            ? node.id.typeAnnotation?.typeAnnotation
            : node.typeAnnotation;
        if (annotation?.type === 'TSFunctionType' && annotation.params.length) {
          const input = annotation.params[0];
          if (!named(input.typeAnnotation?.typeAnnotation)) {
            report(input, name);
          }
          return;
        }
        if (named(annotation)) {
          return;
        }
        const contract = annotation?.typeArguments?.params[0];
        if (contract) {
          report(contract, name);
          return;
        }
        check(node.init ?? node.expression, name);
        return;
      }
      if (node.type === 'CallExpression') {
        const kind = wrapper(source, node);
        if (!kind) {
          return;
        }
        const contract = node.typeArguments?.params[kind === 'forwardRef' ? 1 : 0];
        if (contract) {
          if (!named(contract)) {
            report(contract, name);
          }
          return;
        }
        check(node.arguments[0], name);
        return;
      }
      if (!isFunction(node) || !node.params.length) {
        return;
      }
      const first = node.params[0];
      const parameter = first.type === 'AssignmentPattern' ? first.left : first;
      if (!named(parameter.typeAnnotation?.typeAnnotation)) {
        report(parameter, name);
      }
    }

    return {
      ExportNamedDeclaration(node) {
        if (node.source || node.exportKind === 'type') {
          return;
        }
        for (const specifier of node.specifiers) {
          check(specifier.local, specifier.exported.name);
        }
        const declaration = node.declaration;
        if (declaration?.type === 'VariableDeclaration') {
          for (const variable of declaration.declarations) {
            check(variable, variable.id.name);
          }
        } else if (declaration?.id) {
          check(declaration, declaration.id.name);
        }
      },
      ExportDefaultDeclaration({ declaration }) {
        check(declaration, declaration.id?.name ?? declaration.name ?? 'Default');
      },
    };
  },
};
