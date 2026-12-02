import { attrValues, formatSop } from '../src/core/sop.mjs';

const colors = [109, 151, 110, 144, 108, 139, 146, 152];
const descriptions = {
  admission: 'English input and syntax from the external reader',
  syntax_to_semantics: 'Locate referring expressions and test their possible antecedents',
  syntax_to_plan: 'Ground the requested operation and its inputs',
  plan_refinement: 'Choose a method and refine the goal into steps',
  plan_to_tool: 'Compile bound plan steps into tool activations',
  tool_execution: 'Execute ready tools and publish typed results',
  result_to_reply: 'Join the requested results and select a controlled-language template',
  realization: 'Render the final reply',
  session_export: 'Keep the delivered text and its evidence for the next turn',
};

function referringEvidence(circuit) {
  if (!circuit) return '';
  const ids = new Set();
  for (const mention of circuit.byType('sem.mention')) {
    for (const span of attrValues(mention, 'span')) ids.add(span);
  }
  for (const candidate of circuit.byType('sem.reference_candidate')) {
    for (const slot of ['antecedent_span', 'evidence']) {
      for (const id of attrValues(candidate, slot)) ids.add(id);
    }
  }
  for (const target of circuit.byType('sem.artifact_target')) {
    for (const span of attrValues(target, 'span')) ids.add(span);
  }
  for (const candidate of circuit.byType('sem.artifact_candidate')) {
    for (const artifact of attrValues(candidate, 'artifact')) ids.add(artifact);
  }
  const wires = [...ids].map(id => circuit.get(id)).filter(Boolean);
  return wires.length ? '\nSource and discourse evidence\n' + formatSop(wires) : '';
}

export function formatDebug(turn, { color = false, full = false } = {}) {
  if (!turn) return 'Submit a message first. /debug inspects the latest completed turn.';
  const header = (text, i) => color ? `\x1b[38;5;${colors[i % colors.length]}m${text}\x1b[0m` : text;
  const sections = [header('Admission — ' + descriptions.admission, 0) +
    `\nReader: ${turn.meta.reader} · ${turn.meta.nluStatus} · ${turn.meta.candidates} candidate(s)\n${turn.syntax || '(empty circuit)'}`];
  for (const [i, stage] of turn.stages.entries()) {
    const fired = stage.waves.flatMap(wave => wave.firings);
    const rules = [...new Set(fired.flatMap(firing => (firing.evidence ?? []).map(match => match.rule)))];
    const operations = [...new Set(fired.map(firing => firing.type))];
    const provenance = rules.length ? 'Applied rules: ' + rules.join(', ') : 'Fired operations: ' + (operations.join(', ') || '(none)');
    const inputs = full ? '\nInput circuit\n' + stage.input + '\nOutput circuit' : '';
    const evidence = !full && stage.name === 'syntax_to_semantics' ? referringEvidence(turn.circuit) : '';
    sections.push(header(stage.name + ' — ' + (descriptions[stage.name] || stage.interface), i + 1) +
      `\nProgram: ${(stage.worlds ?? [stage.world]).map(path => 'knowledge/stages/' + path).join(', ')}\nDefaults: knowledge/preferences/${stage.preferences}\n${provenance}${inputs}\n${stage.status} · ${stage.outputCount} output wire(s)\n${stage.output || '(no output wires)'}${evidence}`);
  }
  return 'Latest completed input: ' + turn.text + '\n\n' + sections.join('\n\n');
}
