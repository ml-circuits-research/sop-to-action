import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SchemaValidator } from '../core/schema-validator.mjs';
import { captureDeliveredArtifact, captureTaskOutcome, nextSessionTurnNumber, replyFindingIds, requestGoal } from '../core/session-artifacts.mjs';
import { attrFirst, attrValues, parseSop } from '../core/sop.mjs';
import {
  entityConfidence,
  entityOrigin,
  intentTargetScope,
  intentTargets,
} from '../features/extract.mjs';
import { STOP_WORDS } from '../knowledge/lemmatize.mjs';
import { resolvedConstraints } from '../knowledge/preferences.mjs';
import { splitSentencesClean } from '../nlu/reader.mjs';
import { lowerLeadUnlessProper, numericAnswerToken, oneWordAnswerToken } from '../realize/realizer.mjs';
import { ARTIFACT_KINDS, EMPTY_EXTRACTION_KIND, TEXT_TRACE_KINDS, wordTokens } from './text-tools.mjs';

/**
 * Symbolic summarization (compression), logical micro-composition (expansion),
 * and the common chat tool (opChatReply) over Blackboard findings + session memory.
 */

export const DISCOURSE_CONSTRAINTS_FILE = fileURLToPath(
  new URL('../../knowledge/rules/discourse/constraints.sop', import.meta.url),
);
const DISCOURSE_SCHEMA_FILE = fileURLToPath(
  new URL('../../schemas/w.s2a.discourse.schema.sop', import.meta.url),
);

/**
 * Parse the shared discourse policy (knowledge/rules/discourse/constraints.sop) into plain
 * descriptors, schema-validated against schemas/w.s2a.discourse.schema.sop so a typo in the data
 * fails loudly instead of silently disabling a rule. Cached per file path: the policy is static.
 */
const discourseCache = new Map();

export function loadDiscourseConstraints({ filePath = DISCOURSE_CONSTRAINTS_FILE, schemaFiles = null } = {}) {
  if (discourseCache.has(filePath)) return discourseCache.get(filePath);
  let rules = [];
  if (existsSync(filePath)) {
    const wires = parseSop(readFileSync(filePath, 'utf8')).filter((w) => w.type === 'discourse.constraint');
    const schemas = schemaFiles || (existsSync(DISCOURSE_SCHEMA_FILE) ? [DISCOURSE_SCHEMA_FILE] : []);
    if (schemas.length && wires.length) {
      const check = new SchemaValidator(schemas).validate(wires);
      if (!check.ok) {
        throw new Error(`Invalid discourse.constraint data in ${filePath}: ${JSON.stringify(check.violations.slice(0, 5))}`);
      }
    }
    rules = wires.map((w) => ({
      id: w.id,
      name: attrFirst(w, 'name', ''),
      action: attrFirst(w, 'action', 'deny'),
      scope: attrFirst(w, 'scope', 'finding'),
      matchBy: attrFirst(w, 'match_by', null),
      window: attrFirst(w, 'window') !== undefined ? Number(attrFirst(w, 'window', 0)) : null,
      threshold: attrFirst(w, 'threshold') !== undefined ? Number(attrFirst(w, 'threshold')) : null,
      onHit: attrFirst(w, 'on_hit', 'drop'),
      unless: attrValues(w, 'unless').map(String),
      whenIntent: attrValues(w, 'when_intent').map(String),
      unlessIntent: attrValues(w, 'unless_intent').map(String),
      onlyIntent: attrValues(w, 'only_intent').map(String),
      whenIntentArg: attrValues(w, 'when_intent_arg').map(String),
      allowKind: attrValues(w, 'allow_kind').map(String),
      whenEmpty: attrFirst(w, 'when_empty') === 'true',
      emitMove: attrFirst(w, 'emit_move', null),
      emitKind: attrFirst(w, 'emit_kind', null),
      answersTurn: attrFirst(w, 'answers_turn') === 'true',
      priority: Number(attrFirst(w, 'priority', 50)),
    }));
  }
  const policy = rules.sort((a, b) => b.priority - a.priority);
  discourseCache.set(filePath, policy);
  return policy;
}

/** The intent kinds a circuit's `turn.intent` wires declare, plus the wires themselves. */
export function turnIntents(circuit) {
  const wires = circuit.byType('turn.intent');
  return { wires, kinds: [...new Set(wires.map((w) => attrFirst(w, 'kind')).filter(Boolean))] };
}

function intentArgHolds(wires, spec) {
  const eq = String(spec).indexOf('=');
  if (eq <= 0) return false;
  const key = String(spec).slice(0, eq);
  const val = String(spec).slice(eq + 1);
  return wires.some((w) => attrValues(w, key).map(String).includes(val));
}

/**
 * Does a policy clause apply to this turn? `when_intent`/`unless_intent` gate on the intent kinds,
 * `when_intent_arg` on a payload of one of those intents, and `unless` on the turn's exemptions
 * (final_answer, reask_reformat, …).
 */
export function constraintApplies(rule, { intents, exemptions = new Set() }) {
  const kinds = new Set(intents.kinds);
  if (rule.whenIntent.length && !rule.whenIntent.some((k) => kinds.has(k))) return false;
  if (rule.unlessIntent.some((k) => kinds.has(k))) return false;
  if (rule.onlyIntent?.length && [...kinds].some((k) => !rule.onlyIntent.includes(k))) return false;
  if (rule.whenIntentArg.length && !rule.whenIntentArg.some((spec) => intentArgHolds(intents.wires, spec))) return false;
  if (rule.unless.some((ex) => exemptions.has(ex))) return false;
  return true;
}

/**
 * Does this turn's own intent answer it? `answers_turn=true` in
 * knowledge/rules/discourse/constraints.sop marks the turns that one intent-driven move answers and
 * nothing else (a praise, a thanks, a critique). A capability op must not claim such a turn's
 * content — "well done, that was helpful" is an acknowledgement, not a fact to record (the
 * tolerance stance, `pref.answer_first` in knowledge/preferences/style.sop).
 */
export function intentAnswersTurn({ circuit, constraints = null }) {
  const policy = constraints || loadDiscourseConstraints();
  const intents = turnIntents(circuit);
  return policy.some((rule) => rule.answersTurn && Boolean(rule.emitMove)
    && constraintApplies(rule, { intents }));
}

/** Session-wide record of what a turn delivered (see commitTurnToSession). */
function deliveredLog(session) {
  if (Array.isArray(session?.deliveredLog) && session.deliveredLog.length) return session.deliveredLog;
  const sentences = session?.deliveredSentences || [];
  return sentences.length ? [{ turn: 0, sentences, patterns: [], sources: [] }] : [];
}

/** Clause texts delivered within `window` turns (window 0 = the whole session). */
function recentClauses(session, window = 0) {
  const log = deliveredLog(session);
  const newest = log.reduce((acc, e) => Math.max(acc, Number(e.turn) || 0), 0);
  const from = window > 0 ? newest - window + 1 : 0;
  const out = [];
  for (const entry of log) {
    if (window > 0 && (Number(entry.turn) || 0) < from) continue;
    for (const s of entry.sentences || []) out.push(String(s));
  }
  return out;
}

/**
 * discourse.pattern ids used within the last `window` turns (0 = the whole session), ordered by
 * LAST use: the least recently used id comes first. Pattern rotation reads the order when the pool
 * is spent (every variant is inside the window), so the ranking has to be recency of the last use —
 * a pattern used on turn 1 and again on turn 4 is the newest user, not the oldest.
 */
export function recentPatternIds(session, window = 6) {
  const log = deliveredLog(session);
  const newest = log.reduce((acc, e) => Math.max(acc, Number(e.turn) || 0), 0);
  const seen = new Set();
  const lastUseDesc = [];
  for (let i = log.length - 1; i >= 0; i -= 1) {
    const entry = log[i];
    if (window > 0 && (Number(entry.turn) || 0) < newest - window + 1) continue;
    for (const p of entry.patterns || []) {
      const id = String(p);
      if (seen.has(id)) continue;
      seen.add(id);
      lastUseDesc.push(id);
    }
  }
  return new Set(lastUseDesc.reverse());
}

function tokensOf(text) {
  return new Set(String(text ?? '')
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean));
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared += 1;
  return shared / (a.size + b.size - shared);
}

/** Normalized clause text used for the clause_hash comparison. */
function clauseKey(sentence) {
  const s = String(sentence ?? '').trim().toLowerCase();
  return s.endsWith('.') || s.endsWith('!') || s.endsWith('?') ? s.slice(0, -1).trim() : s;
}

/**
 * Finding kinds consumed by their own dedicated discourse move. Everything else with a
 * non-empty text is a primary answer fact — no closed whitelist of "answerable" kinds.
 */
const ROLE_KINDS = new Set([
  'remembered',
  'unknown_entity',
  'missing_attribute',
  'serendipity',
  'memory_bridge',
  'bridge_fact',
  // The capability ops publish material that a discourse move of its own carries: a proof-checked
  // entailment, an activated graph neighbour, a memory-bridge anchor, and the moves the constraint
  // data emits itself. None of them is an answer fact.
  'entailed_link',
  'graph_neighbor',
  'anchor',
  'clarify',
  'confirmation',
  'social_ack',
  'decline',
  'decline_command',
]);
/** Proofreading/rewrite traces are provenance for the artifact, not answer prose. */
for (const kind of TEXT_TRACE_KINDS) ROLE_KINDS.add(kind);

