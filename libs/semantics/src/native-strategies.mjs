import { readFileSync } from 'node:fs';
import { attrFirst, parseSop } from '../../kernel/src/sop.mjs';
import { SchemaValidator } from '../../kernel/src/schema-validator.mjs';

const file = name => new URL('../../../knowledge/' + name + '.sop', import.meta.url);
const schema = new SchemaValidator([file('schema/semantic/native-strategy')]);
const policies = parseSop(readFileSync(file('preferences/defaults/native-semantic-strategies'), 'utf8'));
const byName = new Map(policies.map(wire => [attrFirst(wire, 'name'), wire]));
const defaults = policies.filter(wire => attrFirst(wire, 'default') === 'true');
if (!schema.validate(policies, { strictUnknownTypes: true }).ok || byName.size !== policies.length || defaults.length !== 1) {
  throw new Error('Invalid native semantic strategy catalog');
}
const defaultName = attrFirst(defaults[0], 'name');

export function nativeSemanticStrategy(name = defaultName) {
  const policy = byName.get(name);
  if (!policy) throw new TypeError('Unknown native semantic strategy');
  return { name, policy: policy.id, linkedLocalContexts: attrFirst(policy, 'clause_links') === 'include' };
}
