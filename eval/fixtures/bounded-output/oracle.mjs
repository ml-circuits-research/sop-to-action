// Independent sentence segmenter and physical output/evidence checks.
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';

const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
const normalization = (text) => text.trim().replace(/\s+/gu, ' ').toLowerCase();

export function sentenceCount(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 16000) return null;
  const pieces = [...sentences.segment(text.trim())].map(({ segment }) => segment.trim()).filter(Boolean);
  if (pieces.some((piece) => !/[.!?][”"']?$/u.test(piece) || /\b(?:Mr|Mrs|Dr|Prof|Sr|Jr|vs)\.$/iu.test(piece))) return null;
  return pieces.length;
}

export function subjectPresent({ topic = [], names = [] }, reply) {
  const contains = (value, folded) => {
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, folded ? 'iu' : 'u').test(reply);
  };
  if (!topic.length && !names.length) return null;
  return names.every((name) => contains(name, false)) && (!topic.length || topic.some((value) => contains(value, true)));
}

const set = (wire, field) => new Set(attrValues(wire, field));
const equal = (a, b) => a.size === b.size && [...a].every((v) => b.has(v));

function verifyTransitions(circuit, result, plan) {
  const problem = circuit.get(attrFirst(plan, 'problem'));
  const steps = attrValues(result, 'step');
  if (problem?.type !== 'state.problem' || !steps.length || steps.join() !== attrValues(plan, 'step').join()) return false;
  let state = set(problem, 'initial');
  for (const [index, id] of steps.entries()) {
    const step = circuit.get(id);
    const action = circuit.get(attrFirst(step, 'action'));
    if (step?.type !== 'plan.state_step' || action?.type !== 'state.action'
      || attrFirst(step, 'plan') !== plan.id || attrFirst(step, 'ordinal') !== String(index + 1)
      || attrFirst(step, 'previous') !== steps[index - 1] || !equal(state, set(step, 'before'))
      || !attrValues(action, 'requires').every((fact) => state.has(fact))) return false;
    for (const fact of attrValues(action, 'removes')) state.delete(fact);
    for (const fact of attrValues(action, 'adds')) state.add(fact);
    if (!equal(state, set(step, 'after'))) return false;
  }
  return attrValues(problem, 'target').every((fact) => state.has(fact)) && equal(state, set(result, 'final'));
}

export function outputEvidence(turn, compose) {
  const circuit = turn.circuit;
  const reply = circuit.byType('chat.reply')[0];
  const result = circuit.get(attrFirst(compose, 'group'));
  const plan = circuit.get(attrFirst(result, 'plan'));
  const actor = circuit.get(attrFirst(plan, 'binding'));
  const problem = circuit.get(attrFirst(plan, 'problem'));
  const bound = circuit.get(attrFirst(compose, 'bound'));
  const receipt = compose && circuit.get('receipt.' + compose.id);
  const verified = Boolean(reply && attrFirst(reply, 'source') === result?.id && attrValues(receipt, 'writes').includes(reply.id)
    && result?.type === 'tool.state_result' && attrFirst(result, 'status') === 'state_found'
    && plan?.type === 'plan.state_plan' && actor?.type === 'plan.actor_binding' && problem?.type === 'state.problem'
    && bound?.type === 'plan.output_bound' && attrFirst(bound, 'goal') === attrFirst(plan, 'goal')
    && attrFirst(actor, 'goal') === attrFirst(bound, 'goal') && attrFirst(result, 'binding') === actor.id
    && attrFirst(result, 'problem') === problem.id
    && attrValues(compose, 'part').join() === attrValues(result, 'step').join() && verifyTransitions(circuit, result, plan));
  if (!verified) return { verified: false, completeEvents: null, clauses: null };
  const fields = { actor: attrFirst(actor, 'actor'), role: attrFirst(actor, 'role'), entity: attrFirst(problem, 'entity') };
  const inputs = new Set(attrValues(compose, 'input'));
  const fragments = [...inputs].map((id) => circuit.get(id)).filter((wire) => wire?.type === 'cnl.fragment');
  const intro = circuit.get(attrFirst(compose, 'intro'));
  const patterns = [];
  const invalid = { verified: false, completeEvents: null, clauses: null };
  if (Boolean(intro) !== Boolean(fields.role)) return invalid;
  if (intro) {
    if (!inputs.has(intro.id) || attrFirst(compose, 'field.actor') !== fields.actor
      || attrFirst(compose, 'field.role') !== fields.role) return invalid;
    patterns.push(attrFirst(intro, 'pattern'));
  }
  const steps = attrValues(result, 'step');
  if (fragments.length !== steps.length) return invalid;
  for (const [index, id] of steps.entries()) {
    const step = circuit.get(id), action = circuit.get(attrFirst(step, 'action'));
    const matches = fragments.filter((wire) => attrFirst(wire, 'source') === id);
    if (matches.length !== 1) return invalid;
    const [fragment] = matches;
    const template = circuit.get(attrFirst(fragment, 'template'));
    if (attrFirst(fragment, 'group') !== result.id || attrFirst(fragment, 'position') !== String(index + 1)
      || attrFirst(fragment, 'field.actor') !== fields.actor || attrFirst(fragment, 'field.entity') !== fields.entity
      || template?.type !== 'cnl.fragment_template' || !inputs.has(template.id)
      || attrFirst(template, 'event') !== attrFirst(action, 'event')) return invalid;
    patterns.push(attrFirst(template, 'pattern'));
  }
  if (patterns.some((pattern) => typeof pattern !== 'string')) return invalid;
  const expected = patterns.flatMap((pattern) => clauseTexts(pattern.replace(/\{([a-z_]+)\}/gu, (_, key) => fields[key] ?? '\0')));
  const actual = clauseTexts(turn.reply);
  const policy = circuit.get(attrFirst(compose, 'policy'));
  const limit = Number(attrFirst(policy, 'max_clauses_per_sentence'));
  const impossible = policy?.type === 'cnl.sentence_policy' && inputs.has(policy.id)
    && Number.isSafeInteger(limit) && limit > 0 && expected.length > 0
    && (Number(attrFirst(bound, 'min')) > expected.length
      || Number(attrFirst(bound, 'max')) < Math.ceil(expected.length / limit));
  return { verified, completeEvents: expected.length > 0 && expected.length === actual.length
    && expected.every((clause, index) => clause === actual[index]), clauses: expected.length, impossible };
}

function clauseTexts(text) {
  return [...sentences.segment(text)].flatMap(({ segment }) => segment.split(';'))
    .map((clause) => normalization(clause).replace(/[.!?]$/u, '')).filter(Boolean);
}
