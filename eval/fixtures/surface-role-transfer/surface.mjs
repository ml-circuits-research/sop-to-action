export function inspectSurface(row, circuit, { a, values, originalSyntax }) {
  const [text] = row.turns;
  const all = type => circuit.byType(type);
  const ref = (wire, slot) => circuit.get(a(wire, slot));
  const signature = wire => JSON.stringify(Object.entries(wire.attrs).sort());
  const originalPreserved = originalSyntax.length === circuit.wires.filter(wire => wire.type.startsWith('syntax.')).length
    && originalSyntax.every(original => {
      const retained = circuit.get(original.id);
      return retained?.type === original.type && signature(retained) === signature(original);
    });
  const occurrences = all('tool.surface_occurrence_result').map(result => {
    const query = ref(result, 'query');
    const span = ref(result, 'span');
    const turn = ref(result, 'turn');
    const owner = ref(result, 'owner');
    const regionQuery = ref(result, 'region_query');
    const region = ref(result, 'region') ?? all('tool.request_region_result').find(wire => a(wire, 'query') === regionQuery?.id);
    const receipt = all('exec.receipt').find(receipt =>
      a(receipt, 'scope') === 'syntax_to_semantics' && a(receipt, 'operation') === 'tool.project_surface_occurrence'
      && a(receipt, 'activation') === query?.id
      && values(receipt, 'writes').includes(result.id));
    const regionReceipt = all('exec.receipt').find(receipt =>
      a(receipt, 'scope') === 'syntax_to_semantics' && a(receipt, 'operation') === 'tool.request_region'
      && a(receipt, 'activation') === regionQuery?.id
      && values(receipt, 'writes').includes(region?.id));
    const start = Number(a(result, 'start'));
    const end = Number(a(result, 'end'));
    const sourceStart = Number(a(span, 'start'));
    const sourceEnd = Number(a(span, 'end'));
    const field = a(span, 'field');
    const ordinal = Number(a(span, 'occurrence'));
    const clipped = start > sourceStart || end < sourceEnd;
    const gap = a(result, 'gap');
    const policy = ref(regionQuery, 'policy');
    const regionStart = Number(a(region, 'start'));
    const regionEnd = Number(a(region, 'end'));
    const exact = originalPreserved && a(result, 'status') === 'verified' && query?.type === 'tool.project_surface_occurrence'
      && ['turn', 'owner', 'span', 'region_query', 'region'].every(slot => a(query, slot) === a(result, slot))
      && a(turn, 'text') === text && span?.type === 'turn.lexical_span' && a(span, 'source') === owner?.id
      && a(span, 'turn') === turn.id && text.slice(sourceStart, sourceEnd) === a(span, 'text')
      && values(owner, field)[ordinal - 1] === a(span, 'text')
      && Number.isSafeInteger(start) && Number.isSafeInteger(end) && end > start
      && start >= sourceStart && end <= sourceEnd && text.slice(start, end) === a(result, 'text')
      && a(region, 'status') === 'verified' && a(region, 'query') === regionQuery?.id
      && a(region, 'turn') === turn.id && text.slice(regionStart, regionEnd) === a(region, 'text')
      && start >= regionStart && end <= regionEnd
      && (clipped ? a(regionQuery, 'side') === 'before' && a(regionQuery, 'boundary') === span.id
        && start === sourceStart && end === Number(a(span, 'penultimate_end'))
        && gap === text.slice(end, regionEnd) && values(policy, 'separator').includes(gap?.trim())
        && values(policy, 'terminal').includes(gap?.trim()) : gap === undefined)
      && receipt && regionReceipt;
    return {
      id: result.id, query: query?.id, status: a(result, 'status'), owner: owner?.id, span: span?.id, field,
      sourceStart, sourceEnd, start, end, text: a(result, 'text'), region: region?.id, gap, clipped,
      receipt: receipt?.id, regionReceipt: regionReceipt?.id, exact: Boolean(exact),
    };
  });
  const labels = all('ground.nominal_label').map(wire => {
    const proof = occurrences.find(item => item.id === a(wire, 'projection'));
    const nominal = ref(wire, 'nominal');
    const prefix = values(nominal, 'dependent');
    const binding = all('ground.nominal_projection').find(item =>
      a(item, 'nominal') === nominal?.id && a(item, 'occurrence') === proof?.id && a(item, 'head') === proof?.text);
    const dependents = values(binding, 'dependent').map(id => circuit.get(id));
    const samePrefix = dependents.length === prefix.length && dependents.every(span => {
      const position = Number(a(span, 'occurrence'));
      const start = Number(a(span, 'start'));
      const end = Number(a(span, 'end'));
      return span?.type === 'turn.lexical_span' && a(span, 'source') === nominal.id
        && a(span, 'field') === 'dependent' && prefix[position - 1] === a(span, 'text')
        && text.slice(start, end) === a(span, 'text') && end < proof.start;
    });
    const exactProjection = Boolean(proof?.exact && binding && samePrefix && proof.owner === nominal?.id
      && [...prefix, proof.text].join(' ') === a(wire, 'text'));
    return {
      id: wire.id, nominal: nominal?.id, text: a(wire, 'text'), projection: proof?.id, exactProjection,
      goals: all('plan.goal').filter(goal => values(goal, 'surface_occurrence').includes(proof?.id)
        && a(goal, 'label') === a(wire, 'text')).map(goal => goal.id),
    };
  });
  const relations = all('sem.surface_relation').map(wire => {
    const edge = ref(wire, 'edge');
    const parserOwner = a(wire, 'parser_owner');
    const surfaceOwner = a(wire, 'surface_owner');
    const target = a(wire, 'target');
    const root = ref(wire, 'root');
    const path = values(wire, 'path');
    const edgePath = values(wire, 'edge_path');
    const mode = a(wire, 'mode');
    const owner = ref(wire, 'owner_span');
    const marker = ref(wire, 'marker_span');
    const targetSpan = ref(wire, 'target_span');
    const start = span => Number(a(span, 'start'));
    const end = span => Number(a(span, 'end'));
    const literal = (span, source) => span?.type === 'turn.lexical_span' && a(span, 'source') === source
      && a(span, 'turn') === a(wire, 'turn') && text.slice(start(span), end(span)) === a(span, 'text');
    const cleanGap = (left, right) => end(left) <= start(right) && /^\s*$/u.test(text.slice(end(left), start(right)));
    const grounded = all('ground.surface_relation').filter(proof => {
      const site = ref(proof, 'site');
      return a(proof, 'evidence') === wire.id && a(site, 'owner') === surfaceOwner
        && a(site, 'owner_span') === owner?.id && a(site, 'policy') === a(wire, 'policy')
        && a(site, 'turn') === a(wire, 'turn') && all('exec.receipt').some(receipt =>
          a(receipt, 'scope') === 'syntax_to_plan' && values(receipt, 'writes').includes(proof.id));
    });
    const scopes = all('ground.answer_scope').filter(scope => a(scope, 'surface_relation') === wire.id
      && a(ref(scope, 'obligation'), 'surface_relation') === wire.id
      && (mode !== 'projected' || a(scope, 'clause') === root?.id));
    const pathNodes = new Set(path);
    const authorizedEdges = edgePath.map(id => circuit.get(id));
    const covered = new Set(root ? [root.id] : []);
    const pending = root ? [root.id] : [];
    while (pending.length) {
      const id = pending.pop();
      const node = circuit.get(id);
      const children = [...values(node, 'subject'), ...values(node, 'complement'), ...values(node, 'conjunct'),
        ...authorizedEdges.filter(edge => a(edge, 'from') === id).map(edge => a(edge, 'to'))];
      for (const child of children) {
        if (!pathNodes.has(child) || covered.has(child)) continue;
        covered.add(child);
        pending.push(child);
      }
    }
    const preservesPath = mode === 'written' ? parserOwner === surfaceOwner
      : mode === 'projected' && parserOwner !== surfaceOwner && root?.type === 'syntax.clause'
        && pathNodes.has(root.id) && covered.has(parserOwner) && (circuit.get(surfaceOwner)?.type === 'syntax.clause' || covered.has(surfaceOwner))
        && authorizedEdges.every(edge => edge?.type === 'syntax.relation' && edge.id !== a(wire, 'edge')
          && covered.has(a(edge, 'from')) && covered.has(a(edge, 'to')));
    const exact = originalPreserved && edge?.type === 'syntax.relation' && a(edge, 'from') === parserOwner && a(edge, 'to') === target
      && a(ref(wire, 'turn'), 'text') === text && literal(owner, surfaceOwner) && literal(marker, edge.id)
      && literal(targetSpan, target) && a(marker, 'text') === a(edge, 'marker')
      && a(marker, 'field') === 'marker' && ['verb', 'head'].includes(a(owner, 'field'))
      && ['head', 'dependent'].includes(a(targetSpan, 'field'))
      && cleanGap(owner, marker) && cleanGap(marker, targetSpan) && preservesPath;
    return {
      id: wire.id, mode, edge: edge?.id, parserOwner, surfaceOwner, target, root: root?.id,
      path, edgePath, ownerSpan: owner?.id, markerSpan: marker?.id, targetSpan: targetSpan?.id,
      groundProofs: grounded.map(proof => proof.id), scopes: scopes.map(scope => scope.id), exact: Boolean(exact),
    };
  });
  return { originalPreserved, occurrences, labels, relations };
}
