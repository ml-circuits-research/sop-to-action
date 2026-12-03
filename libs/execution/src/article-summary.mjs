import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';
import { selectSourceSentences } from './source-excerpt.mjs';

function selectArticle(store, label, profiles) {
  for (const profile of profiles) {
    const relation = attrFirst(profile, 'relation');
    const source = attrFirst(profile, 'source');
    const records = store.lookup(label, { relation, source, limit: 2 });
    if (!records.length) continue;
    if (records.length > 1) return { status: 'ambiguous' };
    const [record] = records;
    const url = attrFirst(record, 'source_id');
    const prefix = attrFirst(profile, 'url_prefix');
    if (record.type !== 'kb.record' || attrFirst(record, 'source') !== source
        || attrFirst(record, 'relation') !== relation || !url?.startsWith(prefix)
        || !url.slice(prefix.length) || /[\s\u0000-\u001F]/u.test(url)) return { status: 'invalid' };
    return { record, profile, url };
  }
  return { status: 'missing' };
}

export function summarizeNamedArticle(store, inputs, node) {
  const byId = new Map(inputs.map((wire) => [wire.id, wire]));
  const goal = byId.get(attrFirst(node, 'goal'));
  const edition = byId.get(attrFirst(node, 'edition'));
  const policy = byId.get(attrFirst(node, 'policy'));
  const preferred = byId.get(attrFirst(edition, 'preferred'));
  const alternative = byId.get(attrFirst(edition, 'alternative'));
  const label = attrFirst(goal, 'label');
  const requested = attrFirst(edition, 'name');
  let status = 'unavailable';
  let selected = {};
  let chosen = [];
  if (store) {
    selected = selectArticle(store, label, alternative ? [preferred, alternative] : [preferred]);
    status = selected.status;
    if (selected.record) {
      const text = attrFirst(selected.record, attrFirst(policy, 'field'));
      const limit = Number(attrFirst(node, 'limit'));
      const excerpt = selectSourceSentences(text, 1, limit, policy);
      if (excerpt.status === 'excerpt_found') {
        chosen = excerpt.chosen;
        status = selected.profile === alternative ? 'alternative'
          : attrFirst(selected.profile, 'coverage') === 'article' ? 'lead' : 'opening';
      } else status = 'invalid';
    }
  }

  const circuit = new Circuit();
  const evidence = selected.record?.id;
  const spans = chosen.map((span, index) => circuit.makeWire(node.id + '.span.' + (index + 1), 'cnl.source_span',
    { source: evidence, ...span }, { source: 'ref', text: 'string' }));
  const result = circuit.makeWire(node.id + '.result', 'tool.article_summary_result', {
    invocation: node.id, status: 'article_summary_' + status, label, requested,
    edition: selected.profile && attrFirst(selected.profile, 'name'), evidence, url: selected.url,
    text: chosen.length ? chosen.map((span) => span.text).join(' ') : undefined,
    span: spans.map(({ id }) => id),
  }, { invocation: 'ref', label: 'string', requested: 'string', edition: 'string',
    evidence: 'ref', url: 'string', text: 'string', span: 'ref' });
  return { publish: selected.record ? [selected.record] : [], add: [...spans, result] };
}
