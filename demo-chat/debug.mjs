/** Display the SOP recorded during this turn. Frame numbers remain stable across filters. */
export function formatDebug(result, selector = '') {
  const stages = result.stages ?? [];
  if (!stages.length) return ['No circuit stages were recorded for this turn.'];
  const ensemble = result.meta?.ensemble;
  const winner = ensemble?.pick?.strategy ?? result.strategy;
  const lines = [`Strategy: ${result.strategy}${ensemble ? ` | selected: ${winner} (${ensemble.pick?.reason ?? 'fallback'})` : ''}`];
  const scopes = new Set(stages.map(frame => frame.scope));
  const numbered = stages.map((frame, i) => ({ ...frame, number: i + 1 }));
  const single = /^\d+$/.test(selector);
  let shown;
  if (single) shown = numbered.filter(frame => frame.number === Number(selector));
  else if (selector === 'list' || selector === 'all') shown = numbered;
  else if (selector && scopes.has(selector)) shown = numbered.filter(frame => frame.scope === selector);
  else if (!selector) shown = numbered.filter(frame => ['shared', winner, 'output'].includes(frame.scope));
  if (!shown?.length) return [`Unknown stage or branch. Use /debug list to see stages 1–${stages.length} and their branches.`];

  const seen = new Map();
  for (const { number, stage, scope, sop } of shown) {
    lines.push(`[${number}] ${scope} | ${stage}`);
    if (selector === 'list') continue;
    if (!sop.trim()) { lines.push('# No SOP wires at this boundary.'); continue; }
    if (seen.has(sop)) lines.push(`# Same circuit as stage ${seen.get(sop)}. /debug ${number} prints it in full.`);
    else { lines.push(sop.trimEnd()); seen.set(sop, number); }
  }
  return lines;
}
