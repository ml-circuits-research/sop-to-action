const formatMatch = (format, mode, unit) => {
  if (format === 'one-word') return mode === 'exact' && unit === 'word';
  if (format === 'one-sentence') return mode === 'exact' && unit === 'sentence';
  if (format === 'result-only') return mode === 'only' || (mode === 'exact' && unit === 'number');
  return false;
};

export function inspectObligation(row, circuit, { a, values, delivered, exactResult, chat, renderReceipt, bindsArithmeticAuthority }) {
  const [prompt] = row.turns;
  const resolve = (wire, key) => circuit.get(a(wire, key));
  const all = type => circuit.byType(type);
  const same = (first, second) => first.length === second.length && first.every((id, i) => id === second[i]);
  const lexical = id => {
    const span = circuit.get(id);
    const start = Number(a(span, 'start'));
    const end = Number(a(span, 'end'));
    const text = a(span, 'text');
    const turn = resolve(span, 'turn');
    return {
      id, text, start, end, owner: a(span, 'source'),
      literal: span?.type === 'turn.lexical_span' && a(turn, 'text') === prompt
        && Number.isSafeInteger(start) && end > start && prompt.slice(start, end) === text,
    };
  };
  const obligations = all('sem.answer_obligation').map(wire => {
    const kind = resolve(wire, 'kind');
    const mode = a(kind, 'mode');
    const unit = a(kind, 'unit') ?? null;
    const owner = resolve(wire, 'owner');
    const nominal = resolve(wire, 'nominal');
    const boundary = lexical(a(wire, 'boundary'));
    const spans = values(wire, 'span').map(lexical);
    const split = Number(a(wire, 'split'));
    const token = a(wire, 'token');
    const boundaryWire = circuit.get(boundary.id);
    const boundaryOwned = boundary.owner === owner?.id
      || (owner?.type === 'syntax.clause' && a(owner, 'form') === 'fragment'
        && boundary.owner === nominal?.id && values(owner, 'complement').includes(nominal.id)
        && a(boundaryWire, 'field') === 'dependent' && a(boundaryWire, 'occurrence') === '1');
    const literalSplit = Number.isSafeInteger(split) && split > 0 && split >= boundary.start
      && Number(a(boundaryWire, 'last_start')) === split && prompt.slice(split, boundary.end) === token;
    return {
      id: wire.id, kind: kind?.id, mode, unit, owner: owner?.id, boundary, spans, split, token,
      exact: formatMatch(row.format, mode, unit) && a(resolve(wire, 'turn'), 'text') === prompt
        && spans.length > 0 && spans.every(span => span.literal && (span.id === boundary.id || span.start >= split))
        && boundary.literal && boundaryOwned && literalSplit,
    };
  });
  const scopes = all('ground.answer_scope').map(wire => {
    const obligation = obligations.find(item => item.id === a(wire, 'obligation'));
    const region = resolve(wire, 'region');
    const start = Number(a(region, 'start'));
    const end = Number(a(region, 'end'));
    const clause = resolve(wire, 'clause');
    const text = a(region, 'text');
    const query = resolve(region, 'query');
    const receipt = all('exec.receipt').find(receipt => a(receipt, 'activation') === query?.id
      && a(receipt, 'scope') === 'syntax_to_semantics' && a(receipt, 'operation') === 'tool.request_region'
      && values(receipt, 'writes').includes(region?.id));
    const anchor = resolve(wire, 'content_span');
    const aligned = lexical(anchor?.id);
    const inRegion = aligned.literal && aligned.start >= start && aligned.end < end
      && ((aligned.owner === clause?.id && a(anchor, 'field') === 'verb')
        || (a(clause, 'form') === 'fragment' && values(clause, 'complement').includes(aligned.owner)
          && circuit.get(aligned.owner)?.type === 'syntax.nominal' && a(anchor, 'field') === 'head'));
    const exact = obligation?.exact && a(wire, 'kind') === obligation.kind && a(resolve(wire, 'turn'), 'text') === prompt
      && clause?.type === 'syntax.clause' && a(region, 'status') === 'verified'
      && a(region, 'turn') === a(wire, 'turn') && start === 0 && end === obligation.split
      && prompt.slice(0, obligation.split) === text && inRegion
      && a(region, 'boundary') === obligation.boundary.id && a(query, 'boundary') === obligation.boundary.id
      && a(query, 'owner') === obligation.boundary.owner && a(region, 'owner') === a(query, 'owner')
      && Number(a(query, 'split')) === obligation.split && a(query, 'boundary_token') === obligation.token
      && receipt;
    return { id: wire.id, obligation: obligation?.id, kind: a(wire, 'kind'), turn: a(wire, 'turn'), region: region?.id, clause: clause?.id, text, receipt: receipt?.id, exact: Boolean(exact) };
  });
  function bindsOriginalResult(source, step, scope) {
    const goal = resolve(step, 'goal');
    if (source?.type === 'tool.result') {
      return step?.type === 'plan.step' && a(source, 'step') === step.id
        && goal?.type === 'plan.goal' && a(goal, 'source') === scope.clause;
    }
    if (source?.type === 'tool.text_result') {
      return step?.type === 'plan.text_step' && a(source, 'step') === step.id
        && goal?.type === 'plan.text_goal' && a(goal, 'syntax') === scope.clause && a(goal, 'source') === scope.turn;
    }
    if (source?.type === 'tool.arithmetic_value') {
      const root = a(step, 'root');
      const expression = resolve(goal, 'source');
      const activation = resolve(source, 'source');
      const mappings = all('plan.arithmetic_mapping').filter(wire => a(wire, 'node') === root || a(wire, 'value') === source.id);
      return step?.type === 'plan.arithmetic_step' && goal?.type === 'plan.arithmetic_goal'
        && root && root === a(goal, 'root')
        && ((expression?.type === 'ground.expression' && a(expression, 'source') === scope.clause)
          || bindsArithmeticAuthority?.(expression, scope))
        && a(source, 'root') === 'true'
        && activation?.type === 'tool.arithmetic' && a(activation, 'root') === 'true'
        && a(activation, 'output') === source.id
        && mappings.length === 1 && a(mappings[0], 'node') === root && a(mappings[0], 'value') === source.id;
    }
    return false;
  }
  const plans = all('plan.answer_projection').map(wire => {
    const scope = scopes.find(item => item.id === a(wire, 'scope'));
    const source = resolve(wire, 'source');
    const step = resolve(wire, 'step');
    const profile = resolve(wire, 'profile');
    const obligation = circuit.get(a(wire, 'obligation'));
    const capability = all('plan.answer_capability').find(declaration =>
      a(declaration, 'profile') === profile?.id && values(declaration, 'kind').includes(a(obligation, 'kind')));
    return {
      id: wire.id, scope: scope?.id, obligation: obligation?.id, source: source?.id, step: step?.id, profile: profile?.id, capability: capability?.id,
      exact: Boolean(scope?.exact && scope.obligation === a(wire, 'obligation') && exactResult?.id === source?.id
        && source && a(wire, 'value') === a(source, 'value') && a(profile, 'source_type') === source.type
        && bindsOriginalResult(source, step, scope) && capability),
    };
  });
  const projections = all('tool.answer_projection_result').map(wire => {
    const invocation = resolve(wire, 'invocation');
    const source = resolve(wire, 'source');
    const profile = resolve(invocation, 'profile');
    const owner = plans.find(plan => plan.source === source?.id && plan.profile === profile?.id && plan.exact);
    const receipt = all('exec.receipt').find(receipt => a(receipt, 'activation') === invocation?.id
      && a(receipt, 'operation') === 'tool.verify_answer_projection' && a(receipt, 'scope') === 'effect_verification'
      && values(receipt, 'writes').includes(wire.id));
    const sameInputs = source && profile && same([...values(invocation, 'input')].sort(), [source.id, profile.id].sort());
    const render = resolve(renderReceipt, 'activation');
    const renderProof = render?.type === 'cnl.render' && [wire.id, source?.id].every(id => values(render, 'input').includes(id))
      && all('exec.receipt').some(proof => a(proof, 'scope') === 'result_to_reply' && values(proof, 'writes').includes(render.id));
    const obligation = obligations.find(item => item.id === owner?.obligation);
    const units = values(invocation, 'unit');
    const counts = values(invocation, 'count');
    const exactKind = obligation && a(invocation, 'mode') === obligation.mode
      && (obligation.mode === 'exact' ? same(units, [obligation.unit]) && same(counts, ['1'])
        : obligation.mode === 'only' && !units.length && !counts.length);
    const exact = owner && exactKind && sameInputs && invocation?.type === 'tool.verify_answer_projection'
      && source?.id === a(invocation, 'source') && a(wire, 'status') === 'verified'
      && a(wire, 'value') === a(source, 'value') && receipt && delivered.has(source.id)
      && renderProof && a(chat, 'text') === a(wire, 'value');
    return { id: wire.id, source: source?.id, status: a(wire, 'status'), value: a(wire, 'value'),
      invocation: invocation?.id, profile: profile?.id, receipt: receipt?.id, render: render?.id, exact: Boolean(exact) };
  });
  return { obligations, scopes, plans, projections, verifiedDelivery: projections.length === 1 && projections[0].exact };
}