/**
 * A capability op can publish the answer itself. Its source_op identifies the executing op when
 * source_shard must identify a separate evidence source, or utility: marks the existing replies
 * whose source is the computation. A generic fact should not be spoken beside that answer.
 */
const CAPABILITY_SHARD_PREFIX = 'utility:';

export function isCapabilityFinding(f) {
  return Boolean(attrFirst(f, 'source_op'))
    || String(attrFirst(f, 'source_shard', '')).startsWith(CAPABILITY_SHARD_PREFIX);
}

/** Meta question kinds that must not end with a conversational follow-up. */
const META_QUESTION_KINDS = new Set(['summarize', 'compose', 'what_if']);

/**
 * The artifact finding ids of a request turn, in the order a verbatim reply prefers them. Several
 * wires of ONE kind are the lines of one artifact (an outline, an extraction): the tool writes the
 * line number into `val`, so sorting by it keeps the source order.
 */
const ARTIFACT_PRIORITY = [
  'proofread_result',
  'rewrite_result',
  'summary_result',
  'outline_result',
  'extracted_item',
  EMPTY_EXTRACTION_KIND,
  'formatted_output',
  'narrative_result',
];

export function primaryArtifactIds(circuit, allowed = null) {
  const artifacts = circuit.activeByType('solve.finding')
    .filter((f) => (!allowed || allowed.has(f.id)) && ARTIFACT_KINDS.has(attrFirst(f, 'kind', '')) && findingText(f));
  if (!artifacts.length) return [];
  for (const kind of ARTIFACT_PRIORITY) {
    const group = artifacts.filter((f) => attrFirst(f, 'kind') === kind);
    if (!group.length) continue;
    return [...group]
      .sort((a, b) => Number(attrFirst(a, 'val', 0)) - Number(attrFirst(b, 'val', 0)))
      .map((f) => f.id);
  }
  return artifacts.map((f) => f.id);
}

/**
 * The intent kinds whose tool can publish a standalone artifact.
 */
export const REQUEST_INTENT_KINDS = new Set(['proofread', 'summarize', 'rewrite', 'outline', 'extract', 'creative']);

/**
 * Does this turn answer with an artifact instead of prose? The resolved `output_discipline`
 * (verbatim_artifact) and the `preserve_layout` constraint say so — and so does the turn itself: a
 * request intent whose tool published an artifact is answered by that artifact even where the
 * request kind carries no discipline policy (bridge until every request kind has one in
 * knowledge/rules/plan/refinement.sop).
 */
export function verbatimArtifactReply(style, circuit = null) {
  if (style?.outputDiscipline === 'verbatim_artifact' || Boolean(style?.preserveLayout)) return true;
  if (!circuit) return false;
  const requested = circuit.byType('turn.intent')
    .some((w) => REQUEST_INTENT_KINDS.has(attrFirst(w, 'kind', '')));
  return requested && primaryArtifactIds(circuit).length > 0;
}

function prefValues(prefs, key) {
  return prefs?.getAll ? prefs.getAll(key) : [];
}

function prefNumber(prefs, key, fallback) {
  const v = prefs?.getNumber ? prefs.getNumber(key, fallback) : fallback;
  return Number.isFinite(v) ? v : fallback;
}

function prefBool(prefs, key, fallback) {
  return prefs?.getBool ? prefs.getBool(key, fallback) : fallback;
}

function prefString(prefs, key, fallback) {
  return prefs?.get ? (prefs.get(key, fallback) ?? fallback) : fallback;
}

/**
 * The one generic preference path every strategy gets for free: the agent.pref wires loaded by
 * PreferenceStore decide reply length, hook policy, tone and follow-up behaviour.
 *
 * The turn's `constraint.resolved` wires (written by plan.resolve_constraints) are read first and
 * win over the prefs layer for the keys they carry, so a request-level override ("summarize in 3
 * sentences", "ignore brevity for this", a proofread's verbatim discipline) reaches `chat.reply`
 * without touching a single preference store. `circuit` is optional: callers that only have a
 * preference object keep the previous behaviour unchanged.
 */
export function resolveReplyStyle(prefs, circuit = null) {
  const resolved = resolvedConstraints(circuit);
  const resolvedString = (key, fallback) => {
    const c = resolved.get(key);
    if (!c || c.mode === 'disabled') return fallback;
    return String(c.val);
  };
  const resolvedNumber = (key, fallback) => {
    const raw = resolvedString(key, undefined);
    if (raw === undefined) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  };
  const resolvedBool = (key, fallback) => {
    const raw = resolvedString(key, undefined);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  };
  const discipline = resolvedString('output_discipline', null);
  const answerFormat = resolved.get('pref.answer_format');
  return {
    answerFormat: answerFormat?.mode === 'disabled' ? 'normal'
      : resolvedString('pref.answer_format', prefString(prefs, 'pref.answer_format', null)),
    maxSentences: resolvedNumber('max_sentences', prefNumber(prefs, 'max_sentences', 4)),
    avoidDryLists: resolvedBool('avoid_dry_lists', prefBool(prefs, 'avoid_dry_lists', false)),
    preferContrasts: resolvedBool('prefer_contrasts', prefBool(prefs, 'prefer_contrasts', true)),
    preferMemoryBridges: resolvedBool('prefer_memory_bridges', prefBool(prefs, 'prefer_memory_bridges', true)),
    followups: resolvedBool('pref.followups', prefBool(prefs, 'pref.followups', true)),
    tone: resolvedString('tone', prefString(prefs, 'tone', null)),
    // final_token = the existing single-word/yes-no discipline; verbatim_artifact = the reply IS
    // the artifact (proofread/summarize/rewrite/outline: no greeting, no bridge, no follow-up);
    // normal = conversational.
    outputDiscipline: discipline || 'normal',
    preserveLayout: resolvedBool('preserve_layout', false),
    noiseKinds: new Set(prefValues(prefs, 'pref.noise_kinds')),
    // `pref.rotate_patterns=<turns>`: how many recent turns of pattern provenance the realizer
    // avoids re-using (0 disables rotation). `pref.answer_first` is the tolerance stance: an
    // intent that resolved something always has an answer move, so clarify is never its reply.
    rotationWindow: resolvedNumber('pref.rotate_patterns', prefNumber(prefs, 'pref.rotate_patterns', 0)),
    answerFirst: resolvedBool('pref.answer_first', prefBool(prefs, 'pref.answer_first', true)),
  };
}

function findingText(f) {
  return String(attrFirst(f, 'text', '')).trim();
}

/**
 * A finding COMPUTED from the turn itself (arithmetic, units, a taught rule, a self/meta lookup, a
 * word-sense resolution) instead of retrieved from the catalog. This is what the `computed_answer`
 * exemption names: the value the circuits derived, which is the turn's own answer by construction.
 */
function isComputedFinding(f) {
  const shard = attrFirst(f, 'source_shard', '');
  return shard.startsWith('utility:')
    || shard === 'session.self'
    || shard === 'session.meta'
    || shard.startsWith('local:wsd');
}

/**
 * Findings that ARE the turn's own answer rather than a catalog fact about some entity: the
 * computed ones above plus the practical-guide answer retrieved for this very question. None of
 * them can be a digression, so they are exempt from the target-coherence filter.
 *
 * Note the asymmetry: only the COMPUTED ones are exempt from the social-intent filter
 * (`social_intents_never_use_findings unless=computed_answer`), because a praise/thanks/critique
 * turn is answered by its own acknowledgement no matter which catalog fact was retrieved alongside
 * it — but a turn a capability op answered from its own content ("Every server in red-zone
 * requires 2FA." → the teaching acknowledgement) is answered, not treated as chatter.
 */
function isUtilityFinding(f) {
  const shard = attrFirst(f, 'source_shard', '');
  return isComputedFinding(f) || Boolean(attrFirst(f, 'source_op')) || shard.startsWith('practical/');
}

/**
 * The allowed target set T_turn of the turn, derived generically (see
 * schemas/w.s2a.intent.schema.sop): the intent-declared targets, the turn's resolvable entities,
 * prior focus only where an intent asks to continue it, and assistant/user for meta turns (plus
 * the last grounded turn's entity, so an epistemic confirmation can name the claim it confirms).
 * A referent produced by a token rewrite (spell_inferred) is only usable above the policy's
 * confidence floor.
 */
