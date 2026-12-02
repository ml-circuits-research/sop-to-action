const colors = [109, 110, 144, 108, 139, 146, 152];
const descriptions = {
  admission: 'English input and syntax from the external reader',
  syntax_to_plan: 'Bind the question to a typed goal',
  plan_refinement: 'Choose a method and refine the goal into steps',
  plan_to_tool: 'Bind plan steps to tool invocations',
  tool_execution: 'Execute ready lookups and attach their source records',
  result_to_reply: 'Join the requested results and select a controlled-language template',
  realization: 'Render the final reply',
};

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
    sections.push(header(stage.name + ' — ' + (descriptions[stage.name] || stage.interface), i + 1) +
      `\nProgram: knowledge/stages/${stage.world}\nDefaults: knowledge/preferences/${stage.preferences}\n${provenance}${inputs}\n${stage.status} · ${stage.outputCount} output wire(s)\n${stage.output || '(no output wires)'}`);
  }
  return 'Latest completed input: ' + turn.text + '\n\n' + sections.join('\n\n');
}
