import { attribute, componentName, resolve } from './jsx.js';

function templateClasses(context, node, collect) {
  let variants = [node.quasis[0].value.cooked ?? ''];
  for (const [index, expression] of node.expressions.entries()) {
    const next = node.quasis[index + 1].value.cooked ?? '';
    const value = resolve(context, expression);
    const choices = value?.type === 'Literal' ? [String(value.value)] : collect(expression);
    // Keep prefixes and whitespace attached to their tokens. Bound expansion for long templates.
    if (!choices.length || variants.length * choices.length > 32) {
      variants = variants.map((prefix) => prefix + '${dynamic}' + next);
    } else {
      variants = variants.flatMap((prefix) => choices.map((choice) => prefix + choice + next));
    }
  }
  return variants;
}

function strings(context, node, mode = 'className', cache = new Map()) {
  const value = resolve(context, node);
  if (!value) {
    return [];
  }
  if (cache.has(value)) {
    return cache.get(value);
  }
  // Break recursive references, then reuse the alternatives at each occurrence.
  cache.set(value, []);
  const collect = (child) => strings(context, child, mode, cache);
  const values = [...new Set(collectStrings(context, value, mode, collect))];
  cache.set(value, values);
  return values;
}

function collectStrings(context, value, mode, collect) {
  switch (value.type) {
    case 'Literal':
      return typeof value.value === 'string' || typeof value.value === 'number'
        ? [String(value.value)]
        : [];
    case 'TemplateLiteral':
      if (mode === 'className') {
        return templateClasses(context, value, collect);
      }
      return [...value.quasis.map((part) => part.value.raw), ...value.expressions.flatMap(collect)];
    case 'ConditionalExpression':
      return [...collect(value.consequent), ...collect(value.alternate)];
    case 'LogicalExpression':
      return value.operator === '&&'
        ? collect(value.right)
        : [...collect(value.left), ...collect(value.right)];
    case 'CallExpression':
      return ['cn', 'clsx', 'classNames'].includes(value.callee.name)
        ? value.arguments.flatMap(collect)
        : [];
    case 'ArrayExpression':
      return value.elements.flatMap(collect);
    case 'ObjectExpression':
      return value.properties.flatMap((property) => {
        if (property.type === 'SpreadElement') {
          return collect(property.argument);
        }
        if (mode === 'style') {
          return collect(property.value);
        }
        // clsx emits the keys of truthy entries. Values only decide whether to include a key.
        const condition = resolve(context, property.value);
        if (condition?.type === 'Literal' && !condition.value) {
          return [];
        }
        if (!property.computed && property.key.type === 'Identifier') {
          return [property.key.name];
        }
        return collect(property.key);
      });
    default:
      return [];
  }
}

export function isFlexWrapper(context, node) {
  if (
    node.name.name !== 'div' ||
    node.attributes.some((attr) => !['className', 'ref', 'key'].includes(attr.name?.name))
  ) {
    return false;
  }
  const classes = strings(context, attribute(node, 'className')?.value).join(' ').split(/\s+/);
  return (
    classes.includes('flex') &&
    classes.some((name) => /^(flex-(col|row|wrap)|items-|justify-|gap-)/.test(name))
  );
}

const palette =
  /(?:^|:|\s)(?:text|bg|border|ring|outline|fill|stroke|shadow|from|via|to|decoration|accent)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})(?:\/|\s|$)/;
const color = /(?<!url\()#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lch|lab|hwb)\(/i;

function hasNamedColor(context, style) {
  const resolved = resolve(context, style);
  if (resolved?.type !== 'ObjectExpression') {
    return false;
  }
  return resolved.properties.some(({ key, value }) => {
    const property = key?.name ?? key?.value;
    if (!/^(?:color|fill|stroke|[a-zA-Z]+Color)$/.test(property)) {
      return false;
    }
    return strings(context, value, 'style').some(
      (text) =>
        /^[a-z]+$/i.test(text) &&
        !/^(?:currentColor|transparent|inherit|initial|revert|unset|none)$/i.test(text)
    );
  });
}

export function hasRawThemeValues(context, node) {
  const classes = strings(context, attribute(node, 'className')?.value);
  const style = attribute(node, 'style')?.value;
  return (
    classes.some((value) => palette.test(value) || color.test(value)) ||
    strings(context, style, 'style').some((value) => color.test(value)) ||
    hasNamedColor(context, style)
  );
}

// Match only spacing values supported by the Stack and Container variants.
const spacing = new Set(
  '0 0.5 1 1.5 2 2.5 3 3.5 4 5 6 7 8 9 10 11 12 14 16 20 24 28 32 36 40 44 48 52 56 60 64 72 80 96'.split(
    ' '
  )
);

const stackProps = [
  [/^items-(start|end|center|baseline|stretch)$/, 'align'],
  [/^justify-(start|end|center|between|around|evenly)$/, 'justify'],
  [/^flex-(nowrap|wrap|wrap-reverse)$/, 'wrap'],
];
const utilityProps = new Map([
  ['Stack', [...stackProps, [/^flex-(row|col)(-reverse)?$/, 'direction']]],
  ['HStack', stackProps],
  ['VStack', stackProps],
  [
    'Container',
    [
      [/^rounded-(none|sm|md|lg|full)$/, 'rounded'],
      [/^shadow-md$/, 'shadow'],
      [/^max-w-(screen-(sm|md|lg|xl)|none)$/, 'maxWidth'],
    ],
  ],
  [
    'Text',
    [
      [/^font-bold$/, 'bold'],
      [/^italic$/, 'italic'],
      [/^underline$/, 'underline'],
      [/^line-through$/, 'strike'],
      [/^text-(left|center|right|justify)$/, 'align'],
    ],
  ],
]);

export function uiPropForUtility(context, node) {
  const component = componentName(context, node);
  const variants = utilityProps.get(component);
  if (!variants) {
    return undefined;
  }
  const tokens = strings(context, attribute(node, 'className')?.value).flatMap((value) =>
    value.split(/\s+/)
  );
  for (const token of tokens) {
    if (component === 'Container' && token.startsWith('p-') && spacing.has(token.slice(2))) {
      return 'Container.padding';
    }
    if (component.endsWith('Stack') && token.startsWith('gap-') && spacing.has(token.slice(4))) {
      return component + '.gap';
    }
    const match = variants.find(([pattern]) => pattern.test(token));
    if (match) {
      return component + '.' + match[1];
    }
  }
  return undefined;
}
