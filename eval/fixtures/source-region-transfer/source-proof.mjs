export function inspectSource(row, circuit, goal, { a, values }) {
  const [text] = row.turns;
  const all = type => circuit.byType(type);
  const ref = (wire, key) => circuit.get(a(wire, key));
  const n = (wire, key) => Number(a(wire, key));
  const sig = (wire, omit = []) => JSON.stringify(Object.entries(wire?.attrs ?? {})
    .filter(([key]) => !omit.includes(key)).sort());
  const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
  const setEqual = (left, right) => left.length === right.length && new Set(left).size === left.length
    && new Set(right).size === right.length && left.every(id => right.includes(id));
  const receipts = all('exec.receipt');
  const findReceipt = (scope, operation, activation, writes) => receipts.find(wire =>
    a(wire, 'scope') === scope && a(wire, 'operation') === operation && a(wire, 'activation') === activation
    && setEqual(values(wire, 'writes'), writes));
  const wrote = (scope, id) => receipts.some(wire => a(wire, 'scope') === scope && values(wire, 'writes').includes(id));
  const whitespace = value => /^\s*$/u.test(value);
  const inBounds = (start, end) => Number.isInteger(start) && Number.isInteger(end)
    && start >= 0 && end >= start && end <= text.length;

  function scanReport(result, scope) {
    const query = ref(result, 'query');
    const turn = ref(result, 'turn');
    const policy = ref(result, 'policy');
    const items = values(result, 'item').map(id => circuit.get(id));
    const regions = values(result, 'region').map(id => circuit.get(id));
    const occurrences = values(result, 'occurrence').map(id => circuit.get(id));
    const wires = [...items, ...regions, ...occurrences];
    const expectedWrites = [result.id, ...wires.map(wire => wire?.id)];
    const receipt = findReceipt(scope, 'tool.scan_source', query?.id, expectedWrites);
    const lexical = all('turn.lexical_span').filter(wire => a(wire, 'turn') === turn?.id);
    const passage = values(query, 'passage');
    const syntaxOwners = ['clause', 'nominal', 'relation', 'coordination']
      .flatMap(type => all('syntax.' + type));
    const expectedInputs = [...new Set([
      turn?.id, policy?.id, ...passage, ...syntaxOwners.map(wire => wire.id), ...lexical.map(wire => wire.id),
    ])];
    const queryInputs = values(query, 'input');
    const exactQuery = Boolean(query?.type === 'tool.scan_source' && turn?.type === 'turn.input'
      && a(turn, 'text') === text && a(result, 'input_text') === text
      && a(query, 'turn') === turn.id && a(query, 'policy') === policy?.id
      && policy?.type === 'source.delimiter_policy' && setEqual(queryInputs, expectedInputs));
    const pairs = new Map(values(policy, 'open').map((open, index) => [open, values(policy, 'close')[index]]));
    const member = wire => a(wire, 'query') === query?.id && a(wire, 'result') === result.id && a(wire, 'turn') === turn?.id;
    const exactRegions = regions.every((region, index) => {
      const start = n(region, 'start');
      const end = n(region, 'end');
      const low = n(region, 'container_start');
      const high = n(region, 'container_end');
      return region?.type === 'source.literal_region' && member(region) && n(region, 'index') === index
        && a(region, 'policy') === policy?.id && inBounds(low, start) && inBounds(start, end) && inBounds(end, high)
        && low < start && end < high && pairs.get(text.slice(low, start)) === text.slice(end, high)
        && a(region, 'text') === text.slice(start, end)
        && (!index || n(regions[index - 1], 'container_end') <= low);
    });
    let end = 0;
    const literalIds = [];
    const exactTape = items.every((item, index) => {
      const low = n(item, 'start');
      const high = n(item, 'end');
      const gap = text.slice(end, low);
      const kind = a(item, 'kind');
      if (item?.type !== 'source.item' || !member(item) || n(item, 'index') !== index
        || end > low || !inBounds(low, high) || high === low || !whitespace(gap) || a(item, 'gap') !== gap) return false;
      end = high;
      if (kind === 'literal') {
        const region = ref(item, 'region');
        literalIds.push(region?.id);
        return region?.type === 'source.literal_region' && n(region, 'container_start') === low
          && n(region, 'container_end') === high && a(item, 'text') === undefined;
      }
      return ['word', 'punct'].includes(kind) && !a(item, 'region') && text.slice(low, high) === a(item, 'text');
    }) && whitespace(text.slice(end)) && a(result, 'trailing_gap') === text.slice(end)
      && same(literalIds, regions.map(wire => wire?.id));
    const exactOccurrences = setEqual(occurrences.map(wire => a(wire, 'origin')), lexical.map(wire => wire.id))
      && occurrences.every(wire => {
        const origin = ref(wire, 'origin');
        const owner = ref(wire, 'source');
        const status = a(wire, 'scope');
        return wire?.type === 'source.occurrence' && member(wire) && origin?.type === 'turn.lexical_span'
          && owner?.type?.startsWith('syntax.') && sig(wire, ['query', 'result', 'origin', 'owner_value', 'scope', 'region']) === sig(origin)
          && same(values(wire, 'owner_value'), values(owner, a(origin, 'field')))
          && (status === 'literal'
            ? a(wire, 'region') && regions.some(region => region.id === a(wire, 'region')
              && n(region, 'start') <= n(origin, 'start') && n(origin, 'end') <= n(region, 'end'))
            : !a(wire, 'region') && ['outside', 'crossing', 'unverified'].includes(status));
      });
    const status = a(result, 'status');
    return {
      id: result.id, query, turn, policy, items, regions, occurrences, exactQuery, exactTape, exactRegions, exactOccurrences,
      receipt: receipt?.id, status, reason: a(result, 'reason'), exact: Boolean(status === 'verified'
        && exactQuery && exactTape && exactRegions && exactOccurrences && receipt),
      excluded: status === 'excluded' && exactQuery && receipt && passage.length === 1 && wires.length === 0,
    };
  }

  const scans = all('source.scan_result').flatMap(result => {
    const query = a(result, 'query');
    const receipt = receipts.find(wire => a(wire, 'operation') === 'tool.scan_source'
      && a(wire, 'activation') === query && values(wire, 'writes').includes(result.id));
    return receipt ? [scanReport(result, a(receipt, 'scope'))] : [];
  });

  function ownFrame(application, scan) {
    const form = ref(application, 'form');
    const frame = ref(application, 'frame');
    const mapping = ref(application, 'mapping');
    const operation = a(application, 'operation');
    const slotIds = values(form, 'slot');
    const source = ref(application, 'first');
    const needle = ref(application, 'second');
    const expected = row.expected;
    const closedHeader = Boolean(form?.type === 'sem.source_form' && values(form, 'frame').includes(frame?.id)
      && frame?.type === 'sem.action_frame' && a(frame, 'mapping') === mapping?.id
      && mapping?.type === 'sem.action_port_map' && a(mapping, 'family') === 'text' && a(mapping, 'operation') === operation
      && a(application, 'turn') === scan.turn?.id && a(application, 'result') === scan.id);
    const selectors = slotIds.map(id => circuit.get(id));
    const projected = [];

    function run(slotIndex, tapeIndex, roles) {
      if (slotIndex === selectors.length) {
        if (tapeIndex === scan.items.length) projected.push(roles);
        return;
      }
      const slot = selectors[slotIndex];
      const kind = a(slot, 'kind');
      const item = scan.items[tapeIndex];
      if (!slot) return;
      if (a(slot, 'optional') === 'true') run(slotIndex + 1, tapeIndex, roles);
      if (!item) return;
      if (kind === 'object' || kind === 'marked') {
        const role = ref(frame, kind);
        const region = ref(item, 'region');
        if (a(item, 'kind') === 'literal' && role?.type === 'sem.action_role_spec'
          && a(role, 'codec') === 'quoted' && a(role, 'port') === kind && region?.type === 'source.literal_region') {
          run(slotIndex + 1, tapeIndex + 1, [...roles, [role.id, region.id]]);
        }
        return;
      }
      const objectRole = ref(frame, 'object');
      const markedRole = ref(frame, 'marked');
      const words = kind === 'verb' ? values(frame, 'verb') : kind === 'relation' ? values(markedRole, 'marker')
        : kind === 'wrapper' ? values(objectRole, 'wrapper') : kind === 'wrapper_relation' ? values(objectRole, 'wrapper_marker')
          : kind === 'word' ? values(slot, 'word') : [];
      if (['word', 'punct'].includes(a(item, 'kind'))
        && words.some(word => word.toLowerCase() === a(item, 'text')?.toLowerCase())) {
        run(slotIndex + 1, tapeIndex + 1, roles);
      }
    }
    if (closedHeader) run(0, 0, []);
    const fullMatches = [...new Set(projected.map(roles => JSON.stringify(roles)))].map(value => new Map(JSON.parse(value)));
    const expectedPortCount = expected?.needleSpan ? 2 : 1;
    const matchesRegion = (region, span) => Boolean(region && span && n(region, 'start') === span.start
      && n(region, 'end') === span.end && a(region, 'text') === span.text);
    const exactPorts = expected?.operation === operation
      && matchesRegion(source, expected.sourceSpan) && (expectedPortCount === 1 ? !needle : matchesRegion(needle, expected.needleSpan));
    const exactForm = closedHeader && fullMatches.length === 1 && fullMatches[0].size === expectedPortCount
      && fullMatches[0].get(a(mapping, 'first')) === source?.id
      && fullMatches[0].get(a(mapping, 'second')) === needle?.id
      && scan.regions.length === expectedPortCount
      && new Set([...fullMatches[0].values()]).size === expectedPortCount;
    return { exactPorts, exactForm, operation };
  }

  const applications = all('sem.source_application').map(application => {
    const scan = scans.find(entry => entry.id === a(application, 'result'));
    if (!scan) return { id: application.id, exact: false };
    const aliases = all('sem.source_application').filter(wire => a(wire, 'turn') === scan.turn?.id);
    const { exactPorts, exactForm, operation } = ownFrame(application, scan);
    const rechecks = all('ground.source_tape_seal').filter(seal => a(seal, 'result') === scan.id).map(seal => {
      const replay = scans.find(entry => entry.id === a(seal, 'recheck'));
      const sealMatches = Boolean(replay && scan.exact && replay.exact && scan.id !== replay.id
        && a(seal, 'turn') === scan.turn?.id && a(seal, 'policy') === scan.policy?.id
        && a(seal, 'input_text') === text && a(seal, 'trailing_gap') === a(circuit.get(scan.id), 'trailing_gap')
        && same(values(scan.query, 'input'), values(replay.query, 'input'))
        && wrote('expression_validation', seal.id));
      const normalized = wire => {
        const regionOrder = values(wire, 'region').map(id => n(circuit.get(id), 'index'));
        return [sig(wire, ['query', 'result', 'region']), regionOrder];
      };
      const inventories = [
        ['item', 'origin', scan.items, replay?.items, 'ground.source_item_seal'],
        ['region', 'origin', scan.regions, replay?.regions, 'ground.source_region_seal'],
        ['occurrence', 'prior', scan.occurrences, replay?.occurrences, 'ground.source_occurrence_seal'],
      ];
      const inventoryMatches = sealMatches && inventories.every(([kind, key, originals, fresh, proofType]) => {
        const proofs = all(proofType).filter(wire => a(wire, 'result') === scan.id);
        const originalIds = originals.map(wire => wire.id);
        return same(values(seal, kind), originalIds) && setEqual(proofs.map(wire => a(wire, key)), originalIds)
          && originals.length === fresh.length && originals.every((wire, index) => {
            const proof = proofs.find(candidate => a(candidate, key) === wire.id);
            return same(normalized(wire), normalized(fresh[index]))
              && sig(proof, [key]) === sig(wire) && wrote('expression_validation', proof.id);
          });
      });
      return { id: seal.id, recheck: replay?.id, receipt: replay?.receipt, exact: Boolean(inventoryMatches) };
    });
    const sourceIds = values(goal, 'source_application');
    const aliasesAgree = aliases.every(alias =>
      ['turn', 'result', 'mapping', 'operation', 'first', 'second'].every(key =>
        a(alias, key) === a(application, key)));
    const ownsGoal = Boolean(goal?.type === 'plan.text_goal' && a(goal, 'source') === scan.turn?.id
      && a(goal, 'mode') === operation && !a(goal, 'syntax') && !a(goal, 'application')
      && aliasesAgree && setEqual(sourceIds, aliases.map(alias => alias.id)));
    return {
      id: application.id, scan: scan.id, form: a(application, 'form'), roles: [a(application, 'first'), ...values(application, 'second')],
      operation, exactForm, exactPorts, ownsGoal, rechecks,
      exact: Boolean(scan.exact && exactPorts && exactForm && ownsGoal
        && rechecks.length === 1 && rechecks[0].exact),
    };
  });

  return {
    scans: scans.map(({ id, query, items, regions, occurrences, ...report }) => ({
      id, query: query?.id, ...Object.fromEntries(Object.entries(report).filter(([key]) => !['turn', 'policy'].includes(key))),
      items: items.map(wire => ({ id: wire?.id, kind: a(wire, 'kind'), start: n(wire, 'start'), end: n(wire, 'end'), text: a(wire, 'text') })),
      regions: regions.map(wire => ({ id: wire?.id, text: a(wire, 'text'), start: n(wire, 'start'), end: n(wire, 'end') })),
      occurrenceCount: occurrences.length,
    })),
    applications,
  };
}
