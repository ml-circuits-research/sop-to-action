import { createHash } from 'node:crypto';
import { attrFirst, attrValues, formatWire, parseSop } from '../src/core/sop.mjs';

const PHASE_LABELS = new Map([
  ['NLU input to the planner', 'Read the input'],
  ['bound syntax and memory', 'Bind words and session context'],
  ['strategy input', 'Start the selected reasoning strategy'],
  ['grounded reasoning circuit', 'Ground the request'],
  ['member output', 'Finish the selected strategy'],
  ['member failed', 'The reasoning strategy stopped with an error'],
  ['selected final circuit', 'Finalize the selected reply'],
]);

const OPERATION_LABELS = new Map([
  ['lex.bind', 'Bind words and session context'],
  ['memory.recall_context', 'Recall relevant context'],
  ['interpret.emit_claims', 'Identify claims in the input'],
  ['interpret.emit_question', 'Identify the question'],
  ['interpret.resolve_clauses', 'Resolve the question and its subject'],
  ['interpret.mark_assimilated', 'Finish grounding the input'],
  ['interpret.intent', 'Identify what the user wants'],
  ['goal.synthesize', 'Set the goal'],
  ['plan.resolve_constraints', 'Apply response instructions'],
  ['plan.refine_next', 'Choose tools for the plan'],
  ['plan.emit_step', 'Add a step to the plan'],
  ['plan.finalize_initial', 'Finish the initial plan'],
  ['plan.execute_next_step', 'Run the next plan step'],
  ['plan.mark_replan_done', 'Finish revising the plan'],
  ['meta.replan', 'Revise the plan'],
  ['intent.dispatch', 'Run the planned tools'],
  ['text.proofread', 'Proofread the text'],
  ['text.spell_check', 'Check spelling'],
  ['text.grammar_check', 'Check grammar'],
  ['text.lm_rank_edits', 'Choose the most suitable edits'],
  ['text.extract', 'Extract the requested material'],
  ['text.extract_items', 'Find the requested items'],
  ['text.summarize', 'Summarize the text'],
  ['text.rewrite', 'Rewrite the text'],
  ['text.outline', 'Outline the text'],
  ['text.compose', 'Compose the story'],
  ['utility.solve', 'Check calculations and factual questions'],
  ['query.solve', 'Look up the requested facts'],
  ['solve.definition', 'Look up the definition'],
  ['solve.honest_unknown', 'Record what could not be verified'],
  ['solve.abstain', 'Record why an answer is unavailable'],
  ['solve.deduce', 'Draw conclusions from the evidence'],
  ['solve.abduce', 'Find a possible explanation'],
  ['solve.compare', 'Compare the subjects'],
  ['solve.hypothetical', 'Evaluate the hypothetical situation'],
  ['solve.open_chat', 'Respond to the conversational remark'],
  ['memory.consolidate', 'Record what the user shared'],
  ['memory.confirm_last', 'Check the previous answer'],
  ['memory.bridge', 'Connect related facts from memory'],
  ['episodic.qud', 'Resolve references to earlier turns'],
  ['episodic.teach', 'Check for facts taught in this turn'],
  ['horn.closure', 'Apply known rules to the facts'],
  ['horn.goal_regression', 'Work backward from the goal'],
  ['beam.refine', 'Compare candidate conclusions'],
  ['transform.summarize', 'Summarize the conversation'],
  ['transform.compose', 'Connect the findings'],
  ['compare.explain', 'Explain what can be compared'],
  ['knowledge.introspect', 'List topics in the catalog'],
  ['knowledge.random_fact', 'Pick a verified fact'],
  ['session.capabilities', 'Describe what the assistant can do'],
  ['session.recall_request', 'Recall the previous request'],
  ['session.set_topic', 'Change the subject'],
  ['internet.search', 'Look up sources on the web'],
  ['explore.serendipity', 'Find related facts'],
  ['chat.reply', 'Write the reply'],
]);

const PHASE_COLORS = {
  reader: '\x1b[38;5;110m',
  binding: '\x1b[38;5;109m',
  intent: '\x1b[38;5;139m',
  planning: '\x1b[38;5;179m',
  reasoning: '\x1b[38;5;146m',
  reply: '\x1b[38;5;114m',
  final: '\x1b[38;5;114m',
};
const ANSI_RESET = '\x1b[0m';

const ROUTE_LABELS = {
  reader: 'Read the input',
  binding: 'Bind words and context',
  intent: 'Interpret the request',
  planning: 'Build or revise the plan',
  reasoning: 'Reason and run tools',
  reply: 'Write the reply',
  final: 'Finalize the selected reply',
};

function phaseGroup(stage) {
  if (stage.startsWith('NLU ')) return 'reader';
  if (stage.startsWith('syntax_to_request')) return 'intent';
  if (/^(request_to_plan|plan_to_invocation) /.test(stage)) return 'planning';
  if (stage.startsWith('result_to_reply')) return 'reply';
  if (stage === 'bound syntax and memory' || stage.includes(' lex.bind')) return 'binding';
  if (stage.includes(' interpret.')) return 'intent';
  if (stage.includes(' goal.') || stage.includes(' plan.') || stage.includes(' meta.replan')) return 'planning';
  if (stage.includes(' chat.reply')) return 'reply';
  if (stage === 'selected final circuit') return 'final';
  return 'reasoning';
}

