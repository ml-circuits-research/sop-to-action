// Rule selectors address the decoded fact fields, with virtual operators
// implemented by graph-rules.mjs. A dynamic field is resolved at execution.
const inputVirtual = /^(first|last|count|all|rest|next|fold|length)\./u;
const dynamicField = /^(?:(?:count|all)\.)?field\.var\./u;
const outputEncoding = /^(ref|refs|strings|atoms|string|words)\./u;

function factSlot(slot, reading) {
  if (reading) {
    if (slot === 'id' || dynamicField.test(slot)) return null;
    return slot.replace(inputVirtual, '');
  }
  return slot === 'as' || slot === 'at' ? null : slot.replace(outputEncoding, '');
}

/** Check parsed additive rules against the stage contract before loading a session. */
export function preflightGraphRules(rules, stage, { schemaValidator, world } = {}) {
  const writes = new Set([...stage.outputTypes, ...stage.internalTypes]);
  const observable = new Set([...stage.inputTypes, ...writes]);
  for (const rule of rules) {
    for (const position of ['when', 'unless', 'collect', 'emit', 'update']) {
      const reading = ['when', 'unless', 'collect'].includes(position);
      const admitted = reading ? observable : writes;
      for (const [index, { type, fields, project }] of (rule[position] ?? []).entries()) {
        const where = `${position}[${index + 1}]`;
        const fail = (location, contract) => {
          const source = world && !world.startsWith('overlay:') ? ` (world ${world})` : '';
          throw new Error(`Graph rule ${rule.id} in stage ${stage.name}, ${location}: ${contract}${source}`);
        };
        if (!admitted.has(type)) {
          fail(where, reading
            ? `unobservable type ${type} (expected a declared input, internal, or output type)`
            : `undeclared write type ${type} (expected a declared internal or output type)`);
        }
        if (!schemaValidator) continue;
        if (!schemaValidator.types.has(type)) fail(where, `type ${type} has no SOP schema`);
        if (project && !schemaValidator.declaresRefSlot(type, project)) {
          fail(`${where}.project`, `field ${project} must be a declared reference slot on ${type}`);
        }
        for (const { slot, operator } of fields) {
          if (reading && ['inside', 'range', 'less', 'starts_with', 'matches_slice', 'matches_slice_regex'].includes(operator) && /^(?:all|rest)\./u.test(slot)) {
            fail(`${where}.${slot}`, `${operator} requires a scalar field projection`);
          }
          const key = factSlot(slot, reading);
          if (key && !schemaValidator.permitsSlot(type, key)) {
            fail(`${where}.${slot}`, `field ${key} is absent from the closed schema for ${type}`);
          }
        }
        if (position === 'emit') {
          const supplied = new Set(fields.map(({ slot }) => factSlot(slot, false)));
          for (const key of schemaValidator.requiredSlots(type)) {
            if (!supplied.has(key)) fail(`${where}.${key}`, `required field ${key} is missing from emit for ${type}`);
          }
        }
      }
    }
  }
}