export function turnTargets({ circuit, session = {}, text = '', catalog = null }) {
  const intents = turnIntents(circuit);
  const minConf = catalog?.salience?.minEntityConfidence ? catalog.salience.minEntityConfidence() : 0.7;
  const targets = [];
  const scopes = new Set();

  const lastGroundedEntities = () => {
    const history = (session.history || []).filter((h) => h.userText !== text);
    for (let i = history.length - 1; i >= 0; i--) {
      const ents = history[i].entities || [];
      if (ents.length) return ents;
    }
    return [];
  };

  for (const w of intents.wires) {
    const scope = intentTargetScope(w);
    scopes.add(scope);
    for (const t of intentTargets(w)) targets.push(t);
    if (scope === 'session_focus' || scope === 'anaphor_focus') {
      const focus = session.pinnedFocus || session.focus?.[0];
      if (focus) targets.push(focus);
    }
    if (scope === 'meta_self') {
      targets.push('assistant', 'user');
      for (const e of lastGroundedEntities()) targets.push(e);
    }
  }

  let resolvedEntities = 0;
  for (const e of circuit.byType('turn.entity')) {
    if (attrFirst(e, 'known') === 'false') continue;
    if (entityOrigin(e, text) === 'spell_inferred' && entityConfidence(e, text) < minConf) continue;
    const name = attrFirst(e, 'name', '');
    if (!name) continue;
    resolvedEntities += 1;
    targets.push(name);
  }

  const set = new Set(targets.map((t) => String(t).trim().toLowerCase()).filter(Boolean));
  // Nothing resolved: no intent target, no known entity and no content word that names a catalog
  // entity. The clarify constraint is about exactly this state.
  const nothingResolved = set.size === 0 && !textNamesKnownEntity(text, catalog);
  return { targets: set, scopes, resolvedEntities, hasIntents: intents.wires.length > 0, intents, nothingResolved };
}

/**
 * The `unless=` exemptions the turn grants, read generically off the wires. Every reader of the
 * discourse.constraint data (the reply op, the shared grounding path that emits the intent-driven
 * findings) computes them here, so a clause can never apply on one path and stand down on another.
 *
 *   final_answer          the user asked for a bare token (\"Answer with one word\"), so the answer
 *                         must be emitted even though it restates an earlier passage;
 *   reask_reformat        the same question came back shorter/reformatted — answering it again is
 *                         correct, not a repetition;
 *   question_intent       the turn ASKS something (a question shape, or a request that names the
 *                         capability answering it), so restating a clause is the answer rather than
 *                         the repetition the gate was built against;
 *   supported_instruction an instruction this system CAN execute (never a decline);
 *   utility_exact         the answer is exact utility output (arithmetic, units, a composition),
 *                         which is never off-topic;
 *   computed_answer       the turn's answer was DERIVED from its own content (a taught rule, a word
 *                         sense, a self/meta lookup), so the social-intent filter must not treat the
 *                         turn as chatter;
 *   no_targets            the turn declared no referent, so a referent-coherence clause cannot
 *                         discriminate and stands down.
 */
export function turnExemptions({ circuit, intents }) {
  const set = new Set();
  if (circuit.byType('lex.cue').some((w) => attrFirst(w, 'kind') === 'intent' && attrFirst(w, 'value') === 'final_answer')) {
    set.add('final_answer');
    set.add('reask_reformat');
  }
  if (intents.kinds.includes('instruct')) set.add('reask_reformat');
  // The gate protects OPEN REMARKS from re-saying a topic. A turn that asks a question (the NLU
  // bound a question shape) or that names a capability to run is answered even when the answer
  // resembles an earlier sentence: refusing a new question is the worse failure.
  if (intents.kinds?.includes('ask_question')
    || intents.wires.some((w) => attrFirst(w, 'arg.q_kind') || attrFirst(w, 'arg.cap'))) {
    set.add('question_intent');
  }
  if (intents.wires.some((w) => attrFirst(w, 'kind') === 'instruct' && attrFirst(w, 'arg.supported') !== 'false')) {
    set.add('supported_instruction');
  }
  const findings = circuit.byType('solve.finding');
  if (findings.some((f) => isUtilityFinding(f))) set.add('utility_exact');
  if (findings.some((f) => isComputedFinding(f))) set.add('computed_answer');
  return set;
}

/** Does any content word of the turn name a catalog entity? (the "referent present" signal) */
function textNamesKnownEntity(text, catalog = null) {
  if (!catalog?.lookup) return true;
  for (const raw of String(text ?? '').split(/\s+/)) {
    const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
    if (word.length < 4 || STOP_WORDS.has(word)) continue;
    if (catalog.lookup(word)) return true;
  }
  return false;
}

/**
 * Pre-realization finding filter: applies every `action=deny scope=finding` clause that matches
 * the turn (social/meta intents, target coherence, already-delivered provenance or fact values)
 * and returns the surviving finding ids. `repeat=allow` disables the anti-repeat deny rules and
 * keeps only the `action=prefer` rotation ones.
 */
export function filterFindings({ circuit, constraints, turn, exemptions = new Set(), session = {}, repeatPolicy = 'vary' }) {
  const findings = circuit.byType('solve.finding');
  const dropped = new Map();
  const drop = (id, rule) => { if (!dropped.has(id)) dropped.set(id, rule); };
  const deliveredSources = new Set((session.deliveredSources || []).map(String));
  const saidKeys = new Set((session.said || []).map((s) => `${s.entity}|${s.key}|${s.val}`));

  for (const rule of constraints) {
    if (rule.action !== 'deny' || rule.scope !== 'finding') continue;
    if (!constraintApplies(rule, { intents: turn.intents, exemptions })) continue;
    if (repeatPolicy === 'allow' && (rule.matchBy === 'source_wire' || rule.matchBy === 'entity_attr_val')) continue;

    for (const f of findings) {
      const kind = attrFirst(f, 'kind', '');
      // Does the rule's own condition hold for this finding? A rule without `match_by` denies the
      // whole scope (a social/meta turn, an unsupported instruction), so its condition is the
      // turn-level one already checked above by constraintApplies.
      let applies = true;
      if (rule.matchBy === 'entity_in_targets') {
        const entity = String(attrFirst(f, 'entity', '')).trim().toLowerCase();
        // A fact whose subject NAMES a turn referent is coherent even when its subject is a phrase
        // (a question row retrieved for this very question). Only a fact about something else is a
        // digression.
        const namesTarget = Boolean(entity) && (turn.targets.has(entity)
          || [...turn.targets].some((t) => t.length > 2 && entity.includes(t)));
        applies = !isUtilityFinding(f) && Boolean(entity) && !namesTarget;
      } else if (rule.matchBy === 'nothing_resolved') {
        applies = Boolean(turn.nothingResolved) && !isUtilityFinding(f);
      } else if (rule.matchBy === 'source_wire') {
        const src = String(attrFirst(f, 'source_wire', '')).trim();
        applies = Boolean(src) && deliveredSources.has(src);
      } else if (rule.matchBy === 'entity_attr_val') {
        const key = `${attrFirst(f, 'entity', '')}|${attrFirst(f, 'attr', '')}|${attrFirst(f, 'val', '')}`;
        applies = Boolean(attrFirst(f, 'attr', '')) && saidKeys.has(key);
      }
      if (!applies) continue;
      if (rule.allowKind.length && rule.allowKind.includes(kind)) continue;
      drop(f.id, rule);
    }
  }

  const kept = new Set(findings.filter((f) => !dropped.has(f.id)).map((f) => f.id));
  const repeatDrops = [...dropped.values()].filter((r) => r.matchBy === 'source_wire' || r.matchBy === 'entity_attr_val' || r.matchBy === 'clause_hash').length;
  return { kept, dropped, repeatBlocked: repeatDrops > 0 && kept.size === 0 };
}

/** Render one discourse.pattern move from the data, rotating over the ids already used. */
export function renderPolicyMove({ realizer, move, rng = null, slots = {}, conditions = [], used = new Set(), tone = null }) {
  if (!realizer?.patterns?.has(move)) return null;
  const entry = realizer._pickPattern(move, { rng, used, conditions, tone });
  if (!entry) return null;
  const text = String(realizer._fill(entry.text, slots)).trim();
  return text ? { text, patternId: entry.id } : null;
}

/**
 * Realize one intent-driven move (`emit_move` in the constraint data): renders the pattern from
 * knowledge/rules/discourse/patterns.sop and publishes a `solve.finding` carrying its text, so EVERY
 * realization path (this op or a strategy's own candidate branches) can say it.
 */
export function emitPolicyFinding({ circuit, wave, rule, realizer, session = {}, rng = null, tone = null, slotValues = {}, conditions = [] }) {
  const used = recentPatternIds(session, 6);
  const rendered = renderPolicyMove({
    realizer,
    move: rule.emitMove,
    rng,
    slots: slotValues,
    conditions,
    used,
    tone,
  });
  if (!rendered) return null;
  // `source_wire` carries the realized discourse.pattern id, so the pattern the session already
  // used is recorded by commitTurnToSession and the rotation constraint sees it on the next turn.
  // The move name (`attr`) identifies the policy clause: each clause has a unique emit_move.
  return circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: rule.emitKind || 'social_ack',
    entity: 'assistant',
    attr: rule.emitMove,
    text: rendered.text,
    source_shard: 'discourse:policy',
    source_wire: `discourse:${rendered.patternId}`,
  }, {
    kind: 'atom',
    entity: 'atom',
    attr: 'atom',
    text: 'string',
    source_shard: 'string',
    source_wire: 'atom',
  });
}

/** Has this policy move already been published on the circuit (by this op or by a strategy)? */
export function policyMoveEmitted(circuit, rule) {
  return circuit.byType('solve.finding').some((f) => attrFirst(f, 'attr', '') === rule.emitMove
    && attrFirst(f, 'source_shard', '') === 'discourse:policy');
}

