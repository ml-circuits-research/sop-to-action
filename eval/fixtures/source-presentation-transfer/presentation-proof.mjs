function matchSequence(slots, items, expect) {
  const reach = new Set([0]);
  for (const slot of slots) {
    const next = new Set();
    for (const index of reach) {
      const pattern = expect(slot);
      if (pattern.optional) next.add(index);
      if (items[index] && pattern.match(items[index])) next.add(index + 1);
    }
    reach.clear();
    for (const index of next) reach.add(index);
  }
  return reach.has(items.length);
}

function expectedKind(row) {
  if (row.format === 'one-word') return { mode: 'exact', unit: 'word' };
  if (row.format === 'one-sentence') return { mode: 'exact', unit: 'sentence' };
  if (row.format !== 'result-only') return undefined;
  const boundary = row.expected?.sourceSpan?.end;
  return /\bnumber\b/iu.test(row.turns[0].slice(boundary ?? 0))
    ? { mode: 'exact', unit: 'number' } : { mode: 'only' };
}

export function inspectPresentation(row, circuit, goal, source, { a, values }) {
  const ref = (wire, key) => circuit.get(a(wire, key));
  const all = type => circuit.byType(type);
  const same = (left, right) => left.length === right.length && left.every((entry, index) => entry === right[index]);
  const words = (item, candidates) => ['word', 'punct'].includes(a(item, 'kind'))
    && candidates.some(candidate => candidate.toLowerCase() === a(item, 'text')?.toLowerCase());
  const target = expectedKind(row);

  const scopes = all('ground.source_answer_scope').map(scope => {
    const targetIds = values(scope, 'application');
    const owned = source.applications.filter(application => targetIds.includes(application.id));
    const scan = source.scans.find(entry => entry.id === a(scope, 'result'));
    const seal = ref(scope, 'seal');
    const obligation = ref(scope, 'obligation');
    const policy = ref(obligation, 'policy');
    const answerPolicy = ref(policy, 'answer');
    const kind = ref(scope, 'kind');
    const separator = ref(obligation, 'separator');
    const itemIds = scan?.items.map(item => item.id) ?? [];
    const index = itemIds.indexOf(separator?.id);
    const prefix = index >= 0 ? itemIds.slice(0, index).map(id => circuit.get(id)) : [];
    const suffix = index >= 0 ? itemIds.slice(index + 1).map(id => circuit.get(id)) : [];
    const prefixRoles = prefix.filter(item => a(item, 'kind') === 'literal').map(item => a(item, 'region'));
    const scopeExact = Boolean(target && scan?.exact && seal?.type === 'ground.source_tape_seal'
      && obligation?.type === 'sem.source_answer_obligation' && a(obligation, 'result') === scan.id
      && a(obligation, 'turn') === a(scope, 'turn') && a(obligation, 'kind') === kind?.id
      && a(scope, 'turn') === a(goal, 'source') && a(goal, 'source_scope') === scope.id
      && a(goal, 'source_seal') === seal.id && same(values(goal, 'source_application'), targetIds)
      && a(scope, 'content_last') === a(obligation, 'content_last')
      && a(scope, 'separator') === separator?.id && same(values(scope, 'item'), values(obligation, 'item'))
      && index > 0 && suffix.length > 0 && a(obligation, 'content_last') === prefix.at(-1)?.id
      && words(separator, values(policy, 'separator')) && prefixRoles.length === scan.regions.length
      && same(values(obligation, 'item'), suffix.map(item => item.id)) && suffix.every(item => a(item, 'kind') !== 'literal')
      && a(kind, 'mode') === target.mode && a(kind, 'unit') === target.unit);
    const contentExact = owned.length > 0 && owned.length === targetIds.length && owned.every(proof => {
      const app = circuit.get(proof.id);
      const frame = ref(app, 'frame');
      const mapping = ref(app, 'mapping');
      const form = ref(app, 'form');
      const roles = [a(app, 'first'), ...values(app, 'second')];
      const matched = matchSequence(values(form, 'slot').map(id => circuit.get(id)), prefix, slot => {
        const type = a(slot, 'kind');
        const object = ref(frame, 'object');
        const marked = ref(frame, 'marked');
        const slotRole = type === 'object' ? object : marked;
        const declaration = type === 'verb' ? values(frame, 'verb') : type === 'relation' ? values(marked, 'marker')
          : type === 'wrapper' ? values(object, 'wrapper') : type === 'wrapper_relation' ? values(object, 'wrapper_marker')
            : type === 'word' ? values(slot, 'word') : [];
        const index = slotRole?.id === a(mapping, 'first') ? 0 : slotRole?.id === a(mapping, 'second') ? 1 : -1;
        return {
          optional: a(slot, 'optional') === 'true',
          match: item => type === 'object' || type === 'marked'
            ? index >= 0 && a(item, 'kind') === 'literal' && a(item, 'region') === roles[index]
            : words(item, declaration),
        };
      });
      return proof.exactPorts && proof.ownsGoal && proof.scan === scan?.id
        && a(app, 'obligation') === obligation?.id && a(app, 'operation') === a(goal, 'mode')
        && roles.length === prefixRoles.length && roles.every(id => prefixRoles.includes(id))
        && same(roles, [a(goal, 'source_first'), ...values(goal, 'source_second')])
        && values(form, 'frame').includes(frame?.id) && a(frame, 'mapping') === mapping?.id
        && a(mapping, 'operation') === row.expected?.operation && matched
        && proof.rechecks.some(recheck => recheck.id === seal?.id && recheck.exact);
    });
    const suffixExact = all('sem.source_answer_form').some(form => {
      if (a(form, 'mode') && a(form, 'mode') !== target?.mode) return false;
      return matchSequence(values(form, 'slot').map(id => circuit.get(id)), suffix, slot => {
        const domain = a(slot, 'domain');
        const key = a(slot, 'key');
        let allowed = [];
        let optional = false;
        if (domain === 'policy') {
          allowed = values(ref(answerPolicy, key), 'member');
        } else if (domain === 'kind') {
          allowed = values(kind, key);
          optional = a(slot, 'kind_optional') === 'true' && !allowed.length;
        } else if (domain === 'marker') {
          allowed = values(ref(answerPolicy, 'markers'), 'member').filter(value => values(kind, 'marker').includes(value));
        } else if (domain === 'terminal') {
          const terminal = ref(slot, 'terminal');
          allowed = values(terminal, 'word');
          optional = a(terminal, 'optional') === 'true';
        }
        return { optional, match: item => words(item, allowed) };
      });
    });
    return {
      id: scope.id, scan: scan?.id, seal: seal?.id, obligation: obligation?.id, kind: kind?.id,
      mode: a(kind, 'mode'), unit: a(kind, 'unit'), separator: separator?.id,
      applications: targetIds, scopeExact, contentExact, suffixExact,
      exact: Boolean(scopeExact && contentExact && suffixExact),
    };
  });
  return { target, scopes };
}

