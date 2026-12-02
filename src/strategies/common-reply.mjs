import { attrFirst } from '../core/sop.mjs';
import { isCapabilityFinding, recentPatternIds } from '../rewriters/transforms.mjs';

/**
 * The shared glue between a strategy and the ONE common chat tool (`chat.reply`).
 *
 * A strategy does two things only: it publishes DATA wires (solve.finding, plan.step, turn.*)
 * and it says which discourse MOVES should carry which findings. This module is the second half:
 * it turns a declarative move plan into `discourse.move` wires and hands the turn to `chat.reply`,
 * which realizes the text through the shared realizer + the discourse.pattern data + the agent
 * preferences. No English text lives here — every template is a `discourse.pattern` wire.
 */

/**
 * Findings that own their own discourse move instead of counting as the primary answer fact.
 * The last group is the artifact/trace vocabulary (a request tool's output, a proofread edit):
 * those are never an answer fact either.
 */
const ROLE_KINDS = new Set([
  'remembered',
  'unknown_entity',
  'missing_attribute',
  'serendipity',
  'memory_bridge',
  'bridge_fact',
  'graph_neighbor',
  'entailed_link',
  'anchor',
  'clarify',
  'confirmation',
  'social_ack',
  'decline',
  'decline_command',
  'proofread_edit',
  'rewrite_change',
  'proofread_result',
  'summary_result',
  'rewrite_result',
  'outline_result',
  'extracted_item',
  'formatted_output',
]);

function withText(circuit, kinds) {
  return circuit.activeByType('solve.finding')
    .filter((f) => kinds.includes(attrFirst(f, 'kind', '')) && String(attrFirst(f, 'text', '')).trim());
}

/**
 * The findings a role names. Roles are kind families, not strategy names: any strategy may plan a
 * move over `primary`, `remembered`, `unknown`, `missing`, `link` (a proof-checked entailment),
 * `bridge` (a memory bridge), `bridge_fact` (a detail a bridge rule hangs off the topic),
 * `neighbor` (an activated graph neighbour) or `fact` (anything).
 */
export function roleFindings(circuit, role) {
  switch (String(role || 'primary')) {
    case 'remembered': return withText(circuit, ['remembered']);
    case 'unknown': return withText(circuit, ['unknown_entity']);
    case 'missing': return withText(circuit, ['missing_attribute']);
    case 'link': return withText(circuit, ['entailed_link']);
    case 'bridge': return withText(circuit, ['memory_bridge']);
    case 'bridge_fact': return withText(circuit, ['bridge_fact']);
    case 'neighbor': return withText(circuit, ['graph_neighbor']);
    case 'serendipity': return withText(circuit, ['serendipity']);
    case 'anchor': return withText(circuit, ['anchor']);
    case 'fact': return circuit.activeByType('solve.finding')
      .filter((f) => String(attrFirst(f, 'text', '')).trim());
    case 'none': return [];
    default: {
      const answerFacts = circuit.activeByType('solve.finding').filter((f) => {
        const kind = attrFirst(f, 'kind', '');
        return Boolean(kind) && !ROLE_KINDS.has(kind) && Boolean(String(attrFirst(f, 'text', '')).trim());
      });
      // A capability op (text.compose, knowledge.introspect, compare.explain, session.set_topic)
      // assembled the turn's answer from data: its finding IS the answer, so a plain fact retrieved
      // for the same turn is not spoken beside it. Same rule `planDiscourseMoves` applies, so every
      // strategy answers with the same single finding.
      const capability = answerFacts.filter(isCapabilityFinding);
      return capability.length ? capability : answerFacts;
    }
  }
}

/**
 * Which finding role a move carries by default. The vocabulary of roles is the one `roleFindings`
 * defines; this table is the data-free link between a move NAME and the material it renders, so a
 * move plan can be written as a plain list of move names (that is what a `beam.rule` stores).
 * Moves outside the table answer with the turn's answer findings (`primary`).
 */