function tint(text, group, color) {
  return color ? `${PHASE_COLORS[group]}${text}${ANSI_RESET}` : text;
}

function selectedRoute(stages) {
  const groups = new Map();
  for (const { stage } of stages) {
    const group = phaseGroup(stage);
    if (!groups.has(group)) groups.set(group, new Set());
    // A before frame is recorded when an operation is called, including calls
    // that leave the circuit unchanged. Planned names alone aren't evidence.
    const [boundary, operation] = stage.split(' ');
    if (boundary === 'before' && operation) groups.get(group).add(operation);
  }
  return groups;
}

function formatRoute(groups, color) {
  return [...groups].map(([group, operations]) => {
    const tools = operations.size ? ` (${[...operations].join(', ')})` : '';
    return tint(`- ${ROUTE_LABELS[group]}${tools}`, group, color);
  });
}

function phaseComment(stage, scope, reader) {
  if (scope === 'wire' && stage.includes(' wave ')) return 'Source: patch recorded by the wire scheduler.';
  if (scope === 'wire' && / (?:input|output) \(/.test(stage)) return 'Source: typed stage boundary.';
  if (stage === 'NLU input to the planner') {
    return `Source: ${reader ? `${reader} reader` : 'language reader'}. These syntax wires are passed to planning.`;
  }
  if (stage === 'bound syntax and memory') {
    return 'Source: shared binding. Connects words, entities, and session context before planning.';
  }
  if (stage === 'strategy input') return `Source: ${scope}. Starts with the circuit prepared by the shared pipeline.`;
  if (stage === 'grounded reasoning circuit') return `Source: ${scope}. Connects the request to evidence and tool findings.`;
  if (stage === 'selected final circuit') return 'Source: final circuit used for the answer in chat.';
  const [boundary, operation] = stage.split(' ');
  if (boundary === 'before' || boundary === 'after') {
    const source = scope === 'shared' ? 'shared pipeline' : scope;
    return `Source: ${source}. Recorded ${boundary} ${operation}.`;
  }
  return `Source: ${scope}. Recorded at the end of this strategy's run.`;
}

function phaseName(stage) {
  const label = PHASE_LABELS.get(stage);
  if (label) return label;
  const [boundary, op] = stage.split(' ');
  if (boundary !== 'before' && boundary !== 'after') return stage;
  const action = OPERATION_LABELS.get(op) || `Run ${op.replaceAll('.', ' ').replaceAll('_', ' ')}`;
  return boundary === 'before' ? `Prepare to ${action[0].toLowerCase()}${action.slice(1)}` : action;
}

const LARGE_WORLD_BYTES = 1024;
const WORLD_FIELDS = new Map([['fact.snapshot', 'rows'], ['wire.text_rules', 'sop']]);

function wireSnapshot(sop) {
  return new Map(parseSop(sop).map((wire) => [wire.id, { wire, exact: formatWire(wire) }]));
}

function formatChange(sign, { wire, exact }, snapshot, summarizeWorlds) {
  const field = summarizeWorlds && WORLD_FIELDS.get(wire.type);
  const payloads = field ? attrValues(wire, field) : [];
  const sizes = payloads.map((payload) => Buffer.byteLength(payload, 'utf8'));
  if (sizes.reduce((sum, size) => sum + size, 0) < LARGE_WORLD_BYTES) return [`${sign} ${exact}`];

  const projectionId = attrFirst(wire, 'projection');
  const worlds = attrValues(wire, 'world');
  const sources = wire.type === 'fact.snapshot'
    ? (worlds.length ? worlds : attrValues(snapshot.get(projectionId)?.wire, 'world'))
    : ['knowledge/rules/plan/text-corrections.sop'];
  const revisions = attrValues(wire, 'revision');
  return payloads.map((payload, index) => {
    const source = sources[index] ?? `@${projectionId}`;
    const revision = revisions[index];
    const digest = createHash('sha256').update(payload, 'utf8').digest('hex');
    const count = payload.split('\n').filter(Boolean).length;
    return `# ${sign} @${wire.id} ${wire.type} (immutable input) source=${JSON.stringify(source)}`
      + ` | ${field} SHA-256=${digest} | ${sizes[index]} UTF-8 bytes | ${count} embedded wires`
      + (revision ? ` | source SHA-256=${revision}` : '');
  });
}

function wireChanges(previous, next, summarizeWorlds) {
  const removed = [...previous].filter(([id, entry]) => next.get(id)?.exact !== entry.exact);
  const added = [...next].filter(([id, entry]) => previous.get(id)?.exact !== entry.exact);
  return [
    ...removed.flatMap(([, entry]) => formatChange('-', entry, previous, summarizeWorlds)),
    ...added.flatMap(([, entry]) => formatChange('+', entry, next, summarizeWorlds)),
  ];
}

function formatSelectedPath(stages, winner, { reader, color, summarizeWorlds }) {
  const lines = ['# SOP wire changes (+ added, - removed). Use /debug full for complete circuits.'];
  if (summarizeWorlds) lines.push('# Large immutable input worlds are summarized. Use /debug full or /debug list and /debug <number> to expand.');
  let previous = new Map();
  let lastSop = '';
  let lastHeading = '';
  for (const { stage, scope, sop } of stages) {
    // The merged input is the parser's actual handoff to planning. Standalone
    // sentence frames have their own IDs and remain inspectable via /debug list.
    if (stage.startsWith('NLU sentence ')) continue;
    if (stage === 'strategy input' && scope === 'ensemble' && winner !== scope && sop === lastSop) continue;
    const heading = phaseName(stage);
    const boundary = PHASE_LABELS.has(stage);
    if (sop === lastSop && !boundary) continue;

    let next;
    try {
      next = sop === lastSop ? previous : wireSnapshot(sop);
    } catch {
      lines.push('', heading, '# The recorded SOP at this boundary could not be read as wires.');
      continue;
    }
    const changes = wireChanges(previous, next, summarizeWorlds);
    if (changes.length || (boundary && stage !== 'member output')) {
      const paint = (line) => tint(line, phaseGroup(stage), color);
      if (heading !== lastHeading) lines.push('', paint(heading), paint(`# ${phaseComment(stage, scope, reader)}`));
      lines.push(...changes.map(paint));
      lastHeading = heading;
    }
    previous = next;
    lastSop = sop;
  }
  return lines;
}

/** Show changes on the selected path or the original numbered circuit snapshots. */
export function formatDebug(result, selector = '', { rawInput = result.text ?? result.nlu?.text, color = false } = {}) {
  const intro = rawInput === undefined ? [] : [
    `Last chat input: ${rawInput}`,
    '# Slash commands do not replace the last chat answer or its trace. /reset and /seed <n> clear both.',
  ];
  if (rawInput !== undefined && result.text !== undefined && rawInput !== result.text) {
    intro.push(`# The reader received the spell-checked input: ${result.text}`);
  }
  const stages = result.stages ?? [];
  if (!stages.length) return [...intro, 'No circuit stages were recorded for this turn.'];
  const ensemble = result.meta?.ensemble;
  const winner = ensemble?.pick?.strategy ?? result.strategy;
  const selectedScopes = new Set(['shared', result.strategy, winner, 'output']);
  if (!selector || selector === 'short') {
    const selected = stages.filter(frame => selectedScopes.has(frame.scope));
    const route = selectedRoute(selected);
    const lines = [...intro, ensemble?.pick
      ? `Selected strategy: ${winner} (from the ensemble).` : `Strategy: ${winner}.`];
    if (result.meta?.wireStages) {
      lines.push('', `Wire execution: ${result.meta.status}`, 'Route through this turn');
      for (const stage of result.meta.wireStages) {
        lines.push(`- ${stage.name} [${stage.inputSchema} → ${stage.outputSchema}] (${[stage.ruleWorld, ...stage.companionRuleWorlds || []].join(', ')})`);
        if (stage.program) lines.push(`  Program SHA-256: ${stage.program.fingerprint}`);
        for (const wave of stage.waves) {
          const invocations = wave.firings.map((firing) => {
            const rules = Array.isArray(firing.evidence) ? firing.evidence.map((entry) => entry.rule).join(', ') : '';
            return `@${firing.id} ${firing.type}${rules ? ` {${rules}}` : ''}`;
          });
          lines.push(`  Wave ${wave.number}: ${invocations.join('; ') || 'observed unresolved dependencies'}`);
        }
        if (stage.status !== 'quiescent') lines.push(`  Status: ${stage.status}`);
      }
    } else if (selector === 'short' || route.size > 1) {
      lines.push('', 'Route through this turn', ...formatRoute(route, color));
    }
    if (!selector) {
      lines.push('', ...formatSelectedPath(selected, winner, { reader: result.nlu?.engine, color, summarizeWorlds: result.meta?.engine === 'wire' }));
    }
    return lines;
  }

  const lines = [...intro, `Strategy: ${result.strategy}${ensemble ? ` | selected: ${winner} (${ensemble.pick?.reason ?? 'fallback'})` : ''}`];
  const numbered = stages.map((frame, i) => ({ ...frame, number: i + 1 }));
  let shown;
  if (/^\d+$/.test(selector)) shown = numbered.filter(frame => frame.number === Number(selector));
  else if (selector === 'list' || selector === 'all') shown = numbered;
  else if (selector === 'full') shown = numbered.filter(frame => selectedScopes.has(frame.scope));
  else shown = numbered.filter(frame => frame.scope === selector);
  if (!shown.length) return [...intro, `Unknown stage or branch. Use /debug list to see stages 1–${stages.length} and their branches.`];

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
