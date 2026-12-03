export function inspectLiteralProof(row, circuit, goal, { a, values }) {
  const [prompt] = row.turns;
  const { expected } = row;
  const all = type => circuit.byType(type);
  const ref = (wire, key) => circuit.get(a(wire, key));
  const n = (wire, key) => Number(a(wire, key));
  const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
  const distinct = list => list.length === new Set(list).size;
  const inventory = (left, right) => distinct(left) && distinct(right)
    && left.length === right.length && left.every(id => right.includes(id));
  const signature = (wire, omitted = []) => JSON.stringify(Object.entries(wire?.attrs ?? {})
    .filter(([key]) => !omitted.includes(key)).sort());
  const inBounds = (start, end) => Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && 0 <= start && start < end && end <= prompt.length;
  const slice = wire => inBounds(n(wire, 'start'), n(wire, 'end'))
    && prompt.slice(n(wire, 'start'), n(wire, 'end')) === a(wire, 'text');
  const receipts = all('exec.receipt');
  const wrote = (scope, id) => receipts.some(wire => a(wire, 'scope') === scope && values(wire, 'writes').includes(id));

  return all('ground.application_authority').filter(authority =>
    a(ref(authority, 'mapping'), 'family') === 'text').map(authority => {
    const query = ref(authority, 'query');
    const layout = ref(authority, 'layout');
    const turn = ref(authority, 'turn');
    const owner = ref(authority, 'clause');
    const frame = ref(authority, 'frame');
    const mapping = ref(authority, 'mapping');
    const operation = a(mapping, 'operation');
    const ids = values(layout, 'value');
    const nativeAnchors = values(layout, 'anchor').map(id => circuit.get(id));
    const outputs = ids.map(id => circuit.get(id));
    const ordered = [a(authority, 'first'), ...values(authority, 'second')].map(id => circuit.get(id));
    const argumentIds = values(query, 'argument');
    const inspect = values(query, 'inspect');
    const inputIds = values(query, 'input');
    const headers = values(query, 'header');
    const args = argumentIds.map(id => circuit.get(id));
    const spanIds = [...headers, ...inspect, ...args.flatMap(arg => values(arg, 'anchor'))];
    const regions = values(query, 'region_query');
    const expectedInputs = [...new Set([
      turn?.id, owner?.id, a(query, 'policy'), ...argumentIds, ...spanIds,
      ...spanIds.map(id => a(circuit.get(id), 'source')),
      ...args.flatMap(arg => [a(arg, 'role'), a(arg, 'owner')]),
      ...regions, ...regions.flatMap(id => values(circuit.get(id), 'input')),
    ])];
    const exactInputs = inventory(inputIds, expectedInputs);
    const queried = id => inputIds.includes(id);
    const sameContext = (wire, key = 'action') => a(wire, 'turn') === turn?.id && a(wire, key) === owner?.id
      && a(wire, 'policy') === a(query, 'policy');
    const checkHeader = id => {
      const span = circuit.get(id);
      return span?.type === 'turn.lexical_span' && a(span, 'turn') === turn?.id && slice(span)
        && queried(id) && queried(a(span, 'source'));
    };
    const witness = headers.map(id => circuit.get(id)).find(span => a(span, 'source') === owner?.id
      && a(span, 'field') === 'verb' && a(span, 'text')?.toLowerCase() === operation);
    const isPhysical = Boolean(turn?.type === 'turn.input' && a(turn, 'text') === prompt
      && owner?.type === 'syntax.clause' && a(owner, 'form') === 'imperative'
      && frame?.type === 'sem.action_frame' && a(frame, 'mapping') === mapping?.id
      && query?.type === 'tool.verify_action_layout' && layout?.type === 'tool.action_layout_result'
      && sameContext(query) && sameContext(layout) && a(layout, 'query') === query?.id
      && a(layout, 'status') === 'verified' && a(layout, 'input_text') === prompt
      && a(frame, 'layout_policy') === a(query, 'policy')
      && a(layout, 'region_query') === a(query, 'region_query') && Boolean(witness)
      && headers.every(checkHeader) && inspect.every(checkHeader)
      && exactInputs && distinct(spanIds)
      && [owner.id, turn.id, a(query, 'policy'), ...argumentIds].every(queried)
      && inventory(ids, ordered.map(port => port?.id))
      && same(argumentIds, outputs.map(port => a(port, 'argument'))));
    const portExact = ordered.map((port, index) => {
      const argument = ref(port, 'argument');
      const role = ref(port, 'role');
      const anchors = values(port, 'anchor');
      const support = values(port, 'support');
      const start = n(port, 'start');
      const end = n(port, 'end');
      const delimiters = prompt[n(port, 'container_start')] + prompt[n(port, 'container_end') - 1];
      const expectedSpans = index === 0 ? expected?.sourceSpans : expected?.needleSpans;
      return {
        id: port?.id, start, end, text: a(port, 'text'), anchors, support,
        exact: Boolean(port?.type === 'tool.action_source_value' && a(port, 'codec') === 'quoted'
          && a(port, 'layout') === layout?.id && a(port, 'query') === query?.id && sameContext(port)
          && a(port, 'region_query') === a(query, 'region_query')
          && slice(port) && ['“”', '""'].includes(delimiters)
          && n(port, 'container_start') === start - 1 && n(port, 'container_end') === end + 1
          && argument?.type === 'tool.action_argument_source' && role?.type === 'sem.action_role_spec'
          && a(argument, 'role') === role.id && role.id === a(mapping, index === 0 ? 'first' : 'second')
          && a(argument, 'codec') === 'quoted' && a(role, 'codec') === 'quoted'
          && a(argument, 'owner') === a(port, 'owner') && same(values(argument, 'anchor'), anchors)
          && queried(role.id) && queried(a(port, 'owner'))
          && anchors.length > 0 && distinct([...anchors, ...support])
          && [...anchors, ...support].every(id => {
            const span = circuit.get(id);
            return checkHeader(id) && start <= n(span, 'start') && n(span, 'end') <= end;
          })
          && support.every(id => inspect.includes(id))
          && expectedSpans?.length === 1 && same(expectedSpans[0], { start, end })
          && a(port, 'text') === (index === 0 ? expected.source : expected.needle)),
      };
    });
    const primary = receipts.find(wire => a(wire, 'scope') === 'syntax_to_semantics'
      && a(wire, 'operation') === 'tool.verify_action_layout' && a(wire, 'activation') === query?.id
      && inventory(values(wire, 'writes'), [layout?.id, ...ids, ...nativeAnchors.map(anchor => anchor?.id)]));
    const rechecks = all('tool.verify_action_layout').filter(wire => wire.id !== query?.id
      && signature(wire) === signature(query)).flatMap(reissue =>
      all('tool.action_layout_result').filter(wire => a(wire, 'query') === reissue.id
        && signature(wire, ['query', 'value', 'anchor']) === signature(layout, ['query', 'value', 'anchor']))
        .map(result => {
          const resultIds = values(result, 'value');
          const freshAnchors = values(result, 'anchor').map(id => circuit.get(id));
          const receipt = receipts.find(wire => a(wire, 'scope') === 'expression_analysis'
            && a(wire, 'operation') === 'tool.verify_action_layout' && a(wire, 'activation') === reissue.id
            && inventory(values(wire, 'writes'), [result.id, ...resultIds, ...freshAnchors.map(anchor => anchor?.id)]));
          const exactAnchorRecheck = freshAnchors.length === nativeAnchors.length && freshAnchors.every((anchor, index) =>
            anchor?.type === 'tool.action_source_anchor' && a(anchor, 'query') === reissue.id
            && a(anchor, 'layout') === result.id
            && signature(anchor, ['query', 'layout']) === signature(nativeAnchors[index], ['query', 'layout']));
          const exact = Boolean(receipt && exactAnchorRecheck && resultIds.length === outputs.length && resultIds.every((id, index) => {
            const fresh = circuit.get(id);
            return a(fresh, 'query') === reissue.id && a(fresh, 'layout') === result.id
              && signature(fresh, ['query', 'layout']) === signature(outputs[index], ['query', 'layout']);
          }));
          return { query: reissue.id, layout: result.id, receipt: receipt?.id, exact };
        }));
    const seals = all('ground.application_verified').filter(seal =>
      ['turn', 'clause', 'frame', 'mapping', 'query', 'layout', 'first', 'second', 'region_query']
        .every(key => same(values(seal, key), values(authority, key)))
      && ['argument', 'header', 'inspect', 'input'].every(key => same(values(seal, key), values(query, key)))
      && same([a(seal, 'object'), ...values(seal, 'marked')], ids)
      && a(seal, 'input_text') === prompt && a(seal, 'operation') === operation
      && a(seal, 'family') === 'text' && rechecks.some(check => check.exact && check.layout === a(seal, 'recheck'))
      && wrote('expression_validation', seal.id));
    const valuesSealed = outputs.every(port => {
      const proofs = all('ground.application_value_proof').filter(wire => a(wire, 'origin') === port?.id);
      return proofs.length === 1 && signature(proofs[0], ['origin']) === signature(port)
        && wrote('expression_validation', proofs[0].id);
    });
    const anchors = [...new Set([...headers, ...inspect, ...portExact.flatMap(port => port.anchors)])];
    const anchorProofs = all('ground.application_anchor_proof').filter(wire => a(wire, 'query') === query?.id
      && a(wire, 'layout') === layout?.id);
    const anchorsSealed = inventory(anchors, anchorProofs.map(wire => a(wire, 'origin')))
      && inventory(anchors, nativeAnchors.map(wire => a(wire, 'origin')))
      && anchorProofs.every(proof => {
        const span = ref(proof, 'origin');
        const spanOwner = ref(span, 'source');
        const snapshot = nativeAnchors.find(wire => a(wire, 'origin') === span?.id);
        return checkHeader(span?.id) && snapshot?.type === 'tool.action_source_anchor'
          && signature(snapshot, ['query', 'layout', 'origin', 'owner_value']) === signature(span)
          && same(values(snapshot, 'owner_value'), values(proof, 'owner_value'))
          && same(values(proof, 'owner_value'), values(spanOwner, a(span, 'field')))
          && ['turn', 'source', 'field', 'occurrence', 'first', 'last', 'start', 'end', 'text', 'last_start', 'penultimate_end']
            .every(key => same(values(proof, key), values(span, key)))
          && wrote('expression_validation', proof.id);
      });
    const onLayout = wire => a(wire, 'layout') === layout?.id;
    const fields = all('ground.literal_field_cover').filter(onLayout);
    const complete = all('ground.literal_complete_field').filter(onLayout);
    const nodes = all('ground.literal_node').filter(onLayout);
    const edges = all('ground.literal_edge').filter(onLayout);
    const residuals = all('sem.literal_residual').filter(onLayout);
    const closed = all('ground.literal_closed').filter(wire => onLayout(wire)
      && a(wire, 'query') === query?.id && a(wire, 'turn') === turn?.id);
    const completeExact = complete.every(proof => {
      const field = ref(proof, 'field');
      const fieldOwner = ref(field, 'owner');
      const key = a(field, 'field');
      const value = ref(proof, 'value');
      const ownerValues = values(fieldOwner, key);
      const covers = fields.filter(cover => a(cover, 'field') === field?.id && a(cover, 'value') === value?.id);
      const [cover] = covers;
      const spans = values(cover, 'span').map(id => circuit.get(id));
      const witnessIds = [...values(value, 'anchor'), ...values(value, 'support')];
      return covers.length === 1 && field?.type === 'ground.literal_field' && onLayout(field)
        && a(field, 'query') === query?.id && a(field, 'turn') === turn?.id
        && ids.includes(value?.id) && witnessIds.length > 0 && ownerValues.length === n(field, 'size')
        && inventory(spans.map(span => n(span, 'occurrence')), ownerValues.map((_, index) => index + 1))
        && spans.every(span => witnessIds.includes(span?.id) && a(span, 'source') === fieldOwner?.id
          && a(span, 'field') === key && checkHeader(span.id)
          && n(value, 'start') <= n(span, 'start') && n(span, 'end') <= n(value, 'end'));
    });
    const policies = all('sem.literal_field_policy');
    const ownedField = (syntax, key, value) => complete.some(proof => {
      const field = ref(proof, 'field');
      return a(field, 'owner') === syntax?.id && a(field, 'field') === key && a(proof, 'value') === value;
    });
    const fieldsCovered = (syntax, value) => policies
      .filter(policy => 'syntax.' + a(policy, 'syntax') === syntax?.type && values(syntax, a(policy, 'key')).length)
      .every(policy => ownedField(syntax, a(policy, 'key'), value));
    const nodeOwned = (id, value) => nodes.some(node => a(node, 'node') === id && a(node, 'value') === value);
    const nodesExact = nodes.every(node => {
      const value = a(node, 'value');
      const syntax = ref(node, 'node');
      return ids.includes(value) && syntax?.type?.startsWith('syntax.') && fieldsCovered(syntax, value)
        && ['subject', 'complement', 'conjunct'].flatMap(key => values(syntax, key)).every(id => nodeOwned(id, value));
    });
    const edgesExact = edges.every(edge => {
      const value = a(edge, 'value');
      const syntax = ref(edge, 'edge');
      return ids.includes(value) && syntax?.type === 'syntax.relation' && fieldsCovered(syntax, value)
        && ['from', 'to'].every(key => nodeOwned(a(syntax, key), value));
    });
    const headerFields = headers.map(id => circuit.get(id));
    const outerFieldsExact = policies
      .filter(policy => a(policy, 'syntax') === 'clause' && values(owner, a(policy, 'key')).length)
      .every(policy => {
        const key = a(policy, 'key');
        const size = values(owner, key).length;
        const headerOccurrences = headerFields.filter(span => a(span, 'source') === owner?.id && a(span, 'field') === key)
          .map(span => n(span, 'occurrence'));
        return inventory(headerOccurrences, Array.from({ length: size }, (_, index) => index + 1))
          || ids.some(value => ownedField(owner, key, value));
      });
    const ledgerExact = completeExact && nodesExact && edgesExact && outerFieldsExact
      && residuals.length === 0 && closed.length === 1;
    const ownsGoal = goal?.type === 'plan.text_goal' && a(goal, 'application') === authority.id
      && a(goal, 'syntax') === owner?.id && a(goal, 'source') === turn?.id && a(goal, 'mode') === operation
      && same(ordered.map(port => a(port, 'text')), [a(goal, 'text'), a(goal, 'argument')].filter(value => value !== undefined));
    return {
      id: authority.id, query: query?.id, layout: layout?.id, owner: owner?.id, operation, isPhysical, exactInputs, ports: portExact,
      primary: primary?.id, rechecks, seals: seals.map(wire => wire.id), valuesSealed, anchorsSealed,
      literalClosures: closed.map(wire => wire.id), ledgerExact, completeFields: complete.map(wire => wire.id),
      nodes: nodes.map(wire => a(wire, 'node')), edges: edges.map(wire => a(wire, 'edge')), ownsGoal,
      exact: Boolean(expected?.operation === operation && isPhysical && primary && seals.length === 1 && valuesSealed
        && anchorsSealed && rechecks.length === 1 && rechecks[0].exact && portExact.every(port => port.exact)
        && portExact.length === (expected.needle === undefined ? 1 : 2) && ledgerExact && ownsGoal),
    };
  });
}
