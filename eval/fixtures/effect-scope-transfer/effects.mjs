const quality = 'exact_ordered_payload';

export function inspectEffects(wires, { attrFirst, attrValues }) {
  const lookup = new Map(wires.map(wire => [wire.id, wire]));
  const all = type => wires.filter(wire => wire.type === type);
  const goals = all('plan.reshape_goal');
  const same = (left, right) => left.length === right.length && left.every((item, index) => item === right[index]);
  const wrote = (scope, id) => all('exec.receipt').some(receipt =>
    attrFirst(receipt, 'scope') === scope && attrValues(receipt, 'writes').includes(id));
  const steps = all('plan.reshape_step');
  const requirements = all('sem.required_effect').map(wire => {
    const source = attrFirst(wire, 'source');
    const frame = lookup.get(attrFirst(wire, 'frame'));
    const directive = lookup.get(attrFirst(wire, 'directive'));
    const origin = lookup.get(attrFirst(wire, 'origin'));
    const content = lookup.get(attrFirst(wire, 'content'));
    const turn = attrFirst(wire, 'turn');
    const passage = lookup.get(source);
    const polaritySource = lookup.get(attrFirst(wire, 'polarity_source'));
    const proof = lookup.get(attrFirst(wire, 'proof'));
    const policy = lookup.get(attrFirst(wire, 'policy'));
    const actionSpan = lookup.get(attrFirst(wire, 'action_span'));
    const polaritySpan = lookup.get(attrFirst(wire, 'polarity_span'));
    const text = attrFirst(lookup.get(turn), 'text');
    const aligned = span => !span || (attrFirst(span, 'turn') === turn && text?.slice(
      Number(attrFirst(span, 'start')), Number(attrFirst(span, 'end'))) === attrFirst(span, 'text'));
    const polarity = attrFirst(wire, 'polarity');
    const property = attrFirst(wire, 'property');
    const equivalence = attrFirst(wire, 'equivalence');
    return {
      id: wire.id, source, frame: frame?.id, directive: directive?.id,
      origin: origin?.id, action: attrFirst(origin, 'verb'), content: content?.id, contentHead: attrFirst(content, 'head'),
      polarity, polaritySource: polaritySource?.id, property, equivalence, policy: policy?.id, proof: proof?.id,
      actionSpan: actionSpan && { text: attrFirst(actionSpan, 'text'), origin: attrFirst(actionSpan, 'source') },
      polaritySpan: polaritySpan && { text: attrFirst(polaritySpan, 'text'), origin: attrFirst(polaritySpan, 'source') },
      exactBinding: Boolean(frame && directive && origin && content && passage?.type === 'turn.passage'
        && attrFirst(frame, 'source') === source && attrFirst(directive, 'passage') === source
        && attrFirst(directive, 'turn') === turn && attrFirst(passage, 'turn') === turn
        && ['syntax.clause', 'syntax.nominal'].includes(origin.type) && content.type === 'syntax.nominal'
        && polaritySource && proof?.type === 'ground.reshape_preservation' && attrFirst(proof, 'frame') === frame.id
        && attrFirst(policy, 'property') === property && attrFirst(policy, 'equivalence') === equivalence
        && aligned(actionSpan) && aligned(polaritySpan)
        && property === 'wording' && equivalence === quality && ['retain', 'prevent_change'].includes(polarity)),
    };
  });
  const selections = steps.map(step => {
    const goal = lookup.get(attrFirst(step, 'goal'));
    const method = lookup.get(attrFirst(step, 'method'));
    const required = attrValues(step, 'required_effect');
    const proofs = attrValues(step, 'effect_proof');
    const goalRequired = attrValues(goal, 'required_effect');
    const source = attrFirst(step, 'source');
    const supported = attrValues(method, 'effect_property').includes('wording')
      && attrValues(method, 'effect_equivalence').includes(quality);
    const exactProof = supported && required.length > 0 && same(required, goalRequired)
      && attrFirst(goal, 'source') === source && proofs.length === required.length && required.every(requirement =>
        proofs.filter(id => {
          const proof = lookup.get(id);
          return proof?.type === 'plan.reshape_effect_proof' && attrFirst(proof, 'goal') === goal.id
            && attrFirst(proof, 'method') === method.id && attrFirst(proof, 'source') === source
            && attrFirst(proof, 'requirement') === requirement && wrote('plan_refinement', id);
        }).length === 1);
    return {
      id: step.id, goal: goal?.id, method: method?.id, source: attrFirst(step, 'source'),
      required, proofs, goalRequired, supported, exactProof,
    };
  });
  return {
    requirements,
    goals: goals.map(goal => ({ id: goal.id, source: attrFirst(goal, 'source'), required: attrValues(goal, 'required_effect') })),
    selections,
    realized: all('sem.realized_effect').map(wire => {
      const result = lookup.get(attrFirst(wire, 'result'));
      const invocation = lookup.get(attrFirst(wire, 'invocation'));
      const selection = selections.find(item => item.id === attrFirst(result, 'step'));
      const proofId = attrFirst(wire, 'proof');
      const requirement = attrFirst(wire, 'requirement');
      const unit = attrValues(wire, 'unit');
      const source = attrFirst(wire, 'source');
      const map = lookup.get(attrFirst(wire, 'verification'));
      const check = lookup.get(attrFirst(map, 'invocation'));
      const verifiedMap = attrFirst(map, 'status') === 'verified' && attrFirst(map, 'source') === source
        && attrFirst(map, 'result') === result?.id && same(unit, attrValues(map, 'unit'))
        && check?.type === 'tool.verify_span_map' && attrFirst(check, 'result') === result?.id
        && attrFirst(check, 'invocation') === invocation?.id && wrote('effect_verification', map.id);
      const exactProof = invocation?.type === 'tool.reshape' && attrFirst(result, 'status') === 'reshape_found'
        && attrFirst(result, 'invocation') === invocation.id && attrFirst(result, 'source') === source
        && selection?.source === source && selection.exactProof && selection.proofs.includes(proofId)
        && attrFirst(lookup.get(proofId), 'requirement') === requirement && same(unit, attrValues(result, 'unit'))
        && wrote('tool_execution', result.id) && verifiedMap && wrote('result_to_reply', wire.id);
      return { id: wire.id, attrs: wire.attrs, exactProof: Boolean(exactProof) };
    }),
    proofs: wires.filter(wire => wire.type.endsWith('effect_proof')).map(wire => ({ id: wire.id, type: wire.type, attrs: wire.attrs })),
  };
}