/**
 * The previous turn's grounded finding, used by an epistemic follow-up ("are you sure?").
 * Returns null when the session has no grounded claim to stand behind.
 */
export function lastGroundedFact(session = {}, { text = '' } = {}) {
  const history = (session.history || []).filter((h) => h.userText !== text);
  for (let i = history.length - 1; i >= 0; i--) {
    const facts = (history[i].facts || []).filter((f) => f.text
      && f.sourceShard !== 'session.history'
      && !String(f.sourceShard || '').startsWith('discourse:')
      && !String(f.sourceShard || '').startsWith('session.confirmation'));
    if (facts.length) return facts[0];
  }
  return null;
}

/** `memory.confirm_last` — confirm (or honestly deny) the previous turn's grounded finding. */
export function opMemoryConfirmLast({ circuit, ctx, wave }) {
  const { session = {}, realizer = null, rng = null } = ctx;
  const fact = lastGroundedFact(session, { text: ctx.text || '' });
  const used = recentPatternIds(session, 6);
  const rendered = renderPolicyMove({
    realizer,
    move: 'epistemic_confirm',
    rng,
    slots: { fact: fact ? lowerLeadUnlessProper(fact.text, ctx.catalog) : '' },
    conditions: fact ? [] : ['no_claim'],
    used,
    tone: ctx.prefs?.get ? ctx.prefs.get('tone', null) : null,
  });
  const text = rendered?.text
    || (fact ? `Yes — ${lowerLeadUnlessProper(fact.text, ctx.catalog)}` : 'I have not stated a grounded fact you could check yet');
  circuit.applyPatch({
    add: [circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
      kind: 'confirmation',
      entity: fact?.entity || 'assistant',
      attr: fact?.attr || 'confirmation',
      text,
      source_shard: 'session.confirmation',
      source_wire: rendered?.patternId ? `discourse:${rendered.patternId}` : 'discourse:confirm',
    }, {
      kind: 'atom',
      entity: 'atom',
      attr: 'atom',
      text: 'string',
      source_shard: 'string',
      source_wire: 'atom',
    })],
  }, { viaOp: 'memory.confirm_last', wave });
  return { summary: fact ? `confirmed ${fact.entity || 'last claim'}` : 'no grounded claim to confirm' };
}

/**
 * Post-realization clause guard: drops realized sentences whose clause hash or token overlap
 * matches a clause delivered within the constraint's window. Sentences that ARE the intent's
 * answer (an acknowledgement, a confirmation, an honest unknown) are never dropped.
 */
export function guardClauses({ sentences = [], constraints, session = {}, exemptions = new Set(), repeatPolicy = 'vary', protectedTexts = new Set() }) {
  const rules = constraints.filter((r) => r.action === 'deny' && r.scope === 'move_text'
    && constraintApplies(r, { intents: { kinds: [], wires: [] }, exemptions })
    && !(repeatPolicy === 'allow' && (r.matchBy === 'clause_hash' || r.matchBy === 'token_jaccard')));

  const dropped = [];
  const kept = [];
  const keptKeys = new Set();
  for (const sentence of sentences) {
    const key = clauseKey(sentence);
    if (!key) continue;
    // The same clause twice in one reply is a repetition even when the session has nothing on it
    // (two moves realizing the same policy text): the guard covers the reply, not just history.
    if (keptKeys.has(key)) {
      dropped.push({ sentence, rule: { matchBy: 'clause_hash', scope: 'move_text', name: 'no_repeat_in_reply' } });
      continue;
    }
    if (protectedTexts.has(key)) {
      keptKeys.add(key);
      kept.push(sentence);
      continue;
    }
    let hit = null;
    for (const rule of rules) {
      const recent = recentClauses(session, rule.window ?? 0);
      if (rule.matchBy === 'clause_hash') {
        if (recent.some((s) => clauseKey(s) === key)) { hit = rule; break; }
      } else if (rule.matchBy === 'token_jaccard') {
        const tokens = tokensOf(key);
        const threshold = rule.threshold ?? 0.82;
        if (recent.some((s) => jaccard(tokens, tokensOf(s)) >= threshold)) { hit = rule; break; }
      }
    }
    if (hit) dropped.push({ sentence, rule: hit });
    else {
      keptKeys.add(key);
      kept.push(sentence);
    }
  }
  return { kept, dropped, droppedCount: dropped.length };
}


/**
 * Plan discourse moves from the active findings on the circuit.
 * Pure: reads wires + session focus, returns move descriptors, writes nothing.
 */
export function planDiscourseMoves({ circuit, session = {}, style, finalAnswer = false, excludeIds = null, nothingResolved = false, allRepeatBlocked = false }) {
  const excluded = excludeIds || new Set();
  const findings = circuit.activeByType('solve.finding').filter((f) => !excluded.has(f.id));

  // output_discipline=verbatim_artifact: the reply IS the artifact the request tool published —
  // one move, its own findings, no greeting/serendipity/bridge/follow-up and no answer wrapper.
  // The artifact is exempt from the target-coherence filter by construction (it is the answer to
  // a payload request, not a retrieved fact about the turn's entities), so this branch reads the
  // active findings directly instead of the filtered set. `preserve_layout` (outline/extract)
  // asks for the same thing: a laid-out artifact must not be re-flowed into prose sentences.
  if (verbatimArtifactReply(style, circuit)) {
    const artifactIds = primaryArtifactIds(circuit);
    if (artifactIds.length) return [{ move: 'emit_artifact', refIds: artifactIds }];
  }

  const question = circuit.byType('turn.question')[0];
  const qKind = attrFirst(question, 'kind', 'open_remark');
  const withText = (kinds) => findings.filter((f) => kinds.includes(attrFirst(f, 'kind')) && findingText(f));

  const remembered = withText(['remembered']);
  const nameOnly = remembered.length > 0
    && remembered.every((finding) => attrFirst(finding, 'attr') === 'name')
    && ['greet', 'open_remark'].includes(qKind);
  const unknowns = withText(['unknown_entity']);
  const missing = withText(['missing_attribute']);
  const serendipity = withText(['serendipity']);
  const bridges = withText(['memory_bridge']);
  const localBridges = withText(['bridge_fact']);
  const primary = findings.filter((f) => {
    const kind = attrFirst(f, 'kind', '');
    return Boolean(kind) && !ROLE_KINDS.has(kind) && !style.noiseKinds.has(kind) && Boolean(findingText(f));
  });

  // When a capability op answered the turn, its finding is the answer: a plain fact retrieved for
  // the same turn would answer the same question a second time (the composed piece and the fact
  // it was built from, the enumeration and an idly retrieved gloss), so those facts stay unsaid.
  const capabilityAnswered = primary.some(isCapabilityFinding);
  const answerPool = capabilityAnswered ? primary.filter(isCapabilityFinding) : primary;

  // Greeting is read off the wires (an intent cue or the question kind), never off raw English.
  const hasGreet = qKind === 'greet'
    || circuit.byType('lex.cue').some((w) => attrFirst(w, 'kind') === 'intent' && attrFirst(w, 'value') === 'greet');

  if (finalAnswer) {
    if (answerPool.length) return [{ move: 'answer_primary', refIds: [answerPool[0].id] }];
    if (unknowns.length) return [{ move: 'honest_unknown', refIds: [unknowns[0].id] }];
    if (missing.length) return [{ move: 'partial_missing', refIds: [missing[0].id] }];
    return [{ move: 'final_unknown', refIds: [] }];
  }

  const moves = [];
  if (hasGreet && !remembered.length) moves.push({ move: 'greet', refIds: [] });
  if (remembered.length) moves.push({ move: 'ack_remember', refIds: remembered.map((f) => f.id) });
  if (unknowns.length) moves.push({ move: 'honest_unknown', refIds: unknowns.map((f) => f.id) });
  if (missing.length) moves.push({ move: 'partial_missing', refIds: missing.map((f) => f.id) });

  // prefer_contrasts keeps every answer fact (contrasts included); without it the reply
  // states the single direct answer and stops.
  const chosenPrimary = style.preferContrasts ? answerPool : answerPool.slice(0, 1);
  if (chosenPrimary.length) moves.push({ move: 'answer_primary', refIds: chosenPrimary.map((f) => f.id) });

  if (style.preferContrasts && localBridges.length
    && !chosenPrimary.some((p) => findingText(p) === findingText(localBridges[0]))) {
    moves.push({ move: 'answer_bridge', refIds: [localBridges[0].id] });
  }

  // Hooks: at most one next to a real answer, two for a purely social turn. avoid_dry_lists drops
  // hooks that only re-state an attribute the answer already covered. A capability answer is
  // complete on its own, so an unrelated fact hung on it would only be noise.
  if (serendipity.length && !capabilityAnswered && !nameOnly) {
    const answeredAttrs = new Set(chosenPrimary.map((f) => attrFirst(f, 'attr', '')).filter(Boolean));
    const bridgeEntities = new Set(bridges.map((b) => String(attrFirst(b, 'entity', '')).toLowerCase()));
    let pool = serendipity.filter((s) => !bridgeEntities.has(String(attrFirst(s, 'entity', '')).toLowerCase()));
    if (!pool.length) pool = serendipity;
    if (style.avoidDryLists) pool = pool.filter((s) => !answeredAttrs.has(attrFirst(s, 'attr', '')));
    const cap = (chosenPrimary.length || unknowns.length || missing.length) ? 1 : (bridges.length ? 1 : 2);
    const chosen = pool.slice(0, cap);
    if (chosen.length) moves.push({ move: 'serendipity_hook', refIds: chosen.map((f) => f.id) });
  }
  if (style.preferMemoryBridges && bridges.length) {
    moves.push({ move: 'memory_bridge', refIds: [bridges[0].id] });
  }

  // A follow-up is asked only where the intent warrants it: never after a factual answer,
  // never on meta turns, never on a turn whose referent never resolved (that is the clarify move's
  // job, not a topic nudge), and only when the preference allows it.
  const focusTopic = session.focus?.[0];
  if (style.followups && focusTopic && !nothingResolved && !allRepeatBlocked
    && !META_QUESTION_KINDS.has(qKind) && !chosenPrimary.length && !unknowns.length) {
    moves.push({ move: 'followup', topic: focusTopic, refIds: [] });
  }
  return moves;
}

