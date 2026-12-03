import { formatSop, parseSop, readVal } from '../src/core/sop.mjs';

const colors = [109, 151, 110, 144, 108, 139, 146, 152];
const descriptions = {
  admission: 'English input and syntax from the external reader',
  source_analysis: 'Scan original source regions and keep quoted values opaque before semantic interpretation',
  syntax_to_semantics: 'Align source constituents, bind candidate argument roles and verify references',
  expression_analysis: 'Parse exact operand intervals and independently recheck declared source layouts',
  expression_validation: 'Seal native source snapshots and verify expression coverage and binding powers',
  syntax_to_plan: 'Resolve source-owned roles, check remaining obligations and build a complete goal',
  plan_refinement: 'Choose a method and refine the goal into steps',
  plan_to_tool: 'Compile bound plan steps into tool activations',
  tool_execution: 'Execute ready tools and publish typed results',
  effect_verification: 'Check transformation maps and requested answer shapes before selecting a reply',
  result_to_reply: 'Join the requested results and select a controlled-language template',
  realization: 'Render the final reply',
  session_export: 'Keep the delivered text and its evidence for the next turn',
};

// Follow the same references printed in the stage output, including semantic
// proofs created internally by a later stage. A new evidence slot needs no UI code.
function semanticEvidence(circuit, output, shown) {
  if (!circuit || !output) return '';
  const roots = parseSop(output);
  const printed = new Set(roots.map(wire => wire.id));
  const visited = new Set();
  const evidence = [];
  function follow(wire) {
    if (visited.has(wire.id)) return;
    visited.add(wire.id);
    for (const token of Object.values(wire.attrs).flat()) {
      const value = readVal(token);
      if (value.kind !== 'ref') continue;
      const target = circuit.get(value.v);
      if (!target) continue;
      const semantic = target.type.startsWith('sem.');
      if (!semantic && !wire.type.startsWith('sem.')) continue;
      if (!printed.has(target.id) && !shown.has(target.id)) evidence.push(target);
      shown.add(target.id);
      if (semantic) follow(target);
    }
  }
  for (const wire of roots) follow(wire);
  for (const id of printed) shown.add(id);
  return evidence.length ? '\nSemantic evidence referenced by this output\n' + formatSop(evidence) : '';
}

export function formatDebug(turn, { color = false, full = false } = {}) {
  if (!turn) return 'Submit a message first. /debug inspects the latest completed turn.';
  const header = (text, i) => color ? `\x1b[38;5;${colors[i % colors.length]}m${text}\x1b[0m` : text;
  const sections = [header('Admission — ' + descriptions.admission, 0) +
    `\nReader: ${turn.meta.reader} · ${turn.meta.nluStatus} · ${turn.meta.candidates} candidate(s)\n${turn.syntax || '(empty circuit)'}`];
  const shownEvidence = new Set();
  for (const [i, stage] of turn.stages.entries()) {
    const fired = stage.waves.flatMap(wave => wave.firings);
    const rules = [...new Set(fired.flatMap(firing => (firing.evidence ?? []).map(match => match.rule)))];
    const operations = [...new Set(fired.map(firing => firing.type))];
    const provenance = rules.length ? 'Applied rules: ' + rules.join(', ') : 'Fired operations: ' + (operations.join(', ') || '(none)');
    const inputs = full ? '\nInput circuit\n' + stage.input + '\nOutput circuit' : '';
    const diagnostics = stage.diagnostics ? '\nInternal stage evidence\n' + stage.diagnostics : '';
    const evidence = !full
      ? semanticEvidence(turn.circuit, [stage.output, stage.diagnostics].filter(Boolean).join('\n'), shownEvidence) : '';
    const implementation = stage.library && stage.strategy
      ? `\nLibrary: ${stage.library} · Strategy: ${stage.strategy}` : '';
    sections.push(header(stage.name + ' — ' + (descriptions[stage.name] || stage.interface), i + 1) +
      `${implementation}\nProgram: ${(stage.worlds ?? [stage.world]).map(path => 'knowledge/stages/' + path).join(', ')}\nDefaults: knowledge/preferences/${stage.preferences}\n${provenance}${inputs}\n${stage.status} · ${stage.outputCount} output wire(s)\n${stage.output || '(no output wires)'}${diagnostics}${evidence}`);
  }
  return 'Latest completed input: ' + turn.text + '\n\n' + sections.join('\n\n');
}
