import ts from 'typescript';

import { binding } from '../effects/analysis.js';

// A path describes which values a logging call consumes. For example, an array
// of LogMeta reads [each, 'name']. Do not inspect unrelated metadata fields.
export const each = Object.freeze({ from: 0 });

export function isRange(key) {
  return typeof key === 'object';
}

// Translate a rest binding's position to or from the original array.
function offsetPath([key, ...rest], offset) {
  if (typeof key === 'number') {
    return key + offset < 0 ? [] : [key + offset, ...rest];
  }
  return [{ from: Math.max(0, (key?.from ?? 0) + offset) }, ...rest];
}

function keyOf(member) {
  const key = member.property ?? member.key;
  return member.computed ? key.value : (key.name ?? key.value);
}

function matches(key, selected) {
  if (isRange(selected)) {
    return typeof key !== 'number' || key >= selected.from;
  }
  return key === undefined || String(key) === String(selected);
}

export function logSources(source, { typeOf, signature, checkLeaf }) {
  const { program } = source.parserServices;
  const checker = program.getTypeChecker();
  const active = new Set();
  const inspected = new WeakMap();

  function propertyKey(entry) {
    const key = keyOf(entry);
    if (key !== undefined) {
      return key;
    }
    const type = typeOf(entry.property ?? entry.key);
    return type.isStringLiteral() || type.isNumberLiteral() ? type.value : undefined;
  }

  function suppliesField(value, path) {
    trace(value, path);
    return definesField(value, path);
  }

  function definesField(value, path) {
    const [key] = path;
    if (typeof key !== 'string') {
      return false;
    }
    if (value.type === 'ConditionalExpression') {
      return definesField(value.consequent, path) && definesField(value.alternate, path);
    }
    const field = typeOf(value).getProperty(key);
    // logMeta is required, and explicit undefined clears a prior value.
    // Optional keys can be absent, leaving the earlier value in place.
    return (
      field &&
      !(field.flags & ts.SymbolFlags.Optional) &&
      (key === 'logMeta' ||
        !checker.isTypeAssignableTo(checker.getUndefinedType(), checker.getTypeOfSymbol(field)))
    );
  }

  function assignedFields(values, path) {
    for (const value of values.slice().reverse()) {
      if (suppliesField(value, path)) {
        break;
      }
    }
  }

  function objectFields(node, [key, ...rest], read) {
    // A later definite key wins. Earlier spreads remain relevant until then.
    for (const entry of node.properties.slice().reverse()) {
      if (entry.type === 'SpreadElement') {
        if (suppliesField(entry.argument, [key, ...rest])) {
          break;
        }
        continue;
      }
      const name = propertyKey(entry);
      if (matches(name, key)) {
        // A field holding an object shares it until consumption, whereas
        // a string is copied when the holder is constructed.
        trace(entry.value, rest, rest.length ? read : entry.value);
        if (name !== undefined && !isRange(key)) {
          break;
        }
      }
    }
  }

  function arrayItems(node, [key, ...rest]) {
    let index = 0;
    for (const item of node.elements) {
      if (typeof key === 'number' && index > key) {
        break;
      }
      if (item?.type === 'SpreadElement') {
        const type = typeOf(item.argument);
        const length = checker.isTupleType(type)
          ? checker.getTypeArguments(type).length
          : undefined;
        if (length === undefined) {
          // A variable-length spread can shift every subsequent position.
          trace(item.argument, [each, ...rest]);
          key = each;
        } else {
          const start = isRange(key) ? key.from : Number(key);
          if (start < index + length) {
            trace(item.argument, offsetPath([key, ...rest], -index));
          }
          index += length;
        }
        continue;
      }
      if (item && matches(index, key)) {
        trace(item, rest);
      }
      index++;
    }
  }

  // A callback parameter can inherit LogNodeInput from a heterogeneous
  // array. Only the element source establishes whether the name is static.
  function elementCallback(call) {
    if (call.type !== 'CallExpression' || call.callee.type !== 'MemberExpression') {
      return undefined;
    }
    const callback = call.arguments[0];
    if (!['ArrowFunctionExpression', 'FunctionExpression'].includes(callback?.type)) {
      return undefined;
    }
    const declaration = signature(call);
    if (
      !declaration ||
      !program.isSourceFileDefaultLibrary(declaration.getSourceFile()) ||
      !['Array', 'ReadonlyArray', 'Set', 'ReadonlySet'].includes(declaration.parent.name?.text) ||
      ![
        'map',
        'flatMap',
        'filter',
        'forEach',
        'some',
        'every',
        'find',
        'findLast',
        'findIndex',
        'findLastIndex',
      ].includes(declaration.name?.text)
    ) {
      return undefined;
    }
    return callback;
  }

  // Read the same pattern for a declaration, a parameter default or a later
  // assignment. Walk from the binding back to the slot in the source value.
  function tracePattern(child, path) {
    let selected = path;
    for (let parent = child.parent; parent; child = parent, parent = child.parent) {
      switch (parent.type) {
        case 'AssignmentPattern':
          trace(parent.right, selected);
          break;
        case 'Property':
          if (parent.parent.type !== 'ObjectPattern') {
            return false;
          }
          selected = [propertyKey(parent) ?? each, ...selected];
          break;
        case 'RestElement':
          break;
        case 'ObjectPattern':
          if (
            child.type === 'RestElement' &&
            parent.properties.some(
              (entry) => entry.type === 'Property' && propertyKey(entry) === selected[0]
            )
          ) {
            return false;
          }
          break;
        case 'ArrayPattern': {
          const index = parent.elements.indexOf(child);
          selected =
            child.type === 'RestElement' ? offsetPath(selected, index) : [index, ...selected];
          break;
        }
        case 'ArrowFunctionExpression':
        case 'FunctionExpression':
          if (parent.params[0] === child && elementCallback(parent.parent) === parent) {
            trace(parent.parent.callee.object, [each, ...selected]);
            return true;
          }
          return false;
        case 'VariableDeclarator':
          if (parent.id === child && parent.init) {
            trace(parent.init, selected);
          } else if (parent.parent.parent.type === 'ForOfStatement') {
            trace(parent.parent.parent.right, [each, ...selected]);
          }
          return false;
        case 'AssignmentExpression':
          if (parent.left === child) {
            trace(parent.right, selected);
          }
          return false;
        default:
          return false;
      }
    }
    return false;
  }

  function stableBinding(variable) {
    const definition = variable?.defs[0];
    return (
      definition?.type === 'Variable' &&
      definition.node.init &&
      !variable.references.some((reference) => reference.isWrite() && !reference.init)
    );
  }

  // Read a shared object's history once, at the use site. Following an alias
  // as a separate initializer would rewind the history to its declaration.
  function sharedBinding(variable) {
    const seen = new Set();
    while (!seen.has(variable)) {
      seen.add(variable);
      const declaration = variable.defs[0]?.node;
      if (!stableBinding(variable) || declaration.id.type !== 'Identifier') {
        break;
      }
      const origin = binding(source, declaration.init);
      if (!stableBinding(origin)) {
        break;
      }
      variable = origin;
    }
    return variable;
  }

  function earlierReferences(variable, read, prefix) {
    const references = new Set();
    walkReferences(variable, prefix, (member, rest) => {
      if (!rest.length && member.range[0] < read.range[0]) {
        references.add(member);
      }
    });
    return [...references].sort((left, right) => right.range[0] - left.range[0]);
  }

  function iteratorRead(node) {
    const parent = node.parent;
    if (parent.type === 'VariableDeclarator' && parent.init === node) {
      return parent.id;
    }
    if (parent.type === 'AssignmentExpression' && parent.right === node) {
      return parent.left;
    }
    return undefined;
  }

  // Backtrack selected slots through preceding operations. Iterator reads
  // consume entries, while destructuring a reusable array leaves it unchanged.
  function originalPath(variable, read, path) {
    let selected = path;
    for (let index = path.length - 1; index >= 0; index--) {
      if (isRange(path[index]) || typeof path[index] === 'number') {
        const prefix = path.slice(0, index);
        const slots = earlierReferences(variable, read, prefix);
        const original = beforeOperations(variable, slots, selected.slice(index));
        if (original[0] !== selected[index]) {
          selected = [...prefix, ...original];
        }
      }
    }
    return selected;
  }

  function beforeOperations(variable, slots, path) {
    const declaration = variable.defs[0]?.node;
    const init = declaration?.init;
    const block = declaration?.parent?.parent;
    let selected = path;
    let changed = false;
    for (const identifier of slots) {
      const member = identifier.parent;
      const call = member.parent;
      if (
        member.type === 'MemberExpression' &&
        propertyKey(member) === 'length' &&
        call.type === 'AssignmentExpression' &&
        call.left === member
      ) {
        return [each, ...path.slice(1)];
      }
      const pattern = iteratorRead(identifier);
      if (pattern?.type === 'ArrayPattern' && typeOf(identifier).getProperty('next')) {
        if (
          call.parent !== block ||
          pattern.elements.some((item) => item?.type === 'RestElement')
        ) {
          return [each, ...path.slice(1)];
        }
        selected = offsetPath(selected, pattern.elements.length);
        continue;
      }
      if (
        member.type !== 'MemberExpression' ||
        call.type !== 'CallExpression' ||
        call.callee !== member
      ) {
        continue;
      }
      const method = propertyKey(member);
      if (method === 'next') {
        let expression = call;
        while (
          expression.parent.type === 'MemberExpression' &&
          expression.parent.object === expression
        ) {
          expression = expression.parent;
        }
        if (
          expression.parent.type === 'CallExpression' &&
          expression.parent.arguments.includes(expression) &&
          !expression.parent.optional
        ) {
          expression = expression.parent;
        }
        const statement = expression.parent;
        if (
          (statement.type === 'ExpressionStatement' && statement.parent === block) ||
          (statement.type === 'VariableDeclarator' && statement.parent.parent === block)
        ) {
          selected = offsetPath(selected, 1);
          continue;
        }
        return [each, ...path.slice(1)];
      }
      if (
        !['shift', 'splice', 'reverse', 'sort', 'unshift', 'push', 'pop', 'copyWithin'].includes(
          method
        )
      ) {
        continue;
      }
      const [key, ...rest] = selected;
      // Do not assume a mutation happened exactly once across branches and loops.
      if (
        changed ||
        call.parent.type !== 'ExpressionStatement' ||
        call.parent.parent !== declaration?.parent?.parent
      ) {
        return [each, ...rest];
      }
      changed = true;
      if (method === 'shift') {
        selected = offsetPath(selected, 1);
      } else if (method === 'splice') {
        const [start, count, ...added] = call.arguments;
        if (
          typeof key === 'number' &&
          Number.isInteger(start?.value) &&
          Number.isInteger(count?.value)
        ) {
          if (key >= start.value + added.length) {
            selected = offsetPath(selected, count.value - added.length);
          }
        } else {
          return [each, ...rest];
        }
      } else if (
        method === 'reverse' &&
        init?.type === 'ArrayExpression' &&
        typeof key === 'number'
      ) {
        selected = [init.elements.length - 1 - key, ...rest];
      } else if (['sort', 'reverse', 'unshift', 'copyWithin'].includes(method)) {
        return [each, ...rest];
      }
    }
    return selected;
  }

  function collectionWrite(call, member, [key, ...rest]) {
    if (!isRange(key) && typeof key !== 'number') {
      return;
    }
    const method = propertyKey(member);
    if (method === 'push' && typeof key === 'number') {
      const init = binding(source, member.object)?.defs[0]?.node.init;
      if (init?.type === 'ArrayExpression' && key < init.elements.length) {
        return;
      }
    }
    if (!['add', 'push', 'unshift', 'splice', 'fill'].includes(method)) {
      return;
    }
    const values =
      method === 'fill'
        ? call.arguments.slice(0, 1)
        : call.arguments.slice(method === 'splice' ? 2 : 0);
    for (const value of values) {
      if (value.type === 'SpreadElement') {
        trace(value.argument, [each, ...rest]);
      } else {
        trace(value, rest);
      }
    }
  }

  function followBinding(pattern, path, visit) {
    if (!pattern) {
      return;
    }
    const [key, ...rest] = path;
    if (pattern.type === 'Identifier') {
      const alias = binding(source, pattern);
      if (alias) {
        visit(alias, path);
      }
    } else if (pattern.type === 'AssignmentPattern') {
      followBinding(pattern.left, path, visit);
    } else if (!path.length) {
      return;
    } else if (pattern.type === 'ObjectPattern') {
      for (const entry of pattern.properties) {
        if (entry.type === 'RestElement') {
          followBinding(entry.argument, path, visit);
        } else if (matches(propertyKey(entry), key)) {
          followBinding(entry.value, rest, visit);
        }
      }
    } else if (pattern.type === 'ArrayPattern') {
      for (const [index, entry] of pattern.elements.entries()) {
        if (entry?.type === 'RestElement') {
          followBinding(entry.argument, offsetPath(path, -index), visit);
        } else if (matches(index, key)) {
          followBinding(entry, rest, visit);
        }
      }
    }
  }

  function forwardedExpression(node) {
    const { parent } = node;
    if (
      (parent.type === 'ConditionalExpression' && parent.test !== node) ||
      parent.type === 'LogicalExpression' ||
      parent.type === 'TSAsExpression' ||
      parent.type === 'TSSatisfiesExpression' ||
      parent.type === 'TSNonNullExpression' ||
      parent.type === 'ChainExpression'
    ) {
      return forwardedExpression(parent);
    }
    return node;
  }

  function objectAssign(node) {
    const declaration = signature(node);
    return (
      declaration?.parent.name?.text === 'ObjectConstructor' &&
      declaration.name?.text === 'assign' &&
      program.isSourceFileDefaultLibrary(declaration.getSourceFile())
    );
  }

  // A holder keeps a reference to its inputs. A shallow spread only
  // shares nested objects, never the outer container itself.
  function holder(member, path) {
    const { parent } = member;
    if (
      parent.type === 'Property' &&
      parent.value === member &&
      parent.parent.type === 'ObjectExpression'
    ) {
      return holder(forwardedExpression(parent.parent), [propertyKey(parent) ?? each, ...path]);
    }
    if (parent.type === 'ArrayExpression') {
      return holder(forwardedExpression(parent), [parent.elements.indexOf(member), ...path]);
    }
    if (
      path.length > 0 &&
      parent.type === 'SpreadElement' &&
      parent.parent.type === 'ObjectExpression'
    ) {
      return holder(forwardedExpression(parent.parent), path);
    }
    if (
      path.length > 0 &&
      parent.type === 'SpreadElement' &&
      parent.parent.type === 'ArrayExpression'
    ) {
      const index = parent.parent.elements.indexOf(parent);
      const unknownLength = parent.parent.elements
        .slice(0, index)
        .some((item) => item?.type === 'SpreadElement');
      return holder(
        forwardedExpression(parent.parent),
        unknownLength ? [each, ...path.slice(1)] : offsetPath(path, index)
      );
    }
    // Copying a collection retains each element's identity. Object.assign
    // also returns its target, but copies only fields from its sources.
    const call =
      parent.type === 'MemberExpression' && parent.object === member ? parent.parent : parent;
    if (call.type === 'CallExpression' || call.type === 'NewExpression') {
      if (path.length && collectionSource(call) === member) {
        return holder(forwardedExpression(call), collectionPath(call, path));
      }
      if (
        call.type === 'CallExpression' &&
        parent === call &&
        (call.arguments[0] === member || path.length > 1) &&
        objectAssign(call)
      ) {
        return holder(forwardedExpression(call), path);
      }
    }
    return [member, path];
  }

  // Follow selected values through references, including aliases in holders
  // and iteration bindings. A spread copies its outer object, unlike a holder.
  function walkReferences(variable, path, visit, ancestors = new Set()) {
    if (ancestors.has(variable)) {
      return;
    }
    const seen = new Set(ancestors);
    seen.add(variable);
    const follow = (alias, keys) => walkReferences(alias, keys, visit, seen);
    for (const reference of variable.references) {
      let member = forwardedExpression(reference.identifier);
      let rest = path;
      while (
        member.parent.type === 'MemberExpression' &&
        member.parent.object === member &&
        rest.length
      ) {
        const name = propertyKey(member.parent);
        if (
          !matches(name, rest[0]) ||
          (isRange(rest[0]) && typeof name === 'string' && !/^\d+$/.test(name))
        ) {
          break;
        }
        member = forwardedExpression(member.parent);
        rest = rest.slice(1);
      }
      if (visit(member, rest, reference) === false) {
        continue;
      }
      [member, rest] = holder(member, rest);
      const parent = member.parent;
      if (parent.type === 'AssignmentExpression' && parent.right === member) {
        followBinding(parent.left, rest, follow);
      } else if (parent.type === 'VariableDeclarator' && parent.init === member) {
        followBinding(parent.id, rest, follow);
      } else if (rest.length && parent.type === 'ForOfStatement' && parent.right === member) {
        const pattern =
          parent.left.type === 'VariableDeclaration' ? parent.left.declarations[0].id : parent.left;
        followBinding(pattern, rest.slice(1), follow);
      } else if (
        rest.length &&
        parent.type === 'MemberExpression' &&
        parent.parent.type === 'CallExpression' &&
        parent.parent.callee === parent
      ) {
        const callback = elementCallback(parent.parent);
        if (callback) {
          followBinding(callback.params[0], rest.slice(1), follow);
        }
      }
    }
  }

  function writes(variable, path, start, end) {
    walkReferences(variable, path, (member, rest, reference) => {
      if (member.range[0] < start || member.range[0] > end) {
        return rest.length > 0;
      }
      const parent = member.parent;
      if (reference.isWrite() && !reference.init) {
        tracePattern(reference.identifier, path);
      }
      if (
        parent.type === 'MemberExpression' &&
        parent.parent.type === 'CallExpression' &&
        parent.parent.callee === parent
      ) {
        collectionWrite(parent.parent, parent, rest);
      } else if (
        parent.type === 'CallExpression' &&
        parent.arguments[0] === member &&
        objectAssign(parent)
      ) {
        assignedFields(parent.arguments.slice(1), rest);
      } else if (member !== reference.identifier) {
        tracePattern(member, rest);
      }
      // A selected string is copied, never shared by reference.
      return rest.length > 0;
    });
  }

  function localReference(node) {
    if (node.type === 'MemberExpression') {
      return localReference(node.object);
    }
    if (node.type === 'ChainExpression') {
      return localReference(node.expression);
    }
    return binding(source, node)?.defs[0]?.type === 'Variable';
  }

  // Limit straight-line writes to the interval between a definite
  // replacement and the read. Keep possible writes across closures.
  function writeWindow(variable, read, path) {
    const declaration = variable.defs[0]?.node;
    if (typeof path[0] !== 'string' || !stableBinding(variable)) {
      return [0, Infinity];
    }
    const block = declaration.parent.parent;
    let expression = read;
    while (expression.parent.type === 'MemberExpression') {
      expression = expression.parent;
    }
    // JSX and effect hooks retain metadata for later. Only a synchronous
    // log call has already taken its snapshot when the statement ends.
    const call = expression.parent;
    const immediate =
      call.type === 'CallExpression' && signature(call)?.name?.text !== 'useLogEffect';
    const end = immediate ? read.range[0] : Infinity;
    let statement = expression;
    while (statement.parent && statement.parent !== block) {
      // Only compare statement order in the same execution context.
      if (
        [
          'FunctionDeclaration',
          'FunctionExpression',
          'ArrowFunctionExpression',
          'BlockStatement',
        ].includes(statement.type)
      ) {
        return [0, Infinity];
      }
      statement = statement.parent;
    }
    if (
      !['ExpressionStatement', 'ReturnStatement', 'VariableDeclaration'].includes(statement.type) ||
      statement.parent !== block
    ) {
      return [0, Infinity];
    }
    for (const reference of earlierReferences(variable, read, [])) {
      if (
        reference.type !== 'Identifier' ||
        sharedBinding(binding(source, reference)) !== variable
      ) {
        continue;
      }
      const call = reference.parent;
      if (
        call.type === 'MemberExpression' &&
        call.object === reference &&
        propertyKey(call) === path[0] &&
        call.parent.type === 'AssignmentExpression' &&
        call.parent.left === call &&
        call.parent.operator === '=' &&
        call.parent.parent.type === 'ExpressionStatement' &&
        call.parent.parent.parent === block &&
        call.parent.range[1] < read.range[0]
      ) {
        return [reference.range[0], end];
      }
      if (
        call.type === 'CallExpression' &&
        call.arguments[0] === reference &&
        call.parent.type === 'ExpressionStatement' &&
        call.parent.parent === block &&
        call.range[1] < read.range[0] &&
        objectAssign(call) &&
        call.arguments.slice(1).some((value) => definesField(value, path))
      ) {
        return [reference.range[0], end];
      }
    }
    return [0, end];
  }

  function identifier(node, path, read) {
    const local = binding(source, node);
    const variable = local && path.length ? sharedBinding(local) : local;
    const definition = variable?.defs[0];
    const original = variable ? originalPath(variable, read, path) : path;
    if (variable) {
      const [start, end] = writeWindow(variable, read, path);
      writes(variable, original, start, end);
      if (original !== path) {
        // A write can target either the original position or the shifted slot.
        writes(variable, path, start, end);
      }
      if (start > 0) {
        return;
      }
    }
    if (definition?.type === 'Parameter' && tracePattern(definition.name, path)) {
      return;
    }
    if (
      definition?.type === 'Variable' &&
      definition.node.parent.parent.type === 'ForOfStatement'
    ) {
      tracePattern(definition.name, path);
      return;
    }
    if (definition?.type !== 'Variable' || !definition.node.init) {
      if (
        definition?.type !== 'Variable' ||
        !variable.references.some((ref) => ref.isWrite() && !ref.init)
      ) {
        checkLeaf(node, path);
      }
      return;
    }
    const type = typeOf(node);
    const { id, init } = definition.node;
    // A widened property or destructured binding can still have a literal origin.
    const reference =
      id.type !== 'Identifier' ||
      init.type === 'Literal' ||
      init.type === 'ConditionalExpression' ||
      (init.type === 'LogicalExpression' && init.left.type !== 'CallExpression') ||
      localReference(init);
    if (
      (!path.length && !reference && type === checker.getStringType()) ||
      (typeof path[0] === 'string' && !type.getProperty(path[0]) && type.getStringIndexType())
    ) {
      checkLeaf(node, path);
      return;
    }
    // A values() iterator observes its source at consumption time.
    // Array.from and array spreads, in contrast, take an immediate snapshot.
    if (
      id.type === 'Identifier' &&
      init.type === 'CallExpression' &&
      init.callee.type === 'MemberExpression' &&
      propertyKey(init.callee) === 'values' &&
      collectionSource(init)
    ) {
      trace(init.callee.object, original, read);
      return;
    }
    if (id.type === 'Identifier' && init.type === 'ObjectExpression') {
      trace(init, original, read);
      return;
    }
    tracePattern(definition.name, original);
  }

  function collectionPath(node, path) {
    // Filtering and set construction can move any input into a selected slot.
    if (
      node.type === 'NewExpression' ||
      (node.callee.type === 'MemberExpression' && propertyKey(node.callee) === 'filter')
    ) {
      return [each, ...path.slice(1)];
    }
    return path;
  }

  function collectionSource(node) {
    const declaration = signature(node);
    if (!declaration || !program.isSourceFileDefaultLibrary(declaration.getSourceFile())) {
      return undefined;
    }
    const owner = declaration.parent.name?.text;
    if (owner === 'SetConstructor' && node.type === 'NewExpression') {
      return node.arguments[0];
    }
    if (
      owner === 'ArrayConstructor' &&
      declaration.name?.text === 'from' &&
      node.arguments.length === 1
    ) {
      return node.arguments[0];
    }
    if (declaration.name?.text === 'filter' && ['Array', 'ReadonlyArray'].includes(owner)) {
      return node.callee.object;
    }
    if (declaration.name?.text === 'keys' && ['Set', 'ReadonlySet'].includes(owner)) {
      return node.callee.object;
    }
    if (
      declaration.name?.text === 'values' &&
      ['Array', 'ReadonlyArray', 'Set', 'ReadonlySet'].includes(owner)
    ) {
      return node.callee.object;
    }
    return undefined;
  }

  function visit(node, path, read) {
    switch (node.type) {
      case 'TSAsExpression':
      case 'TSNonNullExpression':
      case 'TSSatisfiesExpression':
      case 'ChainExpression':
        trace(node.expression, path);
        return;
      case 'ConditionalExpression':
        trace(node.consequent, path);
        trace(node.alternate, path);
        return;
      case 'LogicalExpression':
        trace(node.left, path);
        trace(node.right, path);
        return;
      case 'Identifier':
        identifier(node, path, read);
        return;
      case 'MemberExpression': {
        const key = propertyKey(node) ?? each;
        trace(node.object, [key, ...path], read);
        return;
      }
      case 'ObjectExpression':
        if (path.length) {
          objectFields(node, path, read);
          return;
        }
        break;
      case 'ArrayExpression':
        if (path.length) {
          arrayItems(node, path);
          return;
        }
        break;
      case 'CallExpression':
      case 'NewExpression': {
        if (
          path[0] === 'value' &&
          node.callee.type === 'MemberExpression' &&
          propertyKey(node.callee) === 'next' &&
          node.type === 'CallExpression'
        ) {
          const declaration = signature(node);
          if (declaration && program.isSourceFileDefaultLibrary(declaration.getSourceFile())) {
            trace(node.callee.object, [0, ...path.slice(1)]);
            return;
          }
        }
        if (isRange(path[0]) || typeof path[0] === 'number') {
          const callback = elementCallback(node);
          if (callback && propertyKey(node.callee) === 'map' && callback.expression) {
            trace(callback.body, path.slice(1));
            return;
          }
          const input = collectionSource(node);
          if (input) {
            trace(input, collectionPath(node, path));
            return;
          }
        } else if (node.type === 'CallExpression' && objectAssign(node)) {
          assignedFields(node.arguments, path);
          return;
        }
        break;
      }
    }
    checkLeaf(node, path);
  }

  function trace(node, path, read = node) {
    if (active.has(node)) {
      return;
    }
    const paths = inspected.get(node) ?? new Set();
    const key = JSON.stringify([read.range[0], ...path]);
    if (paths.has(key)) {
      return;
    }
    paths.add(key);
    inspected.set(node, paths);
    active.add(node);
    visit(node, path, read);
    active.delete(node);
  }

  return { trace, definesField };
}