function isScalarUtilityFinding(finding) {
  return ['utility:math', 'utility:units'].includes(attrFirst(finding, 'source_shard', ''));
}

function bareAnswerMove(circuit, turn, dropped, format) {
  const numberOnly = format === 'number_only';
  const getToken = numberOnly ? numericAnswerToken : oneWordAnswerToken;
  const move = numberOnly ? 'answer_number' : 'answer_word';
  const questions = circuit.activeByType('turn.question');
  const question = questions[0];
  const questionKind = attrFirst(question, 'kind', '');
  const findings = circuit.activeByType('solve.finding').filter((finding) => !dropped.has(finding.id));
  const computed = findings.filter(isScalarUtilityFinding);
  const unresolvedTarget = circuit.byType('turn.entity').some((wire) =>
    attrFirst(wire, 'known') === 'false' && attrFirst(wire, 'proper_unknown') === 'true');
  const askedAttr = attrFirst(question, 'attr', '');
  const askedValue = attrFirst(question, 'val', '').toLowerCase();
  const findingEntity = (finding) => attrFirst(finding, 'entity', '').toLowerCase();
  const answers = findings.filter((finding) => {
    if (!question || (numberOnly && attrFirst(finding, 'verdict'))) return false;
    const matchesTarget = turn.targets.has(findingEntity(finding));
    if (attrFirst(finding, 'answer_to') === question.id && (matchesTarget || !turn.targets.size)) return true;
    if (!matchesTarget) return false;
    if (numberOnly) return false;
    if (['verify_ability', 'verify_prop'].includes(questionKind)
      && ['yes', 'no'].includes(attrFirst(finding, 'verdict'))) {
      const value = attrFirst(finding, 'val', '').toLowerCase();
      return Boolean(askedValue) && (value === askedValue || value.startsWith(`${askedValue} `));
    }
    const attr = attrFirst(finding, 'attr', '');
    return attrFirst(finding, 'kind') === 'direct_fact' && Boolean(askedAttr) && attr === askedAttr
      && ['ask_prop', 'ask_count', 'ask_def'].includes(questionKind);
  });
  // A computed scalar owns the utility answer. Otherwise require provenance linking a finding to
  // the current question or an explicitly matching property or verdict for its known subject.
  const candidates = computed.length ? computed : answers;
  if (!candidates.length) return null;
  const matches = new Map(candidates.map((finding) => [getToken(finding), finding.id]));
  const subjects = new Set(candidates.map(findingEntity));
  if (matches.size > 1 || questions.length > 1 || (!computed.length && (subjects.size !== 1 || unresolvedTarget))) {
    return { move: 'final_unknown', refIds: [] };
  }
  if (matches.has('')) {
    const values = new Set(candidates.map((finding) => attrFirst(finding, 'val', findingText(finding))));
    return values.size === 1
      ? { move: 'answer_primary', refIds: [...matches.values()] }
      : { move: 'final_unknown', refIds: [] };
  }
  return { move, refIds: [...matches.values()] };
}

export function opTransformSummarize({ circuit, ctx, wave }) {
  const { session } = ctx;
  const history = session.history || [];
  const topics = [...new Set(history.flatMap((h) => h.entities || []))];
  const keyFacts = history.flatMap((h) => h.facts || []).slice(-6);
  const likes = session.memory?.likes || [];

  const added = [];
  const summaryParts = [];
  if (topics.length) summaryParts.push(`we explored ${topics.join(', ')}`);
  if (likes.length) summaryParts.push(`noted your interest in ${likes.join(', ')}`);
  if (keyFacts.length) {
    const compact = keyFacts.slice(0, 3).map((f) => (f.text.endsWith('.') ? f.text.slice(0, -1) : f.text));
    summaryParts.push(`key takeaways so far: ${compact.join('; ')}`);
  }

  const defaultMsg = session.userName
    ? `so far we've just been getting acquainted, ${session.userName} (${history.length} turn${history.length === 1 ? '' : 's'}) — ask about any topic, math, or logic puzzle to explore`
    : `so far we've just been getting acquainted (${history.length} turn${history.length === 1 ? '' : 's'}) — pick a topic, calculation, or logic puzzle and we'll dive in`;

  added.push(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: 'summary',
    entity: topics[0] || 'conversation',
    text: summaryParts.join(' — ') || defaultMsg,
    source_shard: 'session.history',
    interest: '4.50',
  }, { kind: 'atom', entity: 'atom', text: 'string', source_shard: 'string', interest: 'atom' }));

  circuit.applyPatch({ add: added }, { viaOp: 'transform.summarize', wave });
  return { summary: `compressed ${history.length} turns across ${topics.length} topics` };
}

/** Generic logical micro-composition over whatever facts the circuit/history holds (no topic lists). */
export function opTransformCompose({ circuit, ctx, wave }) {
  const { session } = ctx;
  const history = session.history || [];
  // Exclude prior meta-summaries so composition weaves crisp ground facts cleanly
  const facts = history
    .flatMap((h) => h.facts || [])
    .filter((f) => f.sourceShard !== 'session.history' && f.attr !== 'size_about' && f.text);
  const factEntities = [...new Set(facts.map((f) => f.entity).filter(Boolean))];
  const topics = factEntities.length ? factEntities : [...new Set(history.flatMap((h) => h.entities || []))];
  const clean = (s) => lowerLeadUnlessProper(s, ctx.catalog);

  const added = [];
  let thesis = 'Even seemingly separate topics tend to share an underlying pattern';
  let bridge = '';
  let synthesis = '';

  if (topics.length >= 2 && facts.length >= 2) {
    const f1 = facts.find((f) => f.entity === topics[0]) || facts[0];
    const f2 = facts.find((f) => f.entity && f.entity !== f1?.entity) || facts[1];
    thesis = `Tracing the thread across ${topics.slice(0, 4).join(', ')}, the shared pattern is that each one rests on a small mechanism that does the visible work`;
    if (f1 && f2) bridge = `From one side, ${clean(f1.text)}; from the other, ${clean(f2.text)}`;
    synthesis = 'Taken together, they place observation and explanation on the same footing: describe the mechanism, then trust the detail it predicts';
  } else if (facts.length) {
    const f1 = facts[0];
    thesis = `Pulling the thread on ${topics[0] || f1.entity || 'the topic at hand'}: ${clean(f1.text)}`;
    if (facts.length > 1) bridge = `Alongside that, ${clean(facts[1].text)}`;
    synthesis = 'Put together, the details line up behind a single mechanism rather than a list of unrelated facts';
  }

  const composedText = [thesis, bridge, synthesis].filter(Boolean).join('. ');
  added.push(circuit.makeWire(circuit.nextId('sf'), 'solve.finding', {
    kind: 'composition',
    entity: topics[0] || 'reflection',
    text: composedText,
    source_shard: 'session.memory+history',
    interest: '5.50',
  }, { kind: 'atom', entity: 'atom', text: 'string', source_shard: 'string', interest: 'atom' }));

  circuit.applyPatch({ add: added }, { viaOp: 'transform.compose', wave });
  return { summary: `composed structured reflection over ${topics.length} entities` };
}

/**
 * The ONE common chat tool every strategy terminates with.
 *
 * Pure with respect to the session: it plans (or reuses) discourse.move wires, realizes them
 * through the discourse.pattern data + agent.pref preferences, and writes the `reply1` wire plus
 * its provenance (`pattern=` per move, `moves=` on the reply). Turn-level session state is owned
 * by the host through `commitTurnToSession`.
 *
 * The declarative pipeline (knowledge/rules/discourse/constraints.sop) runs here for EVERY
 * strategy: pre-realization finding filter (social/meta intents, target coherence, already
 * delivered facts), intent-driven moves (acknowledgement, confirmation, decline), realization
 * through the pattern data with rotation over the pattern ids already used, a post-realization
 * clause guard against verbatim/near-verbatim repeats, and the fallback moves when nothing
 * survives (already-covered, or a short clarifying question).
 */
