import { parse } from 'acorn';

const lexical = new Set(['head', 'lemma', 'verb', 'observed_verb', 'dependent', 'modifier', 'marker', 'word',
  'token', 'phrase', 'text', 'input_text', 'prompt', 'utterance', 'reply', 'answer', 'label', 'pattern', 'surface', 'template']);
const concrete = new Set(['id', 'subject', 'predicate', 'object', 'value', 'entity', 'source_id', 'iri', 'title']);
const semantic = new Set(['status', 'mode', 'kind', 'reason', 'role', 'form', 'method', 'operation', 'scope',
  'result_role', 'purpose', 'authority', 'direction', 'origin', 'polarity', 'activation', 'disposition', 'source']);
const readers = new Set(['attrFirst', 'attrValues', 'field', 'fields']);
const coercions = new Set(['String', 'fold', 'lower', 'foldCase', 'normalizeLabel', 'normalizeText', 'normalize']);
const stringTransforms = new Set(['toLowerCase', 'toUpperCase', 'trim', 'trimStart', 'trimEnd', 'normalize', 'at', 'slice']);
const storageMethods = new Set(['byType', 'ofType', 'firstOfType']);
const compareOps = new Set(['===', '!==', '==', '!=', '<', '>', '<=', '>=']);
const responseFunction = /reply|answer|respond|response/iu;
const outputNames = /^(?:reply|answer|response|responseText|replyText|answerText)$/u;
const surfaceParameter = /^(?:text|(?:input|user|reply|answer|response|raw)Text|prompt|utterance|reply|answer)$/u;
const functionNode = node => /(?:Function|Method)/u.test(node.type);
const literal = node => node?.type === 'Literal' && !node.regex ? node.value
  : node?.type === 'TemplateLiteral' && !node.expressions.length ? node.quasis[0].value.cooked : undefined;
const memberName = node => node?.type === 'MemberExpression' ? node.computed ? literal(node.property) : node.property.name : undefined;
const propertyName = node => node?.computed ? literal(node.key) : node?.key?.name ?? literal(node?.key);
const domainLiteral = value => typeof value === 'string' ? /[\p{L}\p{N}]/u.test(value) : typeof value === 'number';
const tag = value => typeof value === 'string' && /^\w+\.[\w.]+$/u.test(value);
const policyRegex = pattern => /\p{L}/u.test(pattern
  .replace(/\\[pP]\{[^}]+\}|\\[a-zA-Z]|\[\^?[A-Za-z]-[A-Za-z]\]/gu, '').replace(/\[(?:[A-Za-z]-[A-Za-z]|[^\p{L}\]])*\]/gu, ''));

function childNodes(node) {
  return Object.entries(node).filter(([key]) => !['loc', 'range'].includes(key)).flatMap(([, value]) =>
    Array.isArray(value) ? value.filter(item => typeof item?.type === 'string')
      : typeof value?.type === 'string' ? [value] : []);
}

function locate(root) {
  const contexts = new WeakMap();
  const parents = new WeakMap();
  const readersByImport = new Set();
  const nodes = [];
  const scope = outer => ({ outer, bindings: new Map() });
  function bind(pattern, expr, at, extra = {}) {
    if (!pattern) return;
    if (pattern.type === 'Identifier') at.bindings.set(pattern.name, { expr, anchor: pattern, ...extra });
    if (pattern.type === 'ObjectPattern') for (const property of pattern.properties) {
      if (property.type === 'Property') bind(property.value, expr, at, { ...extra, key: propertyName(property) });
    }
    if (pattern.type === 'ArrayPattern') for (const item of pattern.elements) bind(item, expr, at, { ...extra, element: true });
    if (pattern.type === 'AssignmentPattern') bind(pattern.left, expr ?? pattern.right, at, extra);
  }
  function walk(node, outer, parent) {
    const createsScope = functionNode(node) || ['BlockStatement', 'CatchClause', 'ForOfStatement', 'ForInStatement', 'ForStatement'].includes(node.type);
    const current = createsScope ? scope(outer) : outer;
    contexts.set(node, current);
    if (parent) parents.set(node, parent);
    nodes.push(node);
    if (node.type === 'ImportDeclaration') for (const spec of node.specifiers) {
      if (readers.has(spec.imported?.name)) readersByImport.add(spec.local.name);
    }
    if (node.type === 'FunctionDeclaration') bind(node.id, node, outer);
    if (functionNode(node) && node.params) for (const param of node.params) bind(param, undefined, current, { parameter: true, param });
    if (node.type === 'VariableDeclarator') {
      const declaration = parents.get(node);
      const loop = declaration && parents.get(declaration);
      bind(node.id, node.init ?? (loop?.type === 'ForOfStatement' ? loop.right : undefined), current,
        { element: loop?.type === 'ForOfStatement' });
    }
    for (const child of childNodes(node)) walk(child, current, node);
  }
  walk(root, scope(null), null);
  function binding(node) {
    for (let frame = contexts.get(node); frame; frame = frame.outer) {
      if (frame.bindings.has(node.name)) return frame.bindings.get(node.name);
    }
    return undefined;
  }
  // Straight assignments are also common aliases. Keep all writes for conservative origin tracking.
  for (const node of nodes) {
    if (node.type !== 'AssignmentExpression' || node.operator !== '=' || node.left.type !== 'Identifier') continue;
    const entry = binding(node.left);
    if (entry) (entry.writes ??= []).push(node.right);
  }
  return { parents, nodes, binding, readersByImport };
}

