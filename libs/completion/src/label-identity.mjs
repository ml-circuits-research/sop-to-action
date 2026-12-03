import { Circuit } from '../../kernel/src/circuit.mjs';
import { attrFirst } from '../../kernel/src/sop.mjs';
import { normalizeLabel } from '../../knowledge/src/label.mjs';

export function checkLabelIdentity(store, inputs, query) {
  const [policy] = inputs;
  const namespace = attrFirst(policy, 'namespace');
  const limit = Number(attrFirst(policy, 'max_chars'));
  const literal = normalizeLabel(attrFirst(query, 'literal', ''));
  const alternate = normalizeLabel(attrFirst(query, 'alternate', ''));
  let status = 'invalid';
  let literalCount;
  let alternateCount;
  let literalTerm;
  let alternateTerm;
  if (inputs.length === 1 && policy?.type === 'graph.label_identity_policy' && policy.id === attrFirst(query, 'input')
      && namespace && Number.isSafeInteger(limit) && limit >= 1 && limit <= 1024
      && literal && alternate && literal !== alternate) {
    if (literal.length > limit || alternate.length > limit) status = 'limited';
    else if (!store?.graphAvailable) status = 'unavailable';
    else {
      // Two distinct results are enough to reject an ambiguous exact label.
      const exact = store.resolve(literal, 2, namespace);
      const fallback = store.resolve(alternate, 2, namespace);
      literalCount = exact.length;
      alternateCount = fallback.length;
      if (literalCount === 1) [literalTerm] = exact;
      if (alternateCount === 1) [alternateTerm] = fallback;
      status = literalCount > 1 || alternateCount > 1 ? 'ambiguous'
        : !literalTerm || !alternateTerm ? 'unobserved'
          : literalTerm === alternateTerm ? 'same' : 'different';
    }
  }
  return { add: [new Circuit().makeWire(query.id + '.result', 'graph.label_identity_result', {
    query: query.id, status, literal_count: literalCount, alternate_count: alternateCount, literal_term: literalTerm, alternate_term: alternateTerm,
  }, { query: 'ref', literal_term: 'string', alternate_term: 'string' })] };
}