export function opChatReply({ circuit, ctx, wave }) {
  const { realizer, session, rng } = ctx;
  const prefs = ctx.prefs || ctx.catalog?.prefs || null;
  const style = resolveReplyStyle(prefs, circuit);
  const repeatPolicy = String(prefString(prefs, 'pref.repeat', 'vary'));
  const ackPolicy = String(prefString(prefs, 'pref.acknowledgments', 'warm'));
  const clarifyPolicy = String(prefString(prefs, 'pref.clarifications', 'eager'));
  const constraints = ctx.discoursePolicy || loadDiscourseConstraints();
  const tone = style.tone;

  // Request-type turns (proofread / summarize / rewrite / outline / extract) dispatch their tool
  // here, so EVERY strategy answers them the same way: the intent names the capability in its
  // `arg.cap` payload (knowledge/rules/intent/patterns.sop) and the tool publishes the artifact,
  // which the move plan below then answers with instead of prose. The dispatch is idempotent per
  // tool, so a strategy or decision-table plan that already ran it is a no-op.
  ctx.rewriters?.['intent.dispatch']?.({ circuit, args: {}, ctx, wave });

  const intents = turnIntents(circuit);
  // A pre-resolved turn or standing preference owns the answer shape. Bare callers of this op
  // can still use the legacy numeric cue if they did not run the shared intent and plan layer.
  const legacyCues = style.answerFormat === null && !intents.wires.length
    ? circuit.byType('lex.cue').filter((w) => attrFirst(w, 'kind') === 'intent')
    : [];
  const legacyFinal = style.answerFormat === null && (
    legacyCues.some((w) => attrFirst(w, 'value') === 'final_answer')
    || intents.wires.some((w) => attrFirst(w, 'kind') === 'instruct' && attrFirst(w, 'arg.style') === 'word_only')
  );
  const format = style.answerFormat || (legacyCues.some((w) => attrFirst(w, 'value') === 'number_only') ? 'number_only' : null);
  const strictFormat = ['one_word', 'number_only'].includes(format);
  const finalAnswer = (strictFormat && (
    intents.kinds.includes('ask_question')
    || circuit.byType('turn.question').some((question) =>
      ['ask_prop', 'ask_def', 'ask_count', 'verify_ability', 'verify_prop'].includes(attrFirst(question, 'kind')))
    || circuit.byType('solve.finding').some(isScalarUtilityFinding)
  )) || legacyFinal;
  const exemptions = turnExemptions({ circuit, intents });
  if (finalAnswer) exemptions.add('final_answer');

  const turn = turnTargets({ circuit, session, text: ctx.text || '', catalog: ctx.catalog });
  if (turn.targets.size === 0) exemptions.add('no_targets');

  // ---- 1. Pre-realization finding filter -------------------------------------
  const filter = filterFindings({ circuit, constraints, turn, exemptions, session, repeatPolicy });
  const standaloneReplyRule = constraints.find((rule) => rule.onlyIntent.length && rule.answersTurn
    && rule.onHit === 'emit_move' && constraintApplies(rule, { intents, exemptions }));
  const acknowledgesName = circuit.byType('solve.finding').some((finding) =>
    filter.kept.has(finding.id) && attrFirst(finding, 'kind') === 'remembered'
      && attrFirst(finding, 'attr') === 'name');

  // A verbatim artifact turn answers with the artifact and nothing else: no intent-driven
  // acknowledgement/confirmation/decline move may be prepended to it.
  const verbatimArtifact = verbatimArtifactReply(style, circuit) && primaryArtifactIds(circuit).length > 0;
  const bareMove = strictFormat && finalAnswer && !verbatimArtifact && !standaloneReplyRule
    ? bareAnswerMove(circuit, turn, filter.dropped, format) : null;

  // ---- 2. Intent-driven moves (acknowledge / confirm / decline) ---------------
  const plannedByPolicy = [];
  const protectedTexts = new Set();
  if (verbatimArtifact) {
    for (const id of primaryArtifactIds(circuit)) {
      const finding = circuit.get(id);
      if (attrFirst(finding, 'kind') === EMPTY_EXTRACTION_KIND) protectedTexts.add(clauseKey(findingText(finding)));
    }
  }
  for (const rule of (verbatimArtifact || bareMove ? [] : constraints)) {
    if (standaloneReplyRule && rule !== standaloneReplyRule) continue;
    if (rule.onHit !== 'emit_move' || !rule.emitMove) continue;
    if (rule.emitMove === 'greet' && acknowledgesName) continue;
    if (!constraintApplies(rule, { intents, exemptions })) continue;
    if (rule.emitKind && rule.emitKind === 'social_ack' && ackPolicy === 'minimal') continue;
    if (policyMoveEmitted(circuit, rule)) {
      // The shared grounding path already published this move as a finding (before the strategy
      // planned anything). It is still this op's move: adopt it into the plan so the generic
      // planner never says it a second time, and mark its text protected against the guard.
      const already = circuit.byType('solve.finding')
        .find((f) => attrFirst(f, 'attr', '') === rule.emitMove && attrFirst(f, 'source_shard', '') === 'discourse:policy');
      if (!already) continue;
      protectedTexts.add(clauseKey(findingText(already)));
      plannedByPolicy.push({
        move: rule.emitMove,
        refIds: [already.id],
        patternId: attrFirst(already, 'source_wire', '').replace('discourse:', '') || null,
      });
      continue;
    }
    const fact = rule.emitMove === 'epistemic_confirm'
      ? lastGroundedFact(session, { text: ctx.text || '' })
      : null;
    if (rule.emitMove === 'epistemic_confirm' && !fact
      && circuit.byType('solve.finding').some((f) => attrFirst(f, 'kind') === 'confirmation')) continue;
    const finding = emitPolicyFinding({
      circuit,
      wave,
      rule,
      realizer,
      session,
      rng,
      tone: ackPolicy === 'concise' ? 'neutral' : tone,
      slotValues: {
        fact: fact ? lowerLeadUnlessProper(fact.text, ctx.catalog) : '',
        topic: [...turn.targets][0] || session.focus?.[0] || '',
        user_name: session.userName || '',
        user_comma: session.userName ? `, ${session.userName}` : '',
        user_prefix: session.userName ? ` ${session.userName}` : '',
      },
      conditions: rule.emitMove === 'greet'
        ? (session.userName ? ['has_name'] : ['no_name'])
        : rule.emitMove === 'epistemic_confirm'
          ? (fact ? [] : ['no_claim'])
          : (rule.emitMove === 'clarify' && session.focus?.length ? ['topic_available'] : []),
    });
    if (!finding) continue;
    circuit.applyPatch({ add: [finding] }, { viaOp: 'chat.reply', wave });
    protectedTexts.add(clauseKey(findingText(finding)));
    plannedByPolicy.push({
      move: rule.emitMove,
      refIds: [finding.id],
      patternId: attrFirst(finding, 'source_wire', '').replace('discourse:', '') || null,
    });
  }

  // ---- 3. Discourse moves: intent-driven ones first, then the planned answer ---
  // A strategy may have planned its own moves. The declarative constraints still apply to them: a
  // move whose material the filter dropped (a social turn, a digression) is retracted, and a plan
  // left without material is no plan at all — this op then plans the turn itself.
  const strategyMoves = circuit.activeByType('discourse.move');
  if (process.env.PB_DEBUG) console.error('[PB] strategyMoves', strategyMoves.map((m) => `${m.id}:${attrFirst(m,'move','')}:${JSON.stringify(attrValues(m,'finding'))}`), 'dropped', [...filter.dropped.entries()].map(([i,r])=>`${i}<-${r.name}`));
  const survives = (m) => {
    if (acknowledgesName && attrFirst(m, 'move') === 'greet') return false;
    const ids = attrValues(m, 'finding');
    return !ids.length || ids.some((id) => !filter.dropped.has(id));
  };
  // A request turn whose tool published an artifact IS that artifact: a move plan the strategy
  // built for the turn (a woven answer about the payload's entities, a teaching acknowledgement)
  // is not the answer, so it is retracted here and the artifact move is planned below. This is a
  // wire test (request intent + published artifact), never a strategy-name test.
  const artifactAnswers = verbatimArtifact && primaryArtifactIds(circuit).length > 0;
  // Only a move that still carries material is a planned move; a surviving move with no findings
  // (a closing question, a greeting) rides along with it and is dropped with it.
  const standaloneReply = Boolean(standaloneReplyRule && plannedByPolicy.length);
  // A selected request op supplies the answer to its plan step. Keep its provenance independent
  // of the evidence shard, and let the shared reply prefer it over a strategy's generic moves.
  const goalSteps = new Set(attrValues(circuit.byType('plan.goal')[0], 'steps'));
  const plannedCaps = new Set(circuit.byType('plan.step')
    .filter((step) => goalSteps.has(step.id) && attrFirst(step, 'status') === 'done')
    .map((step) => attrFirst(step, 'cap', '')));
  const requestAnswerIds = circuit.activeByType('solve.finding')
    .filter((finding) => filter.kept.has(finding.id)
      && attrFirst(finding, 'source_op')
      && plannedCaps.has(attrFirst(finding, 'source_op')))
    .map((finding) => finding.id);
  const requestMove = requestAnswerIds.length ? { move: 'answer_primary', refIds: requestAnswerIds } : null;
  const existingMoves = artifactAnswers || bareMove || standaloneReply || requestMove
    ? []
    : strategyMoves.filter((m) => survives(m) && attrValues(m, 'finding').length);
  const unusedMoves = strategyMoves.filter((m) => !existingMoves.includes(m));
  if (unusedMoves.length) {
    circuit.applyPatch({ retract: unusedMoves.map((m) => m.id) }, { viaOp: 'chat.reply', wave });
  }
  let moveWires = existingMoves;
  let planned = false;

  if (!moveWires.length) {
    const plannedMoves = standaloneReply ? [] : bareMove ? [bareMove] : requestMove ? [requestMove] : planDiscourseMoves({
      circuit,
      session,
      style,
      finalAnswer,
      excludeIds: new Set([...filter.dropped.keys()]),
      nothingResolved: turn.nothingResolved,
      allRepeatBlocked: filter.repeatBlocked,
    });
    const allMoves = [
      ...plannedByPolicy.map((m) => ({ ...m, order: 0 })),
      // A move the constraint data already emitted (a greeting, an acknowledgement) is never
      // planned a second time by the generic planner.
      ...plannedMoves
        .filter((m) => !plannedByPolicy.some((p) => p.move === m.move))
        .map((m) => ({
          move: m.move,
          topic: m.topic,
          refIds: m.refIds,
          // Provenance flows from the finding a strategy published: a policy move already
          // realized a discourse.pattern, so the planned move carries that id (rotation sees it
          // next turn).
          patternId: m.refIds.map((id) => attrFirst(circuit.get(id), 'source_wire', ''))
            .find((sw) => String(sw).startsWith('discourse:'))?.replace('discourse:', '') || undefined,
        })),
    ];
    moveWires = allMoves.map((m, idx) => circuit.makeWire(circuit.nextId('dm'), 'discourse.move', {
      order: String(idx + 1),
      move: m.move,
      topic: m.topic || undefined,
      pattern: m.patternId || undefined,
      finding: m.refIds.map((id) => `$${id}`),
    }, { order: 'atom', move: 'atom', topic: 'atom', pattern: 'atom', finding: 'ref' }));
    circuit.applyPatch({ add: moveWires }, { viaOp: 'chat.reply', wave });
    planned = true;
  } else if (plannedByPolicy.length) {
    // A strategy planned its own moves. The intent-driven acknowledgements are still this op's
    // business (the discourse.constraint data decided them), so they lead the plan and the
    // strategy's own moves are renumbered after them. A move the policy already emitted (a
    // greeting, say) is not said twice: the strategy's copy is retracted.
    const shadowed = existingMoves.filter((m) => plannedByPolicy.some((p) => p.move === attrFirst(m, 'move', '')));
    if (shadowed.length) circuit.applyPatch({ retract: shadowed.map((m) => m.id) }, { viaOp: 'chat.reply', wave });
    const keptMoves = existingMoves.filter((m) => !shadowed.includes(m));
    const policyWires = plannedByPolicy.map((m, idx) => circuit.makeWire(circuit.nextId('dm'), 'discourse.move', {
      order: String(idx + 1),
      move: m.move,
      pattern: m.patternId || undefined,
      finding: m.refIds.map((id) => `$${id}`),
    }, { order: 'atom', move: 'atom', pattern: 'atom', finding: 'ref' }));
    for (const m of keptMoves) {
      circuit.rewriteWire(m.id, { order: String(Number(attrFirst(m, 'order', 1)) + policyWires.length) }, { replace: false, wave });
    }
    circuit.applyPatch({ add: policyWires }, { viaOp: 'chat.reply', wave });
    moveWires = [...policyWires, ...keptMoves];
  }

  const realized = realizer.realize({
    circuit,
    moveWires,
    session,
    rng,
    catalog: ctx.catalog,
    prefs: style,
    discipline: finalAnswer ? 'final' : 'normal',
    // A verbatim artifact request owns its own length (the resolved constraint), so the
    // final-answer 2-sentence discipline does not truncate it.
    maxSentences: finalAnswer && !verbatimArtifact ? 2 : style.maxSentences,
    recentPatterns: style.rotationWindow > 0 ? recentPatternIds(session, style.rotationWindow) : null,
  });

  if (planned) {
    for (const use of realized.uses) {
      circuit.rewriteWire(use.move, { pattern: [use.pattern] }, { replace: false, wave });
    }
  }

  // ---- 4. Post-realization clause guard --------------------------------------
  for (const sentence of realized.protectedSentences || []) protectedTexts.add(clauseKey(sentence));
  const guard = guardClauses({
    sentences: realized.sentences,
    constraints,
    session,
    exemptions,
    repeatPolicy,
    protectedTexts,
  });

  if (process.env.PB_DEBUG) console.error('[PB] realized', JSON.stringify(realized.sentences), 'kept', JSON.stringify(guard.kept), 'dropped', guard.droppedCount);
  // A laid-out reply (outline/extract lines, a verbatim artifact) is joined line by line; the
  // whitespace flattening below would otherwise collapse the newlines the layout carries.
  let replyText = verbatimArtifact
    ? guard.kept.map((s) => String(s).trim()).filter(Boolean).join('\n')
    : guard.kept.join(' ').replace(/\s+/g, ' ').trim();

  // ---- 5. Fallback moves: nothing left to say ---------------------------------
  if (!replyText && !finalAnswer) {
    // A turn whose referent never resolved asks a short clarifying question (the constraint data
    // named `clarify` for exactly this state); everything else that ran dry has already been said.
    const fallbackMove = turn.nothingResolved && clarifyPolicy !== 'minimal'
      ? 'clarify'
      : ((guard.droppedCount || filter.repeatBlocked) ? 'already_covered'
        : (clarifyPolicy !== 'minimal' ? 'clarify' : null));
    if (fallbackMove) {
      const used = recentPatternIds(session, 6);
      const slots = {
        topic: session.focus?.[0] || [...turn.targets].find((t) => t !== 'assistant' && t !== 'user') || 'that',
        raw_token: firstUnresolvedToken(ctx.text || '', ctx.catalog),
      };
      const conditions = (fallbackMove === 'clarify' && !turn.nothingResolved
        && (session.focus?.length || turn.targets.size)) ? ['topic_available'] : [];
      const rendered = renderPolicyMove({ realizer, move: fallbackMove, rng, slots, conditions, used, tone });
      if (rendered) {
        const wire = circuit.makeWire(circuit.nextId('dm'), 'discourse.move', {
          order: '1',
          move: fallbackMove,
          pattern: rendered.patternId,
        }, { order: 'atom', move: 'atom', pattern: 'atom' });
        circuit.applyPatch({ add: [wire] }, { viaOp: 'chat.reply', wave });
        moveWires = [...moveWires, wire];
        replyText = rendered.text;
      }
    }
  }

  const replyWire = circuit.makeWire('reply1', 'chat.reply', {
    text: replyText,
    moves: moveWires.map((w) => `$${w.id}`),
  }, { text: 'string', moves: 'ref' });
  circuit.addWire(replyWire, { viaOp: 'chat.reply', wave });

  // The turn is answered, so the goal is no longer being solved — unless the plan layer already
  // declared it `blocked` (no op provides what a step requires): that verdict is the reason the
  // answer is a capability gap, and overwriting it here would erase the finding.
  const goal = circuit.byType('plan.goal')[0];
  if (goal && attrFirst(goal, 'status') !== 'blocked') {
    circuit.rewriteWire(goal.id, { status: ['ready'] }, { replace: false, wave });
  }

  return {
    summary: `realized ${moveWires.length} discourse moves (dropped ${filter.dropped.size} findings, ${guard.droppedCount} repeated clauses)`,
  };
}

