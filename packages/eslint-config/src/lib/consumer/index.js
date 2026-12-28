import path from 'node:path';

import { attribute, componentName, literal, prop, tagName } from './jsx.js';
import { hasRawThemeValues, isFlexWrapper, uiPropForUtility } from './styles.js';

const root = path.resolve(import.meta.dirname, '../../../../..');
const generatedAnchor = path.join(root, 'services/exp/src/components/GeneratedAnchor.tsx');
const staticService = path.join(root, 'services/static/src/');

function rule(message, check) {
  return {
    meta: { type: 'problem', schema: [], messages: { replace: message } },
    create(context) {
      return {
        JSXOpeningElement(node) {
          const result = check(context, node);
          if (!result) {
            return;
          }
          const data = typeof result === 'string' ? { replacement: result } : undefined;
          context.report({ node, messageId: 'replace', data });
        },
      };
    },
  };
}

const primitives = new Map([
  ['button', 'Button'],
  ['a', 'Link'],
  ['img', 'Image'],
  ['hr', 'Separator'],
  ['textarea', 'TextArea'],
  ['select', 'Select'],
]);
const semantic = new Map([
  ['p', 'Paragraph'],
  ['blockquote', 'Blockquote'],
  ['pre', 'Code'],
  ['code', 'Code'],
  ['ul', 'List'],
  ['ol', 'List'],
  ['li', 'List.Item'],
  ['table', 'Table'],
  ['thead', 'Table.Header'],
  ['tbody', 'Table.Body'],
  ['tfoot', 'Table.Footer'],
  ['tr', 'Table.Row'],
  ['th', 'Table.Head'],
  ['td', 'Table.Cell'],
  ['caption', 'Table.Caption'],
]);

function primitive(context, node) {
  const tag = tagName(context, node);
  // Anchorer previews submitted browser attributes verbatim, including target, type and download.
  if (node.name.name === 'a' && context.physicalFilename === generatedAnchor) {
    return undefined;
  }
  if (tag === 'input') {
    const type = attribute(node, componentName(context, node) === 'Text' ? 'htmlType' : 'type');
    const mode = type ? literal(context, type.value) : 'text';
    if (['button', 'submit', 'reset'].includes(mode)) {
      return 'Button';
    }
    if (['text', 'email', 'password', 'search', 'tel', 'url'].includes(mode)) {
      return 'Input';
    }
  }
  return primitives.get(tag);
}

function semanticComponent(context, node) {
  const tag = tagName(context, node);
  if (/^h[1-6]$/.test(tag)) {
    return 'Header';
  }
  if (
    tag === 'p' &&
    componentName(context, node) === 'Text' &&
    (attribute(node, 'aria-live') || ['alert', 'status'].includes(prop(context, node, 'role')))
  ) {
    return undefined;
  }
  const replacement = semantic.get(tag);
  if (replacement && componentName(context, node) !== replacement) {
    return replacement;
  }
  return undefined;
}

function handrolledInteraction(context, node) {
  const tag = tagName(context, node);
  if (
    !['div', 'span', 'section', 'article', 'li', 'p'].includes(tag) &&
    !['Text', 'Container', 'Stack', 'HStack', 'VStack'].includes(componentName(context, node))
  ) {
    return false;
  }
  if (['input', 'textarea', 'select', 'label', 'button', 'a'].includes(tag)) {
    return false;
  }
  const role = prop(context, node, 'role');
  return (
    ['button', 'link', 'switch', 'checkbox'].includes(role) ||
    attribute(node, 'onClick') ||
    (Number(prop(context, node, 'tabIndex')) >= 0 &&
      (attribute(node, 'onKeyDown') || attribute(node, 'onKeyUp')))
  );
}

function isMain(context, node) {
  return tagName(context, node) === 'main' || prop(context, node, 'role') === 'main';
}

function ownsMain(context, element) {
  const opening = element.openingElement;
  return (
    isMain(context, opening) ||
    (context.physicalFilename.startsWith(staticService) && opening.name.name === 'IndexLayout')
  );
}

// Compare siblings, keeping the alternatives within a single conditional mutually exclusive.
function containsMain(context, child) {
  if (child.type === 'JSXElement' && ownsMain(context, child)) {
    return true;
  }
  if (child.type === 'JSXExpressionContainer') {
    return containsMain(context, child.expression);
  }
  if (child.type === 'ConditionalExpression') {
    return containsMain(context, child.consequent) || containsMain(context, child.alternate);
  }
  if (child.type === 'LogicalExpression') {
    return containsMain(context, child.right);
  }
  return child.children?.some((nested) => containsMain(context, nested));
}

function duplicateMain(context, node) {
  if (!isMain(context, node)) {
    return false;
  }
  let element = node.parent;
  while (element.parent) {
    const parent = element.parent;
    if (
      ['JSXExpressionContainer', 'LogicalExpression', 'ConditionalExpression'].includes(parent.type)
    ) {
      element = parent;
      continue;
    }
    if (!['JSXElement', 'JSXFragment'].includes(parent.type)) {
      break;
    }
    if (parent.type === 'JSXElement' && ownsMain(context, parent)) {
      return true;
    }
    const siblings = parent.children;
    if (
      siblings.slice(0, siblings.indexOf(element)).some((child) => containsMain(context, child))
    ) {
      return true;
    }
    element = parent;
  }
  return false;
}

/** Component and interaction conventions for services and shared kits. */
export const consumerRules = {
  'prefer-ui-primitive': rule('Use {{replacement}} from @ermnvldmr/ui.', primitive),
  'prefer-semantic-ui': rule('Use {{replacement}} from @ermnvldmr/ui.', semanticComponent),
  'prefer-on-press': rule(
    'Use onPress to support pointer and keyboard activation.',
    (context, node) =>
      attribute(node, 'onClick') && ['Button', 'Link'].includes(componentName(context, node))
  ),
  'no-handrolled-interaction': rule(
    'Use an accessible Button, Link or Switch for activation.',
    handrolledInteraction
  ),
  'prefer-ui-props': rule(
    'Use {{replacement}} instead of duplicating a UI variant in className.',
    uiPropForUtility
  ),
  'prefer-stack': rule('Use HStack, VStack or Stack for this flex layout.', isFlexWrapper),
  'no-raw-theme-values': rule('Use a design token for this color.', hasRawThemeValues),
  'no-duplicate-landmarks': rule('Keep a single main landmark in this layout.', duplicateMain),
};
