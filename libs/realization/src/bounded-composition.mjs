import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { splitSentencesClean } from '../../kernel/src/sentences.mjs';
import { interpolateCnl, renderOrderedFragments } from './composition.mjs';

const splitter = { sentenceBreaks: '.!?', unspacedBreaks: '' };

function sentencesIn(text) {
  const sentences = splitSentencesClean(text, splitter);
  if (!sentences.length || /[\r\n]/u.test(text)
      || sentences.some((sentence) => !/[.!?]$/u.test(sentence))) {
    throw new Error('Expected complete CNL sentences');
  }
  return sentences;
}

function groupSentences(clauses, { min, max, maxClauses, terminator }) {
  const groups = [];
  let current = [];
  for (const clause of clauses) {
    if (!current.length) groups.push(current);
    current.push(clause);
    if (current.length === maxClauses || !clause.endsWith(terminator)) current = [];
  }

  if (groups.length > max || clauses.length < min) return null;
  const count = Math.min(max, clauses.length);
  // Splitting an existing group keeps all declared boundaries and can only reduce its length.
  while (groups.length < count) {
    const index = groups.findIndex((group) => group.length > 1);
    const group = groups[index];
    const boundary = Math.ceil(group.length / 2);
    groups.splice(index, 1, group.slice(0, boundary), group.slice(boundary));
  }
  return groups;
}

export function composeBounded(inputs, node) {
  const byId = new Map(inputs.map((wire) => [wire.id, wire]));
  const read = (key, type) => {
    const wire = byId.get(attrFirst(node, key));
    if (!wire || (type && wire.type !== type)) throw new Error('Invalid CNL composition port ' + key);
    return wire;
  };
  const group = read('group');
  const answer = read('template', 'cnl.template');
  const failure = read('failure', 'cnl.template');
  const invalid = read('invalid', 'cnl.template');

  const valuesFor = (field) => {
    const supplied = attrValues(node, 'field.' + field);
    if (supplied?.length) return supplied;
    return attrValues(group, field);
  };

  function reply(template, content) {
    const text = interpolateCnl(template, (field) => field === 'content' && content ? [content] : valuesFor(field));
    return { add: [new Circuit().makeWire(node.id + '.reply', 'chat.reply', {
      text, result: attrFirst(template, 'status'), source: group.id, template: template.id,
    }, { text: 'string', source: 'ref', template: 'ref' })] };
  }

  try {
    const bound = read('bound', 'plan.output_bound');
    const policy = read('policy', 'cnl.sentence_policy');
    const min = Number(attrFirst(bound, 'min'));
    const max = Number(attrFirst(bound, 'max'));
    const maxClauses = Number(attrFirst(policy, 'max_clauses_per_sentence'));
    const terminator = attrFirst(policy, 'terminator');
    if (attrFirst(bound, 'unit') !== 'sentence' || !Number.isInteger(min) || !Number.isInteger(max)
        || min < 1 || min > max || max > 99 || !Number.isInteger(maxClauses) || maxClauses < 1 || maxClauses > 99
        || !/^[.!?]$/u.test(terminator)) return reply(invalid);

    const fragments = renderOrderedFragments(inputs, node);
    if (attrFirst(node, 'intro')) fragments.unshift(interpolateCnl(read('intro', 'cnl.template'), valuesFor));
    const clauses = fragments.flatMap(sentencesIn);
    const groups = groupSentences(clauses, { min, max, maxClauses, terminator });
    if (!groups) return reply(failure);

    const separator = attrFirst(policy, 'separator');
    const prefixes = attrValues(policy, 'lower_prefix');
    const sentences = groups.map((members) => members.map((clause, index) => {
      const prefix = index && prefixes.find((value) => clause.startsWith(value)
        && /^\p{Ll}/u.test(clause.slice(value.length)));
      const cased = prefix ? prefix.toLowerCase() + clause.slice(prefix.length) : clause;
      return index === members.length - 1 ? cased : cased.slice(0, -terminator.length);
    }).join(separator));

    const content = sentences.join(attrFirst(policy, 'joiner'));
    const [wire] = reply(answer, content).add;
    const observed = splitSentencesClean(attrFirst(wire, 'text'), splitter);
    return observed.length === sentences.length && observed.every((sentence, index) => sentence === sentences[index])
      ? { add: [wire] } : reply(failure);
  } catch {
    return reply(invalid);
  }
}
