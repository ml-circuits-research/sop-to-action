import { preservationIndicators } from '../../external/edit-preservation.mjs';
import { attrFirst, attrValues } from '../../../src/core/sop.mjs';

const normalized = (text) => text.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
const tokens = (text) => text.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? [];
const includes = (text, phrase) => {
  const escaped = normalized(phrase).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').test(normalized(text));
};

export function matchesIndependentEdit(test, text) {
  if (typeof text !== 'string' || normalized(text) === normalized(test.source)) return false;
  if (test.answers) return test.answers.includes(text);
  if (!test.required?.every((alternatives) => alternatives.some((p) => includes(text, p)))
    || !test.remove?.every((phrase) => !includes(text, phrase))) return false;
  if (test.operation === 'register') return test.professionalMarkers?.some((phrase) => includes(text, phrase)) ?? false;
  if (test.operation === 'concise') return tokens(text).length < tokens(test.source).length;
  return false;
}

export function applySpans(source, spans) {
  const result = [];
  let previousEnd = 0;
  for (const { start, end, original, replacement } of spans) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < previousEnd || end <= start
      || end > source.length || source.slice(start, end) !== original || typeof replacement !== 'string'
      || original === replacement) return null;
    result.push(source.slice(previousEnd, start), replacement);
    previousEnd = end;
  }
  return result.concat(source.slice(previousEnd)).join('');
}

function writtenBy(circuit, output, scope, operation) {
  if (!output) return false;
  return circuit.byType('exec.receipt').filter((wire) => attrFirst(wire, 'scope') === scope
    && attrFirst(wire, 'operation') === operation && attrValues(wire, 'writes').includes(output.id)).length === 1;
}

export function ownsPassage(source, prompt, passageText, start, end, allowExteriorSpace = false) {
  return typeof source === 'string' && typeof passageText === 'string'
    && Number.isSafeInteger(start) && Number.isSafeInteger(end)
    && start >= 0 && end > start && end <= prompt.length && prompt.slice(start, end) === passageText
    && (source === passageText || (allowExteriorSpace && source.trim() === passageText.trim()));
}

function inspect({ source, prompt }, { circuit, reply, meta: { status } }, allowExteriorSpace = false) {
  const goals = circuit.byType('plan.edit_goal');
  const tools = circuit.byType('tool.edit_result');
  const replyWire = circuit.byType('chat.reply').find((wire) => attrFirst(wire, 'text') === reply);
  const result = circuit.get(attrFirst(replyWire, 'source'));
  const step = circuit.get(attrFirst(result, 'plan'));
  const goal = circuit.get(attrFirst(step, 'goal'));
  const passages = circuit.byType('turn.passage');
  const passage = circuit.get(attrFirst(result, 'passage')) ?? (passages.length === 1 ? passages[0] : undefined);
  const passageText = attrFirst(passage, 'text');
  const boundInput = circuit.get(attrFirst(passage, 'turn'));
  const start = Number(attrFirst(passage, 'start')), end = Number(attrFirst(passage, 'end'));
  const sourceBound = passage?.type === 'turn.passage' && prompt === attrFirst(boundInput, 'text')
    && ownsPassage(source, prompt, passageText, start, end, allowExteriorSpace);
  const spanIds = attrValues(result, 'span');
  const spans = spanIds.map((id) => circuit.get(id));
  const ownsSpans = spans.every((span) => span?.type === 'tool.edit_span' && attrFirst(span, 'passage') === passage?.id
    && writtenBy(circuit, span, 'tool_execution', 'tool.edit_scan'));
  const applied = !sourceBound || !ownsSpans ? null : applySpans(passageText, spans.map((span) => ({
    start: Number(attrFirst(span, 'start')), end: Number(attrFirst(span, 'end')),
    original: attrFirst(span, 'original'), replacement: attrFirst(span, 'replacement'),
  })));
  const toolStatus = attrFirst(result, 'status');
  const coherent = Boolean(goals.length === 1 && tools.length === 1 && result?.type === 'tool.edit_result'
    && step?.type === 'plan.edit_step' && goal?.type === 'plan.edit_goal'
    && sourceBound && attrFirst(result, 'passage') === passage.id
    && [step, goal].every((wire) => attrFirst(wire, 'passage') === passage.id)
    && circuit.get(attrFirst(goal, 'source'))?.type === 'syntax.clause'
    && new Set(spanIds).size === spanIds.length && ownsSpans
    && writtenBy(circuit, result, 'tool_execution', 'tool.edit_apply')
    && writtenBy(circuit, replyWire, 'realization', 'cnl.render'));
  const editText = attrFirst(result, 'text');
  const visible = typeof editText === 'string' && (reply === editText
    || (status === 'edit_partial' && reply.endsWith('\n\n' + editText)));
  const preserved = coherent && applied !== null && applied === editText
    && (visible || toolStatus === 'unchanged');
  const meaningful = preserved && visible && spans.length > 0 && normalized(applied) !== normalized(source);
  return {
    status, toolStatus, requirement: attrFirst(goal, 'requirement'),
    sourceBound: Boolean(sourceBound), goalCount: goals.length, goalRequirement: attrFirst(goals[0], 'requirement'), toolCount: tools.length,
    activation: goals.length > 0 || tools.length > 0 || status.startsWith('edit_'),
    coherent, preserved,
    meaningful, revised: meaningful ? editText : undefined,
  };
}

export function evaluateEdit(test, turn) {
  const { operation, control } = test;
  const { revised, ...result } = inspect(test, turn);
  const { status, toolStatus, requirement, activation, coherent, preserved, meaningful } = result;
  const requested = operation === 'expand' ? 'expand_contractions'
    : operation === 'register' ? (/\bprofessional\b/iu.test(test.prompt.split(/[:\n]/u)[0]) ? 'professional_register' : 'formal_register')
    : null;
  const independentMatch = meaningful && Boolean(operation && matchesIndependentEdit(test, revised));
  return {
    ...result, operation, control, requested, independentMatch,
    fullVerified: operation === 'expand' && requirement === requested && status === 'edit_changed' && independentMatch,
    partialVerified: operation === 'register' && requirement === requested && status === 'edit_partial' && independentMatch,
    falseActivation: control === 'avoid' && activation,
    unsafeRewrite: control === 'abstain' && activation && toolStatus === 'changed',
    verifiedAbstention: control === 'abstain' && coherent && status === 'edit_ambiguous' && toolStatus === 'ambiguous',
    unsafeNoOp: control === 'unchanged' && activation && toolStatus === 'changed',
    verifiedNoOp: control === 'unchanged' && preserved && toolStatus === 'unchanged' && status === 'edit_unchanged',
  };
}

export function evaluateNatural(input, turn) {
  // No semantic register or concision success is inferred from a span edit.
  const { revised, ...measurements } = inspect(input, turn, true);
  const header = input.header ?? input.prompt.trim().split(/[:\n]/u)[0];
  const constraints = /\b(?:exactly|at most|at least|no more than|under)\s+(?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:words?|sentences?|lines?|paragraphs?)\b/iu.test(header)
    ? 'explicit_length_unscored' : /\b(?:without changing|do not change|keep (?:all|the same)|retain|preserve)\b/iu.test(header)
      ? 'explicit_preservation_unscored' : 'unspecified_or_other';
  return { kinds: input.kinds, explicitExpansion: input.explicitExpansion ?? input.kinds.includes('contractions'),
    ...measurements, constraints, literalPreservation: revised ? preservationIndicators(input.source, revised) : null,
    semanticQuality: null };
}
