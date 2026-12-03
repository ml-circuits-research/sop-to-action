export function inspectAuthority(row, circuit, goal, { a, values, includeNativeAnchors = false }) {
  const [prompt] = row.turns;
  const { expected } = row;
  const all = type => circuit.byType(type);
  const ref = (wire, key) => circuit.get(a(wire, key));
  const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
  const uniqueSet = (left, right) => new Set(left).size === left.length
    && new Set(right).size === right.length && left.length === right.length && left.every(id => right.includes(id));
  const integer = (wire, key) => Number(a(wire, key));
  const inside = (start, end) => Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && start >= 0 && end > start && end <= prompt.length;
  const exactSlice = (wire, start = integer(wire, 'start'), end = integer(wire, 'end')) =>
    inside(start, end) && prompt.slice(start, end) === a(wire, 'text');

  return all('ground.application_authority').map(authority => {
    const turn = ref(authority, 'turn');
    const clause = ref(authority, 'clause');
    const frame = ref(authority, 'frame');
    const mapping = ref(authority, 'mapping');
    const query = ref(authority, 'query');
    const layout = ref(authority, 'layout');
    const ports = [ref(authority, 'first'), ref(authority, 'second')];
    const output = values(layout, 'value');
    const layoutAnchors = includeNativeAnchors ? values(layout, 'anchor') : [];
    const layoutKeys = includeNativeAnchors ? ['query', 'value', 'anchor'] : ['query', 'value'];
    const argumentsByQuery = values(query, 'argument');
    const header = values(query, 'header').map(id => circuit.get(id));
    const [join] = all('ground.application_layout').filter(wire =>
      a(wire, 'query') === query?.id && a(wire, 'layout') === layout?.id);
    const shape = ref(join, 'shape');
    const shapedPorts = [ref(shape, 'object'), ref(shape, 'marked')];
    const regions = values(query, 'region_query');
    const exposedRegionInputs = regions.flatMap(id => values(circuit.get(id), 'input'))
      .filter(id => id !== clause?.id && ['tool.request_region_policy', 'turn.lexical_span', 'syntax.clause']
        .includes(circuit.get(id)?.type));
    const roleInputs = shapedPorts.flatMap(wire =>
      ['spec', 'owner', 'anchor', 'wrapper', 'edge'].flatMap(key => values(wire, key)));
    const expectedInputs = [...new Set([
      turn?.id, a(query, 'policy'), clause?.id, ...argumentsByQuery, ...values(query, 'header'),
      ...roleInputs, ...regions, ...exposedRegionInputs,
    ])];
    const inputInventory = values(query, 'input');
    const inputs = new Set(inputInventory);
    const exactInputInventory = uniqueSet(inputInventory, expectedInputs);
    const provenance = turn?.type === 'turn.input' && a(turn, 'text') === prompt && clause?.type === 'syntax.clause'
      && a(clause, 'form') === 'imperative' && frame?.type === 'sem.action_frame'
      && mapping?.type === 'sem.action_port_map' && a(frame, 'mapping') === mapping?.id
      && query?.type === 'tool.verify_action_layout' && layout?.type === 'tool.action_layout_result'
      && a(layout, 'status') === 'verified' && a(layout, 'query') === query?.id
      && a(layout, 'region_query') === a(query, 'region_query') && a(shape, 'region_query') === a(query, 'region_query')
      && [query, layout].every(wire => a(wire, 'turn') === turn?.id && a(wire, 'action') === clause?.id
        && a(wire, 'policy') === a(frame, 'layout_policy'))
      && a(shape, 'turn') === turn?.id && a(shape, 'clause') === clause?.id && a(shape, 'frame') === frame?.id
      && header.length >= 2 && header.every(span => span?.type === 'turn.lexical_span' && inputs.has(span.id)
        && a(span, 'turn') === turn?.id && exactSlice(span) && inputs.has(a(span, 'source')))
      && header.some(span => span.id === a(shape, 'verb') && a(span, 'source') === clause.id
        && a(span, 'field') === 'verb')
      && [turn.id, clause.id, a(query, 'policy'), ...argumentsByQuery].every(id => inputs.has(id));

    const exactPort = (port, index) => {
      const role = ref(port, 'role');
      const argument = ref(port, 'argument');
      const owner = ref(port, 'owner');
      const shaped = shapedPorts.find(wire => a(wire, 'spec') === role?.id);
      const anchor = values(port, 'anchor');
      const codec = a(port, 'codec');
      const containerStart = integer(port, 'container_start');
      const containerEnd = integer(port, 'container_end');
      const start = integer(port, 'start');
      const end = integer(port, 'end');
      return port?.type === 'tool.action_source_value' && argument?.type === 'tool.action_argument_source'
        && role?.type === 'sem.action_role_spec' && role.id === a(mapping, index === 0 ? 'first' : 'second')
        && a(shaped, 'turn') === turn?.id && a(shaped, 'clause') === clause?.id && a(shaped, 'frame') === frame?.id
        && a(shaped, 'owner') === owner?.id && anchor.includes(a(shaped, 'anchor'))
        && a(argument, 'role') === role.id && a(argument, 'owner') === owner?.id && a(argument, 'codec') === codec
        && a(role, 'codec') === codec && same(values(argument, 'anchor'), anchor)
        && anchor.length > 0 && anchor.every(id => {
          const span = circuit.get(id);
          return span?.type === 'turn.lexical_span' && a(span, 'turn') === turn?.id && exactSlice(span)
            && a(span, 'source') === owner?.id && integer(span, 'start') >= start && integer(span, 'end') <= end
            && inputs.has(id);
        })
        && a(port, 'query') === query?.id && a(port, 'layout') === layout?.id && a(port, 'turn') === turn?.id
        && a(port, 'action') === clause?.id && a(port, 'policy') === a(query, 'policy')
        && a(port, 'region_query') === a(query, 'region_query')
        && inputs.has(owner?.id) && inputs.has(role.id) && exactSlice(port)
        && inside(containerStart, containerEnd) && containerStart <= start && end <= containerEnd
        && (codec === 'field' ? start === containerStart && end === containerEnd
          : codec === 'quoted' && start === containerStart + 1 && end + 1 === containerEnd
            && prompt[containerStart] === '“' && prompt[containerEnd - 1] === '”');
    };
    const exactLayout = Boolean(provenance && exactInputInventory && output.length === 2 && argumentsByQuery.length === 2
      && uniqueSet(output, ports.map(port => port?.id))
      && uniqueSet(argumentsByQuery, ports.map(port => a(port, 'argument')))
      && ports.every(exactPort)
      && (integer(ports[0], 'container_end') <= integer(ports[1], 'container_start')
        || integer(ports[1], 'container_end') <= integer(ports[0], 'container_start')));
    const nativeReceipt = all('exec.receipt').find(receipt =>
      a(receipt, 'scope') === 'syntax_to_semantics' && a(receipt, 'operation') === 'tool.verify_action_layout'
      && a(receipt, 'activation') === query?.id && uniqueSet(values(receipt, 'writes'), [layout?.id, ...output, ...layoutAnchors]));
    const signature = (wire, omitted = []) => JSON.stringify(Object.entries(wire?.attrs ?? {})
      .filter(([key]) => !omitted.includes(key)).sort());
    const replays = all('tool.verify_action_layout').filter(candidate => candidate.id !== query?.id
      && signature(candidate) === signature(query)).flatMap(replay => {
      const results = all('tool.action_layout_result').filter(result => a(result, 'query') === replay.id
        && signature(result, layoutKeys) === signature(layout, layoutKeys));
      return results.map(result => {
        const ids = values(result, 'value');
        const recheckedAnchors = includeNativeAnchors ? values(result, 'anchor') : [];
        const receipt = all('exec.receipt').find(candidate => a(candidate, 'scope') === 'expression_analysis'
          && a(candidate, 'operation') === 'tool.verify_action_layout' && a(candidate, 'activation') === replay.id
          && uniqueSet(values(candidate, 'writes'), [result.id, ...ids, ...recheckedAnchors]));
        const omitted = ['query', 'layout'];
        const exact = ids.length === output.length && ids.every((id, index) => {
          const value = circuit.get(id);
          return value?.type === 'tool.action_source_value' && a(value, 'query') === replay.id
            && a(value, 'layout') === result.id
            && signature(value, omitted) === signature(circuit.get(output[index]), omitted);
        });
        const exactAnchors = recheckedAnchors.length === layoutAnchors.length && recheckedAnchors.every((id, index) => {
          const first = circuit.get(layoutAnchors[index]);
          const second = circuit.get(id);
          return first?.type === 'tool.action_source_anchor' && second?.type === first.type
            && a(first, 'layout') === layout.id && a(first, 'query') === query.id
            && a(second, 'layout') === result.id && a(second, 'query') === replay.id
            && signature(first, omitted) === signature(second, omitted);
        });
        return { query: replay.id, result: result.id, receipt: receipt?.id, exact: Boolean(exact && exactAnchors && receipt) };
      });
    });
    const verified = all('ground.application_verified').filter(wire =>
      a(wire, 'input_text') === prompt && ['turn', 'clause', 'frame', 'mapping', 'query', 'layout', 'first', 'second'].every(key =>
        a(wire, key) === a(authority, key))
      && ['argument', 'header', 'input'].every(key => same(values(wire, key), values(query, key)))
      && same([a(wire, 'object'), a(wire, 'marked')], output)
      && (!includeNativeAnchors || a(layout, 'input_text') === prompt
        && replays.some(replay => replay.exact && replay.result === a(wire, 'recheck'))));
    const layoutsSealed = verified.length === 1 && ports.every(port => {
      const [proof, ...other] = all('ground.application_value_proof').filter(wire =>
        a(wire, 'origin') === port?.id);
      return proof && other.length === 0 && signature(proof, ['origin']) === signature(port);
    });
    const anchors = [...new Set([
      ...values(query, 'header'),
      ...ports.flatMap(port => values(port, 'anchor')),
    ])];
    const anchorProofs = all('ground.application_anchor_proof').filter(wire =>
      a(wire, 'query') === query?.id && a(wire, 'layout') === layout?.id);
    const anchorsSnapshotted = !includeNativeAnchors || uniqueSet(
      layoutAnchors.map(id => a(circuit.get(id), 'origin')), anchors,
    ) && layoutAnchors.every(id => {
      const snapshot = circuit.get(id);
      const span = ref(snapshot, 'origin');
      const owner = ref(span, 'source');
      return signature(snapshot, ['query', 'layout', 'origin', 'owner_value']) === signature(span)
        && same(values(snapshot, 'owner_value'), values(owner, a(span, 'field')));
    });
    const anchorsSealed = anchorsSnapshotted && anchors.length > 0 && uniqueSet(anchorProofs.map(wire => a(wire, 'origin')), anchors)
      && anchorProofs.every(proof => {
        const span = ref(proof, 'origin');
        const owner = ref(span, 'source');
        const field = a(span, 'field');
        const ownerValues = values(owner, field);
        return span?.type === 'turn.lexical_span' && inside(integer(span, 'start'), integer(span, 'end'))
          && exactSlice(span) && ownerValues.length > 0 && inputs.has(owner.id)
          && ['turn', 'source', 'field', 'occurrence', 'first', 'last', 'start', 'end', 'text',
            'last_start', 'penultimate_end'].every(key => same(values(proof, key), values(span, key)))
          && same(values(proof, 'owner_value'), ownerValues)
          && all('exec.receipt').some(receipt => a(receipt, 'scope') === 'expression_validation'
            && values(receipt, 'writes').includes(proof.id));
      });
    const ownsGoal = Boolean(goal && (a(goal, 'source') === authority.id || a(goal, 'application') === authority.id));
    const family = a(mapping, 'family');
    const operation = a(mapping, 'operation');
    const rawArguments = ports.map(port => a(port, 'text'));
    const operandSeals = ports.map(port => all('ground.application_operand').filter(wire => a(wire, 'value') === port?.id)
      .map(operand => {
        const request = ref(operand, 'request');
        const parse = ref(operand, 'result');
        const root = ref(operand, 'root');
        const parseQuery = ref(parse, 'query');
        const seals = all('ground.expression_verified').filter(wire => a(wire, 'request') === request?.id
          && a(wire, 'result') === parse?.id && a(wire, 'query') === parseQuery?.id && a(wire, 'root') === root?.id);
        const parseReceipt = all('exec.receipt').find(receipt => a(receipt, 'scope') === 'expression_analysis'
          && a(receipt, 'operation') === 'tool.parse_expression_ir' && a(receipt, 'activation') === parseQuery?.id
          && uniqueSet(values(receipt, 'writes'), [parse?.id, ...values(parse, 'node'), ...values(parse, 'token')]));
        const operandLayout = ref(operand, 'layout');
        const operandShape = ref(operandLayout, 'shape');
        const checks = {
          source: a(request, 'source') === clause?.id && a(request, 'application_value') === port?.id
            && a(request, 'turn') === turn?.id,
          layout: operandLayout?.type === 'ground.application_layout'
            && ['query', 'layout', 'object', 'marked'].every(key => a(operandLayout, key) === a(join, key))
            && ['clause', 'turn', 'frame', 'verb', 'region_query', 'polite']
              .every(key => a(operandShape, key) === a(shape, key)),
          regions: ['start', 'end', 'text'].every(key => a(request, key) === a(port, key)
            && a(parseQuery, key) === a(port, key)),
          parse: a(parse, 'turn') === turn?.id && a(parse, 'root') === root?.id && a(parse, 'status') === 'parsed',
          receipt: Boolean(parseReceipt),
          seal: seals.length === 1 && all('exec.receipt').some(receipt => a(receipt, 'scope') === 'expression_validation'
            && values(receipt, 'writes').includes(seals[0].id)),
        };
        const exact = Object.values(checks).every(Boolean);
        const operandMapping = all('ground.expression_node_map').filter(wire =>
          a(wire, 'result') === parse?.id && a(wire, 'node') === root?.id);
        const operationMapping = all('ground.expression_operation').find(wire =>
          a(wire, 'operator') === a(root, 'operator'));
        const literal = a(operand, 'literal');
        const signed = a(root, 'kind') === 'prefix' && a(operationMapping, 'form') === 'prefix_left';
        return {
          id: operand.id, literal: signed ? '-' + literal : literal, result: parse?.id, seal: seals[0]?.id,
          mapped: operandMapping.length === 1 ? a(operandMapping[0], 'value') : undefined,
          receipt: parseReceipt?.id, checks, exact,
        };
      }));
    const root = ref(goal, 'root');
    const exactLowering = Boolean(ownsGoal && (family === 'arithmetic'
      ? root?.type === 'plan.arithmetic_node' && a(root, 'op') === operation
        && operandSeals.every((matches, index) => matches.length === 1
          && matches[0].mapped === a(root, index === 0 ? 'left' : 'right'))
      : a(goal, 'mode') === operation && a(goal, 'syntax') === clause?.id && a(goal, 'source') === turn?.id
        && same(rawArguments, [a(goal, 'text'), a(goal, 'argument')])));
    const exactExpected = Boolean(expected?.family === family && expected.operation === operation
      && (family === 'text' ? same(rawArguments, [expected.arguments.source, expected.arguments.needle])
        : operandSeals.every((matches, index) => matches.length === 1 && matches[0].exact
          && matches[0].literal === (index === 0 ? expected.arguments.left : expected.arguments.right))));
    return {
      id: authority.id, clause: clause?.id, mapping: mapping?.id, query: query?.id, layout: layout?.id,
      nativeReceipt: nativeReceipt?.id, ports: ports.map(port => port?.id), rawArguments, family, operation,
      provenance, exactInputInventory, exactLayout, layoutsSealed, anchorsSealed, exactExpected, ownsGoal, exactLowering, operandSeals, replays,
      exact: Boolean(exactLayout && layoutsSealed && anchorsSealed && nativeReceipt && replays.length === 1 && replays[0].exact
        && exactExpected && exactLowering),
    };
  });
}
