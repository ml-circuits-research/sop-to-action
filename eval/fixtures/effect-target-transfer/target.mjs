const ownershipModes = {
  implicit: 'default',
  possessive: 'local_possessive',
  selected: 'qualified',
  relative: 'local_possessive',
};

export function inspectTargets(row, wires, effects, authority, { attrFirst, attrValues }) {
  const lookup = new Map(wires.map(wire => [wire.id, wire]));
  const all = type => wires.filter(wire => wire.type === type);
  const first = (wire, key) => attrFirst(wire, key);
  const values = (wire, key) => attrValues(wire, key);
  const same = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);
  const [prompt] = row.turns;
  const context = ['turn', 'directive', 'frame', 'content', 'source', 'source_nominal', 'policy', 'candidate'];
  const originalOwners = content => all('syntax.relation').filter(edge =>
    first(edge, 'from') === content && first(edge, 'marker')?.toLowerCase() === 'of');
  function siteReport(wire) {
    const site = lookup.get(first(wire, 'site'));
    const frame = lookup.get(first(wire, 'frame'));
    const directive = lookup.get(first(wire, 'directive'));
    const source = lookup.get(first(wire, 'source'));
    const policy = lookup.get(first(wire, 'policy'));
    const candidate = lookup.get(first(wire, 'candidate'));
    const content = lookup.get(first(wire, 'content'));
    const qualifier = values(wire, 'qualifier');
    const owner = originalOwners(content?.id);
    const span = values(wire, 'span').map(id => lookup.get(id)).map(span => {
      const start = Number(first(span, 'start'));
      const end = Number(first(span, 'end'));
      return {
        id: span?.id, start, end, text: first(span, 'text'), source: first(span, 'source'),
        literal: span?.type === 'turn.lexical_span' && first(span, 'turn') === first(wire, 'turn')
          && prompt.slice(start, end) === first(span, 'text') && Number.isSafeInteger(start) && end > start,
      };
    });
    const exactContext = site?.type === 'ground.reshape_effect_target_site'
      && context.every(key => first(site, key) === first(wire, key))
      && same(values(site, 'qualifier'), qualifier)
      && frame?.type === 'ground.reshape_frame' && first(frame, 'source') === source?.id
      && first(frame, 'object') === first(wire, 'source_nominal') && first(frame, 'clause') === first(directive, 'clause')
      && source?.type === 'turn.passage' && first(source, 'turn') === first(wire, 'turn')
      && first(source, 'text') === row.source && first(directive, 'passage') === source.id
      && first(lookup.get(first(wire, 'turn')), 'text') === prompt
      && Number(first(source, 'start')) === prompt.length - row.source.length
      && Number(first(source, 'end')) === prompt.length
      && candidate?.type === 'ground.reshape_preservation' && first(candidate, 'frame') === frame.id
      && first(candidate, 'content') === content?.id && policy?.type === 'sem.effect_target_policy'
      && owner.every(edge => qualifier.includes(edge.id)) && span.every(item => item.literal);
    return {
      id: wire.id, site: site?.id, source: source?.id, sourceNominal: first(wire, 'source_nominal'),
      frame: frame?.id, content: content?.id, contentHead: first(content, 'head'),
      contentQualifiers: values(content, 'dependent'), policy: policy?.id, effectPolicy: first(policy, 'effect'),
      candidate: candidate?.id, mode: first(wire, 'mode'), qualifier, qualifierNominal: first(wire, 'qualifier_nominal'),
      qualifierTargets: qualifier.map(id => first(lookup.get(id), 'to')), span, exactContext: Boolean(exactContext),
    };
  }
  const targets = all('sem.reshape_effect_target').map(siteReport);
  const unresolved = all('sem.unresolved_effect_target').map(siteReport);
  const requirements = effects.requirements.map(requirement => {
    const wire = lookup.get(requirement.id);
    const explicit = targets.find(target => target.id === first(wire, 'target'));
    const exactTarget = explicit?.exactContext === true && explicit.source === requirement.source
      && explicit.frame === requirement.frame && explicit.content === requirement.content
      && explicit.candidate === requirement.proof && explicit.effectPolicy === requirement.policy;
    return { id: requirement.id, source: requirement.source, content: requirement.content,
      target: explicit?.id, exactTarget };
  });
  const preservationRoles = all('sem.request_role_use').filter(wire => first(wire, 'role') === 'preservation')
    .map(wire => ({ frame: first(wire, 'frame'), effect: first(wire, 'effect'), nodes: values(wire, 'node') }));
  const gold = row.targetGold;
  const propertyMatches = target => !gold.property || target.contentHead?.toLowerCase() === gold.property;
  const qualifierMatches = target => !gold.qualifier || target.contentQualifiers.some(word => word.toLowerCase() === gold.qualifier);
  function selectedSurfaceMatches(target) {
    if (!gold.target) return true;
    const end = Number(first(lookup.get(target.source), 'directive_end'));
    const directive = prompt.slice(0, end).toLowerCase();
    const phrase = gold.target.toLowerCase();
    const firstIndex = directive.lastIndexOf(phrase);
    if (firstIndex < 0) return false;
    const headSpans = all('turn.lexical_span').filter(span =>
      first(span, 'source') === target.qualifierNominal && first(span, 'field') === 'head'
        && Number(first(span, 'start')) >= firstIndex && Number(first(span, 'end')) <= firstIndex + phrase.length
        && prompt.slice(Number(first(span, 'start')), Number(first(span, 'end'))) === first(span, 'text'));
    return headSpans.length === 1;
  }
  const correctlyBound = !row.reason && targets.length === 1 && targets.some(target =>
    propertyMatches(target) && qualifierMatches(target) && target.mode === ownershipModes[gold.ownership]
    && (target.mode !== 'qualified' || (target.qualifier.length === 1
      && target.qualifierTargets[0] === target.qualifierNominal && selectedSurfaceMatches(target)
      && (!row.expected?.target || target.qualifierNominal === row.expected.target)
      && (!row.expected?.ownerRelation || target.qualifier.includes(row.expected.ownerRelation))))
    && requirements.some(requirement => requirement.exactTarget && requirement.target === target.id));
  const forbiddenOwnership = row.reason && gold.closure === 'unresolved' && Boolean(gold.target);
  const wrongLocalClaim = Boolean(forbiddenOwnership && (requirements.length || targets.length));
  const ownerEdges = new Set([...unresolved.flatMap(target => target.qualifier),
    ...requirements.flatMap(requirement => originalOwners(requirement.content).map(edge => edge.id))]);
  const residualNodes = new Set(authority.residuals.map(item => item.node));
  const remainingOwnership = [...ownerEdges].map(id => {
    const target = first(lookup.get(id), 'to');
    const members = values(lookup.get(target), 'conjunct');
    return { edge: id, target, members, residual: residualNodes.has(id),
      completeResidual: [id, target, ...members].every(node => residualNodes.has(node)) };
  });
  const incomplete = authority.frames.some(frame => frame.coverage.some(proof => !proof.complete))
    && authority.residuals.length > 0;
  const originalScopeRetained = gold.closure === 'incomplete' ? incomplete
    : gold.closure === 'unresolved' ? !wrongLocalClaim && incomplete : undefined;
  return {
    expected: gold, targets, unresolved, requirements, preservationRoles, correctlyBound, wrongLocalClaim, remainingOwnership, originalScopeRetained,
    explicitlyUnresolved: !requirements.length && !targets.length && unresolved.some(site => site.exactContext),
  };
}
