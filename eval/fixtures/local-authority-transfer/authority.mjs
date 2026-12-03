export function inspectAuthority(row, wires, { attrFirst, attrValues }) {
  const lookup = new Map(wires.map(wire => [wire.id, wire]));
  const all = type => wires.filter(wire => wire.type === type);
  const coordination = all('syntax.coordination').map(wire => wire.id);
  const [text] = row.turns;
  const start = text.length - row.source.length;
  const directives = all('sem.supplied_directive').map(wire => {
    const turn = lookup.get(attrFirst(wire, 'turn'));
    const passage = lookup.get(attrFirst(wire, 'passage'));
    const clause = lookup.get(attrFirst(wire, 'clause'));
    const verbSpan = lookup.get(attrFirst(wire, 'verb_span'));
    const from = Number(attrFirst(verbSpan, 'start'));
    const end = Number(attrFirst(verbSpan, 'end'));
    const pending = attrValues(wire, 'pending_coordination');
    const verb = attrFirst(verbSpan, 'text');
    const exact = turn?.type === 'turn.input' && attrFirst(turn, 'text') === text
      && passage?.type === 'turn.passage' && attrFirst(passage, 'turn') === turn.id
      && attrFirst(passage, 'boundary') === attrFirst(wire, 'envelope')
      && attrFirst(passage, 'boundary') === 'nlu.envelope.' + row.purpose
      && attrFirst(passage, 'text') === row.source && Number(attrFirst(passage, 'start')) === start
      && Number(attrFirst(passage, 'end')) === text.length
      && clause?.type === 'syntax.clause' && !attrFirst(clause, 'negation')
      && attrFirst(wire, 'verb') === row.verb && attrFirst(clause, 'verb')?.toLowerCase() === row.verb
      && verbSpan?.type === 'turn.lexical_span' && attrFirst(verbSpan, 'turn') === turn.id
      && attrFirst(verbSpan, 'source') === clause.id && attrFirst(verbSpan, 'field') === 'verb'
      && Number.isSafeInteger(from) && from >= 0 && end > from && end <= Number(attrFirst(passage, 'directive_end'))
      && text.slice(from, end) === verb && verb?.toLowerCase() === row.verb
      && pending.length === coordination.length && pending.every((ref, index) => ref === coordination[index]);
    const evidenceFor = type => all(type).filter(proof => attrFirst(proof, 'evidence') === wire.id).length;
    return {
      id: wire.id, clause: clause?.id, passage: passage?.id, verbSpan: { start: from, end, text: verb },
      pending, exact, reconstructed: evidenceFor('ground.supplied_directive_candidate'),
      closed: evidenceFor('ground.supplied_directive'),
    };
  });
  const frames = all('ground.reshape_frame').map(wire => {
    const coverage = all('sem.request_coverage').filter(proof => attrFirst(proof, 'frame') === wire.id);
    return {
      id: wire.id, passage: attrFirst(wire, 'source'), clause: attrFirst(wire, 'clause'),
      coverage: coverage.map(proof => ({ id: proof.id, complete: attrFirst(proof, 'complete') === 'true' })),
    };
  });
  const residuals = all('sem.request_residual').map(wire => ({
    proof: attrFirst(wire, 'coverage'), node: attrFirst(wire, 'node'),
    nodeType: lookup.get(attrFirst(wire, 'node'))?.type,
    frame: attrFirst(lookup.get(attrFirst(wire, 'coverage')), 'frame'),
  }));
  const projections = all('sem.directive_relation').map(wire => {
    const group = attrFirst(wire, 'group');
    const edge = attrFirst(wire, 'edge');
    return {
      id: wire.id, directive: attrFirst(wire, 'directive'), passage: attrFirst(wire, 'passage'),
      edge, group: group ?? null, from: attrFirst(wire, 'from'), to: attrFirst(wire, 'to'),
      members: attrValues(wire, 'member'),
      originalTarget: attrFirst(lookup.get(edge), 'to'),
      originalMembers: group ? attrValues(lookup.get(group), 'conjunct') : [],
      reconstructed: all('ground.directive_relation').filter(proof => attrFirst(proof, 'evidence') === wire.id).length,
    };
  });
  return {
    coordination, directives, frames, residuals, projections,
    exactLocal: directives.length === 1 && directives[0].exact,
    closedAuthority: directives.length === 1 && directives[0].exact && directives[0].pending.length === 0
      && directives[0].closed === 1,
  };
}
