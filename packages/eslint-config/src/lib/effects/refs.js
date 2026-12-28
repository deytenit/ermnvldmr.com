import {
  binding,
  effectRule,
  enclosingFunction,
  reactCall,
  same,
  usedAsCallback,
} from './analysis.js';

function externalRef(source, component, node) {
  const param = component?.params[0];
  if (
    same(source, node, component?.params[1]) &&
    usedAsCallback(source, component, (call) => reactCall(source, call) === 'forwardRef')
  ) {
    return true;
  }
  if (param?.type === 'ObjectPattern') {
    return param.properties.some(
      (prop) => prop.key?.name === 'ref' && same(source, node, prop.value)
    );
  }
  return node?.property?.name === 'ref' && same(source, node.object, param);
}

export const noEffectRefForwarding = effectRule(
  'Forward the ref directly in JSX or use useImperativeHandle.',
  ({ source, setup, call, report }) => {
    const component = enclosingFunction(call);
    for (const node of setup) {
      if (node.type === 'CallExpression' && externalRef(source, component, node.callee)) {
        report(node);
      }
      if (node.type !== 'AssignmentExpression' || node.left.property?.name !== 'current') {
        continue;
      }
      let target = node.left.object;
      if (
        target.type === 'CallExpression' &&
        binding(source, target.callee)?.defs[0]?.node.imported?.name === 'castMutableRef'
      ) {
        target = target.arguments[0];
      }
      if (externalRef(source, component, target)) {
        report(node);
      }
    }
  }
);