/** First content token of the turn that resolves to nothing in the catalog — the clarify anchor. */
function firstUnresolvedToken(text, catalog = null) {
  const words = String(text ?? '').split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean);
  for (const word of words) {
    const low = word.toLowerCase();
    if (STOP_WORDS.has(low) || low.length < 3) continue;
    if (catalog && catalog.lookup && catalog.lookup(low)) continue;
    return word;
  }
  return words[0] || 'that';
}

const committedTurns = new WeakMap();

/**
 * Host-owned turn commit: the one place that writes turn-level session state.
 * Reads the winning circuit's `reply1` wire plus its active `discourse.move` wires, and is
 * idempotent per circuit. Consecutive turns with identical text still have distinct provenance.
 */
export function commitTurnToSession(session, circuit, { text = '', replyText = null } = {}) {
  if (!session || !circuit) return null;
  const replyWire = circuit.get('reply1');
  const reply = replyText !== null && replyText !== undefined
    ? String(replyText)
    : (replyWire ? attrFirst(replyWire, 'text', '') : '');

  session.said = session.said || [];
  session.deliveredSentences = session.deliveredSentences || [];
  session.usedOpeners = session.usedOpeners || [];
  session.history = session.history || [];
  const bySession = committedTurns.get(circuit) || new WeakMap();
  committedTurns.set(circuit, bySession);
  const priorCommit = bySession.get(session);
  const turnIndex = priorCommit ?? nextSessionTurnNumber(session);
  const previousEntry = priorCommit ? session.history.find((entry) => entry.sourceTurn === priorCommit) : null;
  if (priorCommit && !previousEntry) return null;

  // Anti-repeat: replace this turn's delivered sentences rather than appending blindly.
  const turnSentences = splitSentencesClean(reply).map((s) => {
    const t = s.trim();
    return (t.endsWith('.') ? t.slice(0, -1) : t).toLowerCase().trim();
  });
  session.deliveredSentences = session.deliveredSentences.filter((s) => !turnSentences.includes(s));
  for (const s of turnSentences) {
    if (s.length >= 6 && !session.deliveredSentences.includes(s)) session.deliveredSentences.push(s);
  }
  if (session.deliveredSentences.length > 200) session.deliveredSentences = session.deliveredSentences.slice(-200);

  // Delivered facts come from the materials the moves actually referenced.
  const moveWires = circuit.activeByType('discourse.move');
  const referenced = new Set(moveWires.flatMap((m) => attrValues(m, 'finding')));
  const saidKeys = new Set(session.said.map((s) => `${s.entity}|${s.key}|${s.val}`));
  const deliveredFacts = [];
  for (const f of circuit.byType('solve.finding')) {
    if (!referenced.has(f.id)) continue;
    const entity = attrFirst(f, 'entity', '');
    const attr = attrFirst(f, 'attr', '');
    const val = attrFirst(f, 'val', '');
    const fText = attrFirst(f, 'text', '');
    const kind = attrFirst(f, 'kind', '');
    // An artifact (a proofread/outline/summary line) is not a knowledge triple: its attr/val are
    // line markers and rule ids, so it never enters session.said.
    const isArtifact = ARTIFACT_KINDS.has(kind) || TEXT_TRACE_KINDS.has(kind)
      || circuit.get(attrFirst(f, 'artifact'))?.type === 'text.artifact';
    if (!isArtifact && entity && attr && val) {
      const key = `${entity}|${attr}|${val}`;
      if (!saidKeys.has(key)) {
        saidKeys.add(key);
        session.said.push({ entity, key: attr, val });
      }
    }
    if (fText && !isArtifact
      && !['remembered', 'unknown_entity', 'missing_attribute', 'summary', 'composition'].includes(kind)) {
      deliveredFacts.push({ entity, attr, text: fText, sourceShard: attrFirst(f, 'source_shard', '') });
    }
  }

  // The artifact this turn delivered, so a follow-up ("now make it more formal") can resolve its
  // payload from it: `extract_payload`/`resolvePayload` read session.lastArtifact.
  const goal = requestGoal(circuit);
  const replyRefs = new Set(replyFindingIds(circuit));
  const artifactIds = primaryArtifactIds(circuit, attrValues(replyWire, 'moves').length ? replyRefs : null)
    .filter((id) => attrFirst(circuit.get(id), 'kind') !== EMPTY_EXTRACTION_KIND);
  const lastArtifact = captureDeliveredArtifact({ circuit, reply, goal, turn: turnIndex, legacyIds: artifactIds });
  if (lastArtifact && (session.lastArtifact?.sourceTurn ?? 0) <= turnIndex) session.lastArtifact = lastArtifact;
  const taskOutcome = captureTaskOutcome({ circuit, goal, reply, request: text, turn: turnIndex, artifact: lastArtifact });

  const entities = [...new Set(circuit.byType('turn.entity')
    .filter((e) => attrFirst(e, 'known') === 'true')
    .map((e) => attrFirst(e, 'name')))];

  // What this turn delivered, for the declarative anti-repeat constraints: the clause texts, the
  // discourse.pattern ids (pattern rotation) and the provenance wires (source_wire deny rule).
  // A strategy that composes its own reply (guided-synthesis, beam-kernel, …) writes the finding
  // text into the reply without a move↔finding ref, so a finding whose text IS one of the delivered
  // sentences counts as delivered too — that is what makes rotation work on every strategy.
  const deliveredTexts = new Set(turnSentences.map((s) => clauseKey(s)));
  const wasDelivered = (f) => {
    if (referenced.has(f.id)) return true;
    const t = attrFirst(f, 'text', '');
    if (!t) return false;
    if (deliveredTexts.has(clauseKey(t))) return true;
    return splitSentencesClean(t).some((s) => deliveredTexts.has(clauseKey(s)));
  };
  const deliveredFindings = circuit.byType('solve.finding').filter(wasDelivered);
  const userIdentity = circuit.byType('turn.claim').some((claim) => attrFirst(claim, 'kind') === 'user_name')
    || deliveredFindings.some((finding) => attrFirst(finding, 'attr') === 'user_identity');
  session.deliveredLog = session.deliveredLog || [];
  const deliveredEntry = {
    turn: turnIndex,
    sentences: turnSentences,
    patterns: [...new Set([
      ...moveWires.map((m) => attrFirst(m, 'pattern', '')),
      ...deliveredFindings.map((f) => String(attrFirst(f, 'source_wire', '')).replace('discourse:', '')),
    ].filter((p) => p && p.startsWith('d.')))],
    sources: [...new Set(deliveredFindings.map((f) => attrFirst(f, 'source_wire', '')).filter(Boolean))],
  };
  session.deliveredLog = session.deliveredLog.filter((e) => e.turn !== turnIndex).concat([deliveredEntry]).slice(-40);
  session.deliveredSources = [...new Set([...(session.deliveredSources || []), ...deliveredEntry.sources])].slice(-200);

  // Remember the request's bound cast even when a grounded story lacked source
  // material, so a request to invent something can retain the same subject.
  const narrativeGoal = circuit.byType('plan.goal')
    .find((wire) => attrFirst(wire, 'kind') === 'compose_narrative');
  const narrativeIntent = circuit.get(attrFirst(narrativeGoal, 'intents'));
  const cast = attrFirst(narrativeIntent, 'arg.cast', '');
  const narrativeFinding = deliveredFindings.find((finding) =>
    ['narrative_result', 'compose_story', 'compose_thin'].includes(attrFirst(finding, 'kind')));
  const outcome = attrFirst(narrativeFinding, 'kind', '');
  const narrative = ['request', 'revision'].includes(attrFirst(narrativeIntent, 'arg.style'))
    ? {
      topic: attrFirst(narrativeIntent, 'target', ''),
      cast,
      name: attrFirst(narrativeIntent, 'arg.name', ''),
      trait: attrFirst(narrativeIntent, 'arg.trait', ''),
      heroic: attrFirst(narrativeIntent, 'arg.heroic', ''),
      audience: attrFirst(narrativeIntent, 'arg.audience', ''),
      style: attrFirst(narrativeIntent, 'arg.style'),
      mode: outcome === 'narrative_result' ? 'fiction' : outcome === 'compose_story'
        ? 'grounded' : attrFirst(narrativeIntent, 'arg.mode', ''),
      pages: attrFirst(narrativeIntent, 'arg.pages', ''),
      words: attrFirst(narrativeIntent, 'arg.words', ''),
      arc: attrFirst(narrativeFinding, 'arc', ''),
      opening: attrFirst(narrativeFinding, 'opening', ''),
      protagonist: attrFirst(narrativeFinding, 'protagonist', ''),
      deliveredText: attrFirst(narrativeFinding, 'text', ''),
      wordCount: wordTokens(attrFirst(narrativeFinding, 'text', '')).length,
      outcome,
    }
    : null;

  const primaryIntent = circuit.get(attrFirst(circuit.byType('plan.goal')[0], 'intents'));
  const task = attrFirst(primaryIntent, 'kind') === 'summarize'
    ? { kind: 'summarize', delivered: deliveredFindings.some((finding) => attrFirst(finding, 'kind') === 'summary_result') }
    : null;

  const last = previousEntry;
  if (last) {
    // A repeated commit of the same circuit merges that turn's evidence.
    if (reply) last.replyText = reply;
    const facts = last.facts || [];
    const seen = new Set(facts.map((f) => `${f.entity}|${f.attr}|${f.text}`));
    for (const f of deliveredFacts) {
      if (seen.has(`${f.entity}|${f.attr}|${f.text}`)) continue;
      seen.add(`${f.entity}|${f.attr}|${f.text}`);
      facts.push(f);
    }
    last.facts = facts;
    last.entities = [...new Set([...(last.entities || []), ...entities])];
    if (lastArtifact) last.lastArtifact = lastArtifact;
    if (userIdentity) last.userIdentity = true;
    if (narrative) last.narrative = narrative;
    if (task) last.task = task;
    if (taskOutcome) last.taskOutcome = taskOutcome;
    return last;
  }

  const entry = { userText: text, replyText: reply, sourceTurn: turnIndex, entities, facts: deliveredFacts };
  if (userIdentity) entry.userIdentity = true;
  if (lastArtifact) entry.lastArtifact = lastArtifact;
  if (narrative) entry.narrative = narrative;
  if (task) entry.task = task;
  if (taskOutcome) entry.taskOutcome = taskOutcome;
  bySession.set(session, turnIndex);
  session.turnCount = turnIndex;
  session.history.push(entry);
  return entry;
}
