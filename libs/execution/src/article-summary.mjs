import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst, attrValues } from '../../kernel/src/sop.mjs';
import { selectSourceSentences } from './source-excerpt.mjs';

function selectArticle(store, label, routes, byId, policy) {
  const limit = Number(attrFirst(policy, 'lookup_limit'));
  const suffixPolicy = new RegExp(attrFirst(policy, 'url_suffix_pattern'), 'u');
  for (const route of routes) {
    const profile = byId.get(attrFirst(route, 'source'));
    const relation = attrFirst(profile, 'relation');
    const source = attrFirst(profile, 'source');
    const records = store.lookup(label, { relation, source, limit });
    if (!records.length) continue;
    if (records.length > 1) return { status: attrFirst(policy, 'ambiguous') };
    const [record] = records;
    const url = attrFirst(record, 'source_id');
    const prefix = attrFirst(profile, 'url_prefix');
    const suffix = typeof url === 'string' && url.startsWith(prefix) ? url.slice(prefix.length) : undefined;
    if (record.type !== 'kb.record' || attrFirst(record, 'source') !== source
        || attrFirst(record, 'relation') !== relation || !suffix
        || suffixPolicy.exec(suffix)?.[0] !== suffix) return { status: attrFirst(policy, 'invalid') };
    return { record, profile, url, status: attrFirst(route, 'result_status') };
  }
  return { status: attrFirst(policy, 'missing') };
}

export function summarizeNamedArticle(store, inputs, node) {
  const byId = new Map(inputs.map((wire) => [wire.id, wire]));
  const goal = byId.get(attrFirst(node, 'goal'));
  const edition = byId.get(attrFirst(node, 'edition'));
  const policy = byId.get(attrFirst(node, 'policy'));
  const lookup = byId.get(attrFirst(edition, 'lookup_policy'));
  const routes = attrValues(edition, 'route').map(id => byId.get(id));
  const label = attrFirst(goal, 'label');
  const requested = attrFirst(edition, 'name');
  const selected = store ? selectArticle(store, label, routes, byId, lookup)
    : { status: attrFirst(lookup, 'unavailable') };
  let status = selected.status;
  let chosen = [];
  if (selected.record) {
    const text = attrFirst(selected.record, attrFirst(policy, 'field'));
    const minimum = Number(attrFirst(lookup, 'min_sentences'));
    const limit = Number(attrFirst(node, 'limit'));
    const excerpt = selectSourceSentences(text, minimum, limit, policy);
    chosen = excerpt.chosen ?? [];
    if (!chosen.length) status = attrFirst(lookup, 'invalid');
  }

  const circuit = new Circuit();
  const evidence = selected.record?.id;
  const spans = chosen.map((span, index) => circuit.makeWire(node.id + '.span.' + (index + 1), 'cnl.source_span',
    { source: evidence, ...span }, { source: 'ref', text: 'string' }));
  const result = circuit.makeWire(node.id + '.result', 'tool.article_summary_result', {
    invocation: node.id, status, label, requested,
    edition: selected.profile && attrFirst(selected.profile, 'name'), evidence, url: selected.url,
    text: chosen.length ? chosen.map((span) => span.text).join(' ') : undefined,
    span: spans.map(({ id }) => id),
  }, { invocation: 'ref', label: 'string', requested: 'string', edition: 'string',
    evidence: 'ref', url: 'string', text: 'string', span: 'ref' });
  return { publish: selected.record ? [selected.record] : [], add: [...spans, result] };
}
