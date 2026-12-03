import { createHash } from 'node:crypto';
import { formatSop, parseSop } from '../../../kernel/src/sop.mjs';
import { loadStageCases } from '../../../evaluation/markdown.mjs';
import { wire } from '../../../evaluation/circuit-fixtures.mjs';

const sourceCases = loadStageCases();
const seed = id => {
  const fixture = sourceCases.find(candidate => candidate.id === id);
  const input = parseSop(fixture.input);
  return { id, passage: input.find(wire => wire.type === 'turn.passage') };
};
const modalSeed = seed('syntax_to_semantics/supplied-directive/wrong-envelope');
const imperativeSeed = seed('syntax_to_semantics/directive-relation/direct-complement-keeps-written-owner');
const concisionSeed = seed('syntax_to_plan/concision/aligned-comparative');
const quoted = 'The sample says “in fewer words”. Then it continues with a second sentence.';
const variants = [
  {
    family: 'imperative-deictic', seed: imperativeSeed, verb: 'Rewrite', head: 'this',
    body: 'The lantern went out after sunrise.',
  },
  {
    family: 'modal-deictic', seed: modalSeed, modal: 'Could', verb: 'revise', head: 'this',
    body: 'The garden opened yesterday after a period of construction.',
  },
  {
    family: 'explicit-text-operand', seed: concisionSeed, verb: 'Edit', determiner: 'this', head: 'text',
    body: 'The archivist inspected the entire shipment of seals.',
  },
  {
    family: 'body-collision', seed: imperativeSeed, verb: 'Polish', determiner: 'the', head: 'passage',
    body: quoted,
  },
];

const quote = JSON.stringify;
const known = (token, start, index) => ({ token, start, end: start + token.length, index });
const alternatives = [
  ['fewer', { degree: 'fewer' }, true],
  ['less', { degree: 'less' }, true],
  ['increase', { degree: 'more' }, false],
  ['wrong-dimension', { unit: 'sentences' }, false],
];

function makeInput(context, options = {}) {
  const { modal, verb, determiner, head } = context;
  const { degree = 'fewer', unit = 'words', marker = 'in' } = options;
  const roles = [];
  let header = '';
  function token(id, owner, slot, spelling) {
    if (header) header += ' ';
    roles.push({ ...known(spelling, header.length, roles.length), id, owner, slot });
    header += spelling;
  }
  if (modal) {
    token('modal', 'action', 'auxiliary', modal);
    token('listener', 'listener', 'head', 'you');
  }
  token('verb', 'action', 'verb', verb);
  if (determiner) token('determiner', 'target', 'dependent', determiner);
  token('target', 'target', 'head', options.target ?? head);
  if (options.hiddenDegree) header += ' no';
  token('marker', 'relation', 'marker', marker);
  token('degree', 'quantity', 'dependent', degree);
  token('unit', 'quantity', 'head', unit);

  const delimiter = context.family === 'body-collision' ? '\n' : ': ';
  const source = header + delimiter + context.body;
  const start = header.length + delimiter.length;
  const actualBody = options.changedBody ?? context.body;
  const parts = [wire('turn', 'turn.input', { text: quote(source) })];
  if (!options.noPassage) {
    parts.push(wire('passage', context.seed.passage.type, {
      turn: '$turn', boundary: quote('nlu.envelope.edit'), directive_end: header.length,
      start, end: start + actualBody.length, text: quote(actualBody),
    }));
  }
  parts.push(wire('action', 'syntax.clause', {
    form: modal ? 'interrogative' : 'imperative', verb: quote(verb),
    ...(modal && { auxiliary: quote(modal), subject: '$listener' }), complement: '$target',
  }));
  if (modal) parts.push(wire('listener', 'syntax.nominal', { head: quote('you') }));
  parts.push(wire('target', 'syntax.nominal', {
    head: quote(options.target ?? head), ...(determiner && { dependent: quote(determiner) }),
  }));
  parts.push(wire('quantity', 'syntax.nominal', { head: quote(unit), dependent: quote(degree) }));
  if (!options.noRelation) {
    parts.push(wire('relation', 'syntax.relation', {
      from: options.crossOwner ? '$target' : '$action', to: '$quantity', marker: quote(marker),
      ...(options.negated && { negation: quote('not') }),
    }));
  }

  for (const role of roles) {
    if (role.id === options.missingSpan || (options.noRelation && role.id === 'marker')) continue;
    let start = role.start;
    if (options.shiftDegree && role.id === 'degree') start += 1;
    if (options.bodyCollision && role.id === 'degree') start = source.lastIndexOf(role.token);
    const slots = {
      turn: '$turn', source: '$' + role.owner, field: role.slot, occurrence: 1,
      first: role.index, last: role.index, start, last_start: start, end: start + role.token.length,
      text: quote(role.token),
    };
    parts.push(wire('span.' + role.id, 'turn.lexical_span', slots));
    if (options.duplicateSpan === role.id) parts.push(wire('duplicate.' + role.id, 'turn.lexical_span', slots));
  }
  if (options.extraOperand) {
    parts.push(wire('audience', 'syntax.nominal', { head: quote('visitors') }));
    parts.push(wire('audience_link', 'syntax.relation', { from: '$action', to: '$audience', marker: quote('for') }));
  }
  return parts.join('\n');
}

const interventions = [
  [0, 'wrong-owner', { crossOwner: true }],
  [0, 'missing-source', { noPassage: true }],
  [0, 'wrong-target', { target: 'latency' }],
  [1, 'unowned-extra-clause', { extraOperand: true }],
  [1, 'missing-degree-witness', { missingSpan: 'degree' }],
  [1, 'duplicate-quantity-witness', { duplicateSpan: 'unit' }],
  [2, 'crossed-body', { changedBody: 'The crates came from a different warehouse.' }],
  [2, 'changed-geometry', { shiftDegree: true }],
  [2, 'missing-comparative-link', { noRelation: true }],
  [3, 'borrowed-body-occurrence', { bodyCollision: true }],
  [3, 'hidden-negative', { hiddenDegree: true }],
  [3, 'negated-relation', { negated: true }],
];

function testCase(context, name, options, expected) {
  return {
    id: context.family + '/' + name, family: context.family, origin: context.seed.id,
    input: makeInput(context, options),
    expected: expected ? {
      turn: 'turn', passage: 'passage', action: 'action', target: 'target',
      quantity: 'quantity', relation: 'relation', marker_span: 'span.marker',
      degree_span: 'span.degree', unit_span: 'span.unit', unit: 'word', direction: 'decrease',
    } : null,
  };
}
const cases = [
  ...variants.flatMap(context => alternatives.map(([name, options, expected]) => testCase(context, name, options, expected))),
  ...interventions.map(([index, name, options]) => testCase(variants[index], name, options, false)),
];
const digest = createHash('sha256').update(JSON.stringify(cases)).digest('hex');
console.log(JSON.stringify({ digest, cases }, null, 2));