export function inspectSourceProjection(circuit, content, { a, values, goal, step, exactResult, delivered, renderReceipt, chat }) {
  const ref = (wire, key) => circuit.get(a(wire, key));
  const all = type => circuit.byType(type);
  const equalSet = (left, right) => left.length === right.length && new Set(left).size === left.length
    && new Set(right).size === right.length && left.every(value => right.includes(value));
  const render = ref(renderReceipt, 'activation');
  const proofs = all('exec.receipt');
  const plans = all('plan.answer_projection');
  const projections = all('tool.answer_projection_result').map(result => {
    const invocation = ref(result, 'invocation');
    const profile = ref(invocation, 'profile');
    const source = ref(result, 'source');
    const binding = plans.find(plan => {
      const scope = content.scopes.find(scope => scope.exact && scope.id === a(plan, 'scope'));
      const capability = all('plan.answer_capability').find(item =>
        a(item, 'profile') === profile?.id && values(item, 'kind').includes(scope?.kind));
      return scope && capability && a(plan, 'step') === step?.id && a(step, 'goal') === goal?.id
        && a(plan, 'obligation') === scope.obligation && a(source, 'step') === step?.id
        && a(plan, 'source') === source?.id && a(plan, 'profile') === profile?.id
        && a(plan, 'value') === a(source, 'value');
    });
    const scope = content.scopes.find(scope => scope.id === a(binding, 'scope'));
    const receipt = proofs.find(wire => a(wire, 'scope') === 'effect_verification'
      && a(wire, 'operation') === 'tool.verify_answer_projection' && a(wire, 'activation') === invocation?.id
      && equalSet(values(wire, 'writes'), [result.id]));
    const exactKind = scope && a(invocation, 'mode') === scope.mode
      && (scope.mode === 'exact' ? equalSet(values(invocation, 'unit'), [scope.unit]) && a(invocation, 'count') === '1'
        : !a(invocation, 'unit') && !a(invocation, 'count'));
    const authority = all('ground.answer_projection_authority').find(wire => a(wire, 'projection') === binding?.id
      && a(wire, 'turn') === a(goal, 'source') && a(wire, 'kind') === scope?.kind);
    const exact = Boolean(binding && authority && exactKind && receipt && source?.id === exactResult?.id
      && invocation?.type === 'tool.verify_answer_projection' && a(invocation, 'source') === source?.id
      && a(profile, 'source_type') === 'tool.text_result'
      && equalSet(values(invocation, 'input'), [source.id, profile.id]));
    const output = a(result, 'value');
    const status = a(result, 'status');
    const renderBound = render?.type === 'cnl.render'
      && [result.id, source?.id].every(id => values(render, 'input').includes(id))
      && proofs.some(wire => a(wire, 'scope') === 'result_to_reply' && values(wire, 'writes').includes(render.id));
    return {
      id: result.id, invocation: invocation?.id, scope: scope?.id, binding: binding?.id, receipt: receipt?.id,
      status, output, authority: authority?.id, exact,
      delivered: Boolean(exact && status === 'verified' && output === a(exactResult, 'value')
        && a(chat, 'text') === output && delivered.has(source?.id) && renderBound),
      mismatch: Boolean(exact && status === 'mismatch' && output === undefined && !delivered.has(source?.id)
        && !a(chat, 'text')?.includes(a(exactResult, 'value'))),
    };
  });
  return { projections,
    verifiedDelivery: projections.length === 1 && projections[0].delivered,
    verifiedMismatch: projections.length === 1 && projections[0].mismatch,
  };
}
