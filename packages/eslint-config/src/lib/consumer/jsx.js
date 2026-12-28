/** Resolve immutable local aliases without guessing at runtime component props. */
export function resolve(context, node, seen = new Set()) {
  if (
    node?.type === 'JSXExpressionContainer' ||
    node?.type === 'TSAsExpression' ||
    node?.type === 'TSSatisfiesExpression'
  ) {
    return resolve(context, node.expression, seen);
  }
  if (node?.type !== 'Identifier' && node?.type !== 'JSXIdentifier') {
    return node;
  }
  if (seen.has(node)) {
    return undefined;
  }
  seen.add(node);
  for (let scope = context.sourceCode.getScope(node); scope; scope = scope.upper) {
    const variable = scope.set.get(node.name);
    if (!variable) {
      continue;
    }
    const def = variable.defs[0];
    if (def?.type === 'ImportBinding') {
      return def.node;
    }
    if (def?.parent?.kind === 'const' && def.node.id.type === 'Identifier') {
      return resolve(context, def.node.init, seen);
    }
    return undefined;
  }
  return node;
}

export function attribute(node, name) {
  return node.attributes.find((attr) => attr.name?.name === name);
}

export function literal(context, node) {
  const resolved = resolve(context, node);
  if (resolved?.type === 'Literal') {
    return resolved.value;
  }
  if (resolved?.type === 'TemplateLiteral' && !resolved.expressions.length) {
    return resolved.quasis[0].value.cooked;
  }
  return undefined;
}

export function prop(context, node, name) {
  return literal(context, attribute(node, name)?.value);
}

export function tagName(context, node) {
  if (node.name.type === 'JSXIdentifier' && /^[a-z]/.test(node.name.name)) {
    return node.name.name;
  }
  return prop(context, node, 'as') ?? literal(context, node.name);
}

export function componentName(context, node) {
  if (node.name.type === 'JSXMemberExpression') {
    const namespace = resolve(context, node.name.object);
    if (
      namespace?.type === 'ImportNamespaceSpecifier' &&
      namespace.parent.source.value === '@ermnvldmr/ui'
    ) {
      return node.name.property.name;
    }
  }
  const binding = resolve(context, node.name);
  if (binding?.type === 'ImportSpecifier') {
    return binding.parent.source.value === '@ermnvldmr/ui' ? binding.imported.name : undefined;
  }
  return binding?.name;
}
