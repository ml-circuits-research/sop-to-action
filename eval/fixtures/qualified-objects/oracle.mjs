import { attrFirst as first, attrValues as values, parseSop } from '../../../src/core/sop.mjs';

const lexemes = text => [...String(text ?? '').matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)];
const normalize = text => lexemes(text).map(word => word[0].toLowerCase()).join(' ');
const contains = (text, phrase) => (' ' + normalize(text) + ' ').includes(' ' + normalize(phrase) + ' ');
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const docKinds = new Set(['email', 'letter', 'note', 'message']);

export function inspect(row, observed) {
  const { wires = [], stages = [], reply, status, nluStatus, error } = observed;
  const type = kind => wires.filter(wire => wire.type === kind);
  const emitted = (stage, kind) => parseSop(stages.find(item => item.name === stage)?.output ?? '')
    .filter(wire => wire.type === kind);
  const lookup = new Map(wires.map(wire => [wire.id, wire]));
  const get = (wire, field, kind) => {
    const target = lookup.get(first(wire, field));
    return target?.type === kind ? target : undefined;
  };
  const [turn] = type('turn.input');
  const spans = type('turn.lexical_span').filter(span => {
    const start = Number(first(span, 'start'));
    const end = Number(first(span, 'end'));
    return first(turn, 'text') === row.text && first(span, 'turn') === turn.id
      && Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start
      && end <= row.text.length && row.text.slice(start, end) === first(span, 'text');
  });
  const [resultWire] = type('chat.reply');
  const result = get(resultWire, 'source', 'tool.template_result');
  const invocation = get(result, 'invocation', 'tool.template_render');
  const docArtifacts = type('session.artifact').filter(wire => docKinds.has(first(wire, 'kind')));
  const plans = [...type('plan.document_step'), ...type('plan.document_act_step')];
  const renderers = type('tool.template_render').filter(wire => plans.some(plan => first(wire, 'source') === plan.id));
  const effects = wires.some(wire => /^(?:tool|action)\.(?:send|cancel|delete|publish|post|dispatch)(?:_|$)/u.test(wire.type));
  const delivery = Boolean(result && invocation && first(result, 'value') === reply && first(resultWire, 'text') === reply
    && docArtifacts.length === 1 && first(docArtifacts[0], 'text') === reply
    && first(docArtifacts[0], 'reply_id') === resultWire.id && first(docArtifacts[0], 'evidence_id') === result.id
    && !effects);
  const healthy = !error && !['error', 'unavailable'].includes(nluStatus);
  if (row.unsupported) {
    return { status, nluStatus, error, controlBlocked: healthy && plans.length === 0 && renderers.length === 0
      && docArtifacts.length === 0 && !effects
      && (row.unsupported !== 'no-directive' || type('plan.document_goal').length === 0) };
  }
  if (row.supplied) {
    const [passage, extraPassage] = type('turn.passage');
    const bodyStart = row.text.indexOf(row.supplied);
    const step = get(invocation, 'source', 'plan.document_step');
    return { status, nluStatus, error, suppliedIsolated: delivery && status === 'document_literal'
      && reply.split(/\r?\n/u).includes(row.supplied) && !extraPassage && first(passage, 'text') === row.supplied
      && first(passage, 'turn') === turn?.id
      && Number(first(passage, 'start')) === bodyStart && Number(first(passage, 'end')) === bodyStart + row.supplied.length
      && first(step, 'passage') === passage?.id && first(step, 'content') === row.supplied
      && spans.length > 0 && spans.every(span => Number(first(span, 'end')) <= bodyStart)
      && type('plan.document_act').length === 0 };
  }

  const start = row.text.indexOf(row.object);
  const end = start + row.object.length;
  if (start < 0 || row.text.lastIndexOf(row.object) !== start) throw new Error('Nonunique gold span: ' + row.id);
  const inSpan = spans.filter(span => Number(first(span, 'start')) >= start && Number(first(span, 'end')) <= end);
  const head = wire => normalize(first(wire, 'head')).split(' ').at(-1);
  const rootHead = row.chain[0]?.[0] ?? normalize(row.object).split(' ').at(-1);
  const nominals = type('syntax.nominal');
  const relations = type('syntax.relation');
  const pending = nominals.filter(wire => head(wire) === rootHead
    && inSpan.some(span => first(span, 'source') === wire.id && first(span, 'field') === 'head'));
  const objectLinks = type('syntax.clause').filter(wire => first(wire, 'form') === 'nonfinite'
    && /^(?:ask|request)(?:ing)?$/iu.test(first(wire, 'verb', ''))).flatMap(predicate =>
    pending.flatMap(root => {
      const links = relations.filter(relation => first(relation, 'from') === predicate.id && first(relation, 'to') === root.id
        && normalize(first(relation, 'marker')) === 'for');
      if (values(predicate, 'complement').includes(root.id)) return [{ predicate, root }];
      return links.map(link => ({ predicate, root, link }));
    }));
  const [binding] = objectLinks.length === 1 ? objectLinks : [];
  const [root] = pending.length === 1 ? pending : [];
  const syntaxNodes = root ? [root] : [];
  const edges = [];
  let ambiguous = false;
  for (const [from, marker, target] of row.chain) {
    const owner = syntaxNodes.at(-1);
    if (!owner || head(owner) !== from) break;
    const matches = relations.filter(relation => first(relation, 'from') === owner.id
      && normalize(first(relation, 'marker')) === marker && values(relation, 'marker').length === 1
      && head(get(relation, 'to', 'syntax.nominal')) === target
      && inSpan.some(span => first(span, 'source') === relation.id && first(span, 'field') === 'marker'));
    if (matches.length !== 1) {
      ambiguous = matches.length > 1;
      break;
    }
    edges.push(matches[0]);
    syntaxNodes.push(get(matches[0], 'to', 'syntax.nominal'));
  }
  const parserAttachment = Boolean(root && !ambiguous && edges.length === row.chain.length);
  const anchorIds = [...syntaxNodes, ...edges].map(wire => wire.id);
  const coversObject = alignedSpans => lexemes(row.object).every(word => alignedSpans.some(span =>
    anchorIds.includes(first(span, 'source')) && Number(first(span, 'start')) <= start + word.index
    && Number(first(span, 'end')) >= start + word.index + word[0].length));
  const exactSpan = parserAttachment && coversObject(inSpan);
  const orderedSpans = inSpan.filter(span => anchorIds.includes(first(span, 'source')))
    .sort((left, right) => Number(first(left, 'start')) - Number(first(right, 'start')))
    .map(span => span.id);
  const semanticWires = emitted('syntax_to_semantics', 'sem.nominal_phrase');
  const phrases = semanticWires.filter(wire => exactSpan && first(wire, 'root') === root.id
    && first(wire, 'turn') === turn.id && first(wire, 'text') === row.object
    && Number(first(wire, 'start')) === start && Number(first(wire, 'end')) === end
    && same(values(wire, 'nominal'), syntaxNodes.map(wire => wire.id))
    && same(values(wire, 'relation'), edges.map(wire => wire.id))
    && same(values(wire, 'span'), orderedSpans));
  const semanticChain = phrases.length === 1;
  const [phrase] = phrases;
  const owners = root ? [
    ...type('syntax.clause').flatMap(clause => ['subject', 'complement'].flatMap(role =>
      values(clause, role).filter(id => id === root.id).map(() => ({ governor: clause.id, role })))),
    ...relations.filter(edge => first(edge, 'to') === root.id).map(edge => ({ governor: edge.id, role: 'relation_target' })),
  ] : [];
  const policy = get(phrase, 'policy', 'sem.nominal_phrase_policy');
  const contextProof = Boolean(semanticChain && owners.length === 1 && policy
    && owners[0].governor === first(phrase, 'governor') && owners[0].role === first(phrase, 'role')
    && row.chain.every(([, marker]) => values(policy, 'marker').includes(marker)));
  const acts = emitted('syntax_to_plan', 'plan.document_act');
  const actsWithProof = acts.filter(wire => {
    const goal = get(wire, 'goal', 'plan.document_goal');
    const evidence = get(wire, 'evidence', 'syntax.relation');
    return exactSpan && binding && goal && evidence && first(goal, 'request') === turn.id
      && first(wire, 'act') === 'request' && first(wire, 'object') === row.object
      && first(wire, 'object_source') === binding.root.id && first(wire, 'predicate') === binding.predicate.id
      && first(wire, 'object_relation') === binding.link?.id && first(evidence, 'to') === binding.predicate.id
      && [first(goal, 'clause'), first(goal, 'artifact')].includes(first(evidence, 'from'));
  });
  const [act] = actsWithProof.length === 1 ? actsWithProof : [];
  const actChain = Boolean(act && (!row.chain.length
    ? values(act, 'object_qualifier').length === 0
    : semanticChain && first(act, 'object_phrase') === phrases[0].id
      && same(values(act, 'object_qualifier'), edges.map(wire => wire.id))
      && same(values(act, 'object_qualifier_nominal'), syntaxNodes.slice(1).map(wire => wire.id))));
  const step = get(invocation, 'source', 'plan.document_act_step');
  const ready = get(step, 'ready', 'plan.document_act_ready');
  const execution = delivery && status === 'document_composed' && actChain && first(ready, 'action') === act.id
    && first(ready, 'goal') === first(act, 'goal') && first(step, 'object') === row.object
    && reply.split(/\r?\n/u).some(line => /\b(?:request|please|could|would)\b/iu.test(line)
      && line.includes(row.object) && !contains(line, row.text));
  const holes = type('plan.document_hole').map(wire => first(wire, 'reason'));
  return { status, nluStatus, error, parserAttachment, exactSpan, requestPort: Boolean(binding),
    ...(row.chain.length && { semanticChain, contextProof }), actChain, execution, holes };
}