function analysis(root, schema) {
  const { parents, nodes, binding, readersByImport } = locate(root);
  const findings = [];
  const ret = (slot, node, type) => ({ slot, type, refs: [node] });

  function callName(node, seen = new Set()) {
    if (node?.type === 'MemberExpression') return memberName(node);
    if (node?.type !== 'Identifier') return undefined;
    if (readers.has(node.name) || readersByImport.has(node.name) || coercions.has(node.name)) return node.name;
    const entry = binding(node);
    if (!entry || seen.has(entry)) return node.name;
    if (entry.key && readers.has(entry.key)) return entry.key;
    return entry.expr ? callName(entry.expr, new Set([...seen, entry])) : node.name;
  }

  function declaredCollection(node, seen = new Set()) {
    if (!node) return undefined;
    if (node.type === 'CallExpression' && storageMethods.has(memberName(node.callee))) return literal(node.arguments[0]);
    if (node.type === 'CallExpression' && ['filter', 'slice', 'toReversed', 'find'].includes(memberName(node.callee)))
      return declaredCollection(node.callee.object, seen);
    if (node.type !== 'Identifier') return undefined;
    const entry = binding(node);
    if (!entry || seen.has(entry)) return undefined;
    return declaredCollection(entry.expr, new Set([...seen, entry]));
  }

  function parameterType(entry) {
    for (let parent = parents.get(entry.anchor); parent; parent = parents.get(parent)) {
      if (!functionNode(parent)) continue;
      const call = parents.get(parent);
      if (parent.params?.[0] === entry.param && call?.type === 'CallExpression' && call.callee.type === 'MemberExpression') {
        return declaredCollection(call.callee.object);
      }
      return undefined;
    }
    return undefined;
  }

  function currentType(node, at, seen = new Set()) {
    if (!node) return undefined;
    if (node.type === 'ObjectExpression') return literal(node.properties.find(item => propertyName(item) === 'type')?.value);
    if (node.type === 'MemberExpression' && String(memberName(node) ?? '').match(/^\d+$/u))
      return declaredCollection(node.object);
    if (node.type === 'CallExpression' && memberName(node.callee) === 'find') return declaredCollection(node);
    if (node.type !== 'Identifier') return undefined;
    const entry = binding(node);
    if (entry && seen.has(entry)) return undefined;
    for (let parent = parents.get(at), child = at; parent; child = parent, parent = parents.get(parent)) {
      const guard = parent.type === 'LogicalExpression' && parent.operator === '&&' && parent.right === child ? parent.left
        : (parent.type === 'IfStatement' || parent.type === 'ConditionalExpression') && parent.consequent === child ? parent.test : undefined;
      const narrowed = guardedType(guard, node);
      if (narrowed) return narrowed;
    }
    if (entry?.element) return declaredCollection(entry.expr);
    if (entry?.parameter) return parameterType(entry);
    if (!entry?.expr) return undefined;
    return currentType(entry.expr, at, new Set([...seen, entry]));
  }

  function guardedType(test, node) {
    if (test?.type === 'LogicalExpression' && test.operator === '&&') return guardedType(test.left, node) ?? guardedType(test.right, node);
    if (test?.type !== 'BinaryExpression' || !['===', '=='].includes(test.operator)) return undefined;
    for (const [side, other] of [[test.left, test.right], [test.right, test.left]]) {
      if (memberName(side) === 'type' && side.object.type === 'Identifier' && side.object.name === node.name
          && binding(side.object) === binding(node) && (schema.hasType(literal(other)) || schema.externalType(literal(other)))) return literal(other);
    }
    return undefined;
  }

  function getter(node) {
    if (!node || node.type !== 'Identifier') return undefined;
    const target = binding(node)?.expr;
    if (!target || !functionNode(target) || target.async || target.generator) return undefined;
    const { body } = target;
    const value = body.type !== 'BlockStatement' ? body : body.body.length === 1 && body.body[0].type === 'ReturnStatement'
      ? body.body[0].argument : undefined;
    return value ? { target, value } : undefined;
  }

  function domain(node, at = node, seen = new Set()) {
    if (!node) return undefined;
    if (node.type === 'ChainExpression') return domain(node.expression, at, seen);
    if (node.type === 'Identifier') {
      const entry = binding(node);
      if (entry && !seen.has(entry)) {
        const next = new Set([...seen, entry]);
        if (entry.key) {
          const info = access(entry.key, entry.expr, at, entry.anchor, entry.parameter,
            entry.parameter && parameterType(entry));
          if (info) return info;
        }
        const info = [entry.expr, ...(entry.writes ?? [])].map(expr => domain(expr, at, next)).find(Boolean);
        if (info) return { ...info, refs: [...info.refs, entry.anchor] };
        if (entry.parameter) {
          const callback = parents.get(entry.anchor);
          const call = callback && parents.get(callback);
          if (callback?.params?.[0] === entry.param && call?.type === 'CallExpression'
              && ['map', 'find', 'filter', 'some', 'every'].includes(memberName(call.callee))) {
            const source = domain(call.callee.object, at, next);
            if (source) return source;
          }
          if (surfaceParameter.test(node.name)) return ret('text', node);
        }
      }
      return undefined;
    }
    if (node.type === 'CallExpression') {
      const name = callName(node.callee);
      if ((readers.has(name) || readersByImport.has(name)) && typeof literal(node.arguments[1]) === 'string') {
        const slot = literal(node.arguments[1]);
        return ret(slot, node, currentType(node.arguments[0], at));
      }
      if (coercions.has(name)) return domain(node.arguments[0], at, seen);
      if (stringTransforms.has(name) && node.callee.type === 'MemberExpression') return domain(node.callee.object, at, seen);
      const local = getter(node.callee);
      if (local && !seen.has(local.target)) {
        const next = new Set([...seen, local.target]);
        const argument = local.target.params.findIndex(parameter => parameter.type === 'Identifier'
          && local.value.type === 'Identifier' && parameter.name === local.value.name);
        const info = argument >= 0 ? domain(node.arguments[argument], at, next) : domain(local.value, at, next);
        if (info) return { ...info, refs: [...info.refs, node, local.value] };
      }
    }
    if (node.type === 'MemberExpression') {
      const key = memberName(node);
      if (key === undefined || key === 'length' || /^\d+$/u.test(String(key))) {
        if (key === 'length') return undefined;
        return domain(node.object, at, seen);
      }
      return access(key, node.object, at, node);
    }
    if (node.type === 'LogicalExpression' || node.type === 'ConditionalExpression') {
      return domain(node.left ?? node.consequent, at, seen) ?? domain(node.right ?? node.alternate, at, seen);
    }
    return undefined;
  }

  function access(key, object, at, anchor, parameter = false, contextualType) {
    const attrs = memberName(object) === 'attrs' || object?.type === 'Identifier' && binding(object)?.key === 'attrs';
    const owner = memberName(object) === 'attrs' ? object.object : object?.type === 'Identifier' && binding(object)?.key === 'attrs'
      ? binding(object).expr : object;
    const type = contextualType || currentType(owner, at);
    const wire = attrs || type || parameter || /^(?:wire|row|node|edge|fact|record|term|nominal|clause|candidate|goal|reply|sentence|request|result|value|plan|step|slot)$/u.test(owner?.name ?? '');
    if (key === 'type' && wire) return ret(key, anchor, type);
    if ((wire || lexical.has(key)) && (lexical.has(key) || concrete.has(key) || semantic.has(key))) return ret(key, anchor, type);
    return undefined;
  }

  function constants(node, seen = new Set()) {
    if (!node) return [];
    if (node.type === 'ChainExpression') return constants(node.expression, seen);
    if (node.type === 'Identifier') {
      const entry = binding(node);
      if (!entry || seen.has(entry)) return [];
      return [entry.expr, ...(entry.writes ?? [])].flatMap(expr => constants(expr, new Set([...seen, entry])))
        .map(item => ({ ...item, refs: [...item.refs, entry.anchor] }));
    }
    if (node.type === 'Literal' && node.regex) return [{ regex: node.regex.pattern, refs: [node] }];
    if (literal(node) !== undefined) return [{ value: literal(node), refs: [node] }];
    if (node.type === 'ArrayExpression') return node.elements.flatMap(item => constants(item?.argument ?? item, seen));
    if (node.type === 'ObjectExpression') return node.properties.flatMap(property => property.type === 'SpreadElement'
      ? constants(property.argument, seen) : nodeValue(property, propertyName(property)));
    if ((node.type === 'NewExpression' || node.type === 'CallExpression') && ['Set', 'Map', 'RegExp', 'freeze'].includes(callName(node.callee))) {
      const entries = constants(node.arguments[0], seen);
      if (callName(node.callee) === 'RegExp') return entries.map(entry => ({ regex: entry.value, refs: entry.refs }));
      if (callName(node.callee) === 'Map' && node.arguments[0]?.type === 'ArrayExpression')
        return node.arguments[0].elements.flatMap(row => constants(row?.elements?.[0], seen));
      return entries;
    }
    if (node.type === 'BinaryExpression' && node.operator === '+') {
      const [a] = constants(node.left, seen);
      const [b] = constants(node.right, seen);
      if (typeof a?.value === 'string' && typeof b?.value === 'string') return [{ value: a.value + b.value, refs: [...a.refs, ...b.refs] }];
    }
    return [];
  }

  function scalarOutput(node, seen = new Set()) {
    if (!node || seen.has(node)) return [];
    const next = new Set([...seen, node]);
    if (node.type === 'ConditionalExpression') return [...scalarOutput(node.consequent, next), ...scalarOutput(node.alternate, next)];
    if (node.type === 'LogicalExpression') return [...scalarOutput(node.left, next), ...scalarOutput(node.right, next)];
    if (node.type === 'Identifier') {
      const entry = binding(node);
      return [entry?.expr, ...(entry?.writes ?? [])].flatMap(expr => scalarOutput(expr, next));
    }
    if (['Literal', 'TemplateLiteral', 'BinaryExpression'].includes(node.type)) return constants(node);
    return [];
  }

  function namedReply(functionDeclaration) {
    const owner = parents.get(functionDeclaration);
    return responseFunction.test(functionDeclaration.id?.name ?? owner?.id?.name ?? propertyName(owner) ?? '');
  }

  function replies(node) {
    for (let parent = parents.get(node); parent; parent = parents.get(parent)) {
      if (functionNode(parent)) return namedReply(parent);
    }
    return false;
  }

  const nodeValue = (node, value) => value === undefined ? [] : [{ value, refs: [node.key ?? node] }];

  function report(node, origin, values, form) {
    if (!origin) return;
    const bad = values.filter(({ value, regex }) => {
      if (regex !== undefined) return typeof regex === 'string' && policyRegex(regex);
      if (!domainLiteral(value)) return false;
      return origin.slot !== 'type' || tag(value) && !schema.hasType(value);
    });
    if (!bad.length) return;
    const advisory = origin.slot === 'type' && bad.every(({ value }) => schema.externalType(value));
    const refs = [node, ...origin.refs, ...bad.flatMap(item => item.refs)];
    const exactEnum = origin.type && bad.some(({ value }) => schema.declaresEnum(origin.type, origin.slot, value));
    const code = advisory ? 'external-schema-review' : exactEnum ? 'literal-enum-routing'
      : origin.slot === 'type' || semantic.has(origin.slot) ? 'undeclared-wire-decision'
      : lexical.has(origin.slot) ? 'literal-language-decision' : 'literal-wire-decision';
    const location = origin.type ? origin.type + '.' + origin.slot : origin.slot;
    const remedy = advisory ? 'Verify this type in the upstream A1 schema.'
      : exactEnum ? 'The exact slot declares the value, but the behavior selection belongs in SOP.'
      : 'Resolve it through a scoped SOP declaration or rule.';
    findings.push({ advisory, code, node, refs, message: form + ' on ' + location + ' uses '
      + bad.map(({ value, regex }) => regex === undefined ? JSON.stringify(value) : '/' + regex + '/').join(', ')
      + '. ' + remedy });
  }

  function declaredSlot(node, origin) {
    if (!origin?.type || !schema.hasType(origin.type) || origin.slot === 'type' || origin.slot === 'id'
        || schema.hasSlot(origin.type, origin.slot)) return;
    findings.push({ node, refs: [node], code: 'undeclared-wire-slot',
      message: 'The local schema does not declare ' + origin.type + '.' + origin.slot + '. Verify the exact type and slot.' });
  }

  for (const node of nodes) {
    if (node.type === 'BinaryExpression' && compareOps.has(node.operator)) {
      report(node, domain(node.left, node), constants(node.right), 'Literal comparison');
      report(node, domain(node.right, node), constants(node.left), 'Literal comparison');
    }
    if (node.type === 'SwitchStatement') for (const arm of node.cases) {
      if (arm.test) report(arm.test, domain(node.discriminant, node), constants(arm.test), 'Switch case');
    }
    if (node.type === 'CallExpression') {
      const method = memberName(node.callee);
      const object = node.callee.object;
      const [first] = node.arguments;
      if (storageMethods.has(method)) report(first ?? node, ret('type', node), constants(first), 'Literal wire type selector');
      if (readers.has(callName(node.callee)) || readersByImport.has(callName(node.callee))) declaredSlot(node, domain(node));
      if (['test', 'exec', 'includes', 'has', 'get', 'indexOf', 'lastIndexOf', 'some', 'every', 'find'].includes(method)) {
        report(node, domain(first, node), constants(object), 'Literal matcher or lookup');
      }
      if (method === 'makeWire' || node.callee.name === 'makeWire') {
        const [address, tag, attrs] = node.arguments;
        const type = literal(tag);
        if (typeof type === 'string' && /^(?:sem|plan|lower|exec|cnl)\./u.test(type)) {
          report(tag, ret('type', node), constants(tag), 'Semantic wire declaration');
          const addressValues = scalarOutput(address).filter(item => typeof item.value === 'string');
          report(node, ret('id', address ?? node, type), addressValues, 'Hardcoded semantic wire address');
          if (attrs?.type === 'ObjectExpression') for (const attr of attrs.properties) {
            const key = propertyName(attr);
            if (key) declaredSlot(attr, ret(key, attr, type));
            if (lexical.has(key) || concrete.has(key) || semantic.has(key))
              report(attr, ret(key, attr, type), scalarOutput(attr.value), 'Hardcoded semantic output');
          }
        }
      }
      if (['includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'match', 'matchAll', 'search', 'replace', 'replaceAll', 'split'].includes(method)) {
        report(node, domain(object, node), constants(first), 'Literal text matcher');
      }
    }
    if (node.type === 'MemberExpression') {
      if (node.computed) report(node, domain(node.property, node), constants(node.object), 'Literal dispatch table');
      const attrs = node.object;
      if (memberName(attrs) === 'attrs' || attrs.type === 'Identifier' && binding(attrs)?.key === 'attrs') {
        const key = memberName(node);
        const owner = memberName(attrs) === 'attrs' ? attrs.object : binding(attrs).expr;
        if (typeof key === 'string') declaredSlot(node, ret(key, node, currentType(owner, node)));
      }
    }
    if (node.type === 'Property' && (outputNames.test(String(propertyName(node) ?? ''))
        || propertyName(node) === 'text' && replies(node))) {
      report(node, ret('reply', node), scalarOutput(node.value), 'Hardcoded reply content');
    }
    if (node.type === 'ReturnStatement' && replies(node)) {
      report(node, ret('reply', node), scalarOutput(node.argument), 'Hardcoded reply content');
    }
    if (node.type === 'ArrowFunctionExpression' && node.expression && namedReply(node)) {
      report(node.body, ret('reply', node.body), scalarOutput(node.body), 'Hardcoded reply content');
    }
    if (node.type === 'VariableDeclarator' && outputNames.test(node.id.name ?? '')) {
      report(node, ret('reply', node), scalarOutput(node.init), 'Hardcoded reply content');
    }
    if (node.type === 'AssignmentExpression' && outputNames.test(String(memberName(node.left) ?? node.left.name ?? ''))) {
      report(node, ret('reply', node), scalarOutput(node.right), 'Hardcoded reply content');
    }
  }
  return findings;
}

export function checkJavaScript(text, schema, ranges = [[1, Infinity]]) {
  let ast;
  try {
    ast = parse(text, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true });
  } catch (moduleError) {
    try {
      ast = parse(text, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowHashBang: true, allowReturnOutsideFunction: true });
    } catch {
      return [{ code: 'parse-error', line: moduleError.loc?.line ?? 1, column: (moduleError.loc?.column ?? 0) + 1,
        message: moduleError.message }];
    }
  }
  const seen = new Set();
  return analysis(ast, schema).filter(({ refs }) => refs.some(({ loc }) =>
    ranges.some(([from, to]) => loc.start.line <= to && loc.end.line >= from))).flatMap(({ advisory = false, code, node, message }) => {
    const line = node.loc.start.line;
    const column = node.loc.start.column + 1;
    const identity = JSON.stringify([code, line, column, message]);
    if (seen.has(identity)) return [];
    seen.add(identity);
    return [{ advisory, code, line, column, message }];
  });
}