const MOVE_ROLES = {
  ack_remember: 'remembered',
  honest_unknown: 'unknown',
  partial_missing: 'missing',
  serendipity_hook: 'serendipity',
  memory_bridge: 'bridge',
  graph_neighbor: 'neighbor',
  cite_entailment: 'link',
  clarify: 'clarify',
  greet: 'none',
  followup: 'none',
  already_covered: 'none',
};

/** The role a move renders (see `MOVE_ROLES`); unknown moves answer with the primary findings. */
export function roleForMove(move) {
  return MOVE_ROLES[String(move || '')] || 'primary';
}

/**
 * The `discourse.move` wires a declarative move plan describes, without writing them. One plan
 * entry is `{ move, role?, limit?, topic?, emptyOk? }`; the role defaults to `roleForMove(move)`
 * and the findings are resolved through `roleFindings` in wire order, so the plan data never names
 * a wire id. Entries that resolve to nothing are skipped unless they say `emptyOk`.
 */
export function buildMoveWires(circuit, plan) {
  const wires = [];
  let order = 0;
  for (const entry of plan || []) {
    if (!entry?.move) continue;
    const found = entry.refIds
      ? entry.refIds.map((id) => circuit.get(id)).filter(Boolean)
      : roleFindings(circuit, entry.role || roleForMove(entry.move));
    const refs = (entry.limit ? found.slice(0, entry.limit) : found);
    if (!refs.length && !entry.emptyOk) continue;
    order += 1;
    wires.push(circuit.makeWire(circuit.nextId('dm'), 'discourse.move', {
      order: String(order),
      move: entry.move,
      topic: entry.topic || undefined,
      finding: refs.map((f) => `$${f.id}`),
    }, { order: 'atom', move: 'atom', topic: 'atom', finding: 'ref' }));
  }
  return wires;
}

/** Build the plan's move wires and write them to the circuit. */
export function emitMoveWires(circuit, plan, { wave = 5, viaOp = 'discourse.plan' } = {}) {
  const wires = buildMoveWires(circuit, plan);
  if (wires.length) circuit.applyPatch({ add: wires }, { viaOp, wave });
  return wires;
}

/** The realized text of a circuit's reply wire (`reply1`). */
export function replyText(circuit) {
  const wire = circuit.get('reply1');
  return wire ? attrFirst(wire, 'text', '') : '';
}

/**
 * Hand the turn to the common chat tool. Every strategy terminates here: the op plans any move
 * the strategy did not plan itself, applies the preference/constraint style, rotates patterns,
 * guards against repeats and writes the single `reply1` wire.
 */
export async function realizeReply(circuit, ctx, wave = 5) {
  const op = ctx.rewriters?.['chat.reply'];
  if (!op) throw new Error('the chat.reply op must be registered in src/rewriters/index.mjs');
  return op({ circuit, args: {}, ctx, wave });
}

/**
 * Preview what a set of move wires would realize to, without writing anything. Used by the
 * branch-searching strategies (beam / guided): they need the realized sentences to score
 * candidates BEFORE the winner is handed to `chat.reply`. The realization is the realizer's own,
 * so a candidate is scored on exactly the text the common path would emit; `{ text, sentences,
 * uses }` is the realizer's return shape.
 */
export function previewRealization(circuit, ctx, moveWires, style) {
  const realizer = ctx.realizer;
  if (!realizer) return { text: '', sentences: [], uses: [] };
  return realizer.realize({
    circuit,
    moveWires,
    session: ctx.session,
    rng: ctx.rng,
    catalog: ctx.catalog,
    prefs: style,
    discipline: 'normal',
    maxSentences: style?.maxSentences ?? null,
    recentPatterns: style?.rotationWindow > 0 ? recentPatternIds(ctx.session, style.rotationWindow) : null,
  });
}
