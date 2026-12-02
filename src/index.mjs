import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from './core/circuit.mjs';
import { createTurnTrace } from './core/turn-trace.mjs';
import { createRng } from './core/rng.mjs';
import { SchemaValidator } from './core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from './core/sop.mjs';
import { commitWireTurn, materializeSessionInputs } from './core/session-artifacts.mjs';
import { KnowledgeCatalog } from './knowledge/catalog.mjs';
import { applyStatePrefIntents, effectivePrefs, PreferenceStore } from './knowledge/preferences.mjs';
import { ensureWorkingSet } from './knowledge/semantic-prefetch.mjs';
import { VsaIndex } from './vsa/index.mjs';
import { createNluReader, splitSentencesClean } from './nlu/reader.mjs';
import { DiscourseRealizer } from './realize/realizer.mjs';
import { updateQudFromReply } from './rewriters/episodic-qud.mjs';
import { createRewriterRegistry } from './rewriters/index.mjs';
import { loadIntentPatterns } from './rewriters/intent.mjs';
import { captureInternetSearch } from './rewriters/internet-search.mjs';
import {
  GOAL_MAPS_FILE,
  OP_SCHEMA_FILE as PLAN_OP_SCHEMA_FILE,
  PLAN_TEMPLATES_FILE,
  INTENT_SCHEMA_FILE,
  capabilityVocabulary,
  intentKindVocabulary,
  loadGoalData,
  loadOpCapabilities,
} from './rewriters/planner.mjs';
import { commitTurnToSession, loadDiscourseConstraints } from './rewriters/transforms.mjs';
import { bindCircuit } from './strategies/shared-grounding.mjs';
import { BeamKernelStrategy } from './strategies/beam-kernel.mjs';
import { DecisionTableEngine } from './strategies/decision-table.mjs';
import { EnsembleStrategy } from './strategies/ensemble.mjs';
import { EpisodicQudStrategy } from './strategies/episodic-qud.mjs';
import { GuidedSynthesisStrategy } from './strategies/guided-synthesis.mjs';
import { HornRegressionStrategy } from './strategies/horn-regression.mjs';
import { admitWireTurn, compileWireTurn } from './strategies/wire.mjs';

const KNOWLEDGE_FILE = (name) => fileURLToPath(new URL(`../knowledge/${name}`, import.meta.url));
const RULE_FILE = (name) => fileURLToPath(new URL(`../knowledge/rules/${name}`, import.meta.url));
const SCHEMA_FILE = (name) => fileURLToPath(new URL(`../schemas/${name}`, import.meta.url));

export const OPS_FILE = KNOWLEDGE_FILE('tools/ops.sop');
const SYNTAX_SCHEMA_FILE = fileURLToPath(new URL('../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url));

export const DEFAULT_STRATEGY = 'wire';
export const LEGACY_STRATEGIES = ['ensemble', 'decision-table', 'beam-kernel', 'horn-regression', 'guided-synthesis', 'episodic-qud'];
export const AVAILABLE_STRATEGIES = [DEFAULT_STRATEGY, ...LEGACY_STRATEGIES];
export const AVAILABLE_STORAGES = ['memory', 'sqlite'];

/**
 * Append-only mined overlays (`knowledge/rules/<family>/mined.sop`).
 *
 * `tools/validate-candidates.mjs` promotes a candidate wire into exactly these files, and never
 * into a hand-authored one. Each is loaded AFTER its hand-authored base file, so promotion needs
 * no code change and no new branch per rule family: the base data stays authoritative, the mined
 * file only appends. Absent files are a no-op, so a checkout with nothing promoted is unchanged.
 *
 * Family -> live file -> wire types it may contain:
 *   discourse   knowledge/rules/discourse/mined.sop   discourse.constraint
 *   retrieval   knowledge/rules/retrieval/mined.sop   salience.rule
 *   intent      knowledge/rules/intent/mined.sop      intent.pattern + core.word cues
 *   preferences knowledge/preferences/mined.sop       agent.pref (PreferenceStore loads the dir)
 */
export const MINED_RULE_FILES = {
  discourse: RULE_FILE('discourse/mined.sop'),
  retrieval: RULE_FILE('retrieval/mined.sop'),
  intent: RULE_FILE('intent/mined.sop'),
  preferences: KNOWLEDGE_FILE('preferences/mined.sop'),
};

/**
 * The mined overlay paths this process reads. `SOP_MINED_DIR` redirects them to a staging
 * directory so `tools/validate-candidates.mjs` can measure a candidate batch WITHOUT writing to
 * the live append-only files (a failed batch must never leak into `knowledge/`). Unset — the
 * normal case — the live paths above are used.
 */
export function minedRuleFiles() {
  const dir = process.env.SOP_MINED_DIR;
  if (!dir) return MINED_RULE_FILES;
  return {
    discourse: join(dir, 'discourse.sop'),
    retrieval: join(dir, 'retrieval.sop'),
    intent: join(dir, 'intent.sop'),
    preferences: join(dir, 'preferences.sop'),
  };
}

/** Hand-authored discourse constraints + the mined appendix (identical data when nothing is promoted). */
function loadDiscoursePolicy() {
  const base = loadDiscourseConstraints();
  const mined = minedRuleFiles().discourse;
  if (!existsSync(mined)) return base;
  return [...base, ...loadDiscourseConstraints({ filePath: mined })];
}

/** Hand-authored intent patterns + the mined appendix (the interpreter sorts by priority itself). */
function loadIntentPatternsWithMined() {
  const base = loadIntentPatterns();
  const mined = minedRuleFiles().intent;
  if (!existsSync(mined)) return base;
  return [...base, ...loadIntentPatterns({ filePath: mined })];
}

const STRATEGY_ALIASES = new Map([
  ['wire', DEFAULT_STRATEGY],
  ['legacy', 'ensemble'],
  ['6', 'ensemble'],
  ['ens', 'ensemble'],
  ['ensemble', 'ensemble'],
  ['1', 'decision-table'],
  ['dt', 'decision-table'],
  ['decision', 'decision-table'],
  ['decision-table', 'decision-table'],
  ['2', 'beam-kernel'],
  ['beam', 'beam-kernel'],
  ['kernel', 'beam-kernel'],
  ['beam-kernel', 'beam-kernel'],
  ['3', 'horn-regression'],
  ['horn', 'horn-regression'],
  ['reg', 'horn-regression'],
  ['regression', 'horn-regression'],
  ['horn-regression', 'horn-regression'],
  ['4', 'guided-synthesis'],
  ['guided', 'guided-synthesis'],
  ['gs', 'guided-synthesis'],
  ['synth', 'guided-synthesis'],
  ['guided-synthesis', 'guided-synthesis'],
  ['5', 'episodic-qud'],
  ['episodic', 'episodic-qud'],
  ['qud', 'episodic-qud'],
  ['eq', 'episodic-qud'],
  ['episodic-qud', 'episodic-qud'],
]);

export function resolveStrategyName(input) {
  const key = String(input ?? '').trim().toLowerCase();
  const canonical = STRATEGY_ALIASES.get(key);
  if (!canonical) {
    throw new Error(`Unknown strategy "${input}". Choose one of: ${AVAILABLE_STRATEGIES.join(', ')} (or 1..6 / dt / beam / horn / guided / episodic / ensemble)`);
  }
  return canonical;
}

/**
 * Startup parity between the declarative op catalog (knowledge/tools/ops.sop) and the JS registry:
 * the declared names must equal the registry keys, and exactly one op may declare writes=chat.reply.
 */
export function checkOpDeclarations({ registry, opsFile = OPS_FILE } = {}) {
  const declared = new Set();
  const replyWriters = [];
  const wires = existsSync(opsFile) ? parseSop(readFileSync(opsFile, 'utf8')) : [];
  for (const w of wires) {
    if (w.type !== 'op.decl') continue;
    const name = attrFirst(w, 'name');
    if (!name) continue;
    declared.add(name);
    if (attrValues(w, 'writes').includes('chat.reply')) replyWriters.push(name);
  }

  const registryNames = new Set(Object.keys(registry || {}));
  const missingDeclarations = [...registryNames].filter((n) => !declared.has(n)).sort();
  const missingOps = [...declared].filter((n) => !registryNames.has(n)).sort();

  const problems = [];
  if (missingDeclarations.length) {
    problems.push(`registry ops without an op.decl in knowledge/tools/ops.sop: ${missingDeclarations.join(', ')}`);
  }
  if (missingOps.length) {
    problems.push(`op.decl names without a registry op: ${missingOps.join(', ')}`);
  }
  if (replyWriters.length !== 1) {
    problems.push(`expected exactly one op declaring writes=chat.reply, found ${replyWriters.length}${replyWriters.length ? ` (${replyWriters.join(', ')})` : ''}`);
  }

  return {
    ok: problems.length === 0,
    message: problems.length ? `op.decl parity check failed: ${problems.join('; ')}` : '',
    declared: [...declared].sort(),
    missingDeclarations,
    missingOps,
    replyWriters,
  };
}

export function assertOpDeclarations(opts = {}) {
  const result = checkOpDeclarations(opts);
  if (!result.ok) throw new Error(result.message);
  return result;
}

/**
 * Startup parity for the PLAN layer (docs/design/m8-plan-first.md): the capability data the goal
 * layer searches must be total, so a missing tag or an unprovided requirement fails LOUD here
 * instead of silently opening no goal or blocking a step for no declared reason.
 *
 *   b1  every op in the catalog declares at least one `provides` tag, and every tag is inside the
 *       closed vocabulary of schemas/w.s2a.op.schema.sop (the vocabulary `requires` is drawn from);
 *   b2  every capability tag a plan map or a skeleton template requires is provided by some op, OR
 *       the template that asks for it declares `unsatisfiable=<reason>` — that declaration is the
 *       honest-capability data the gap answer is built from;
 *   b3  every intent kind the intent schema can emit has a `goal.map` row (`for_intent=`), and every
 *       row names a template that exists and an intent kind the schema allows — one routing table,
 *       no silently unplanned kind.
 */
export function checkPlanCapabilities({
  opsFile = OPS_FILE,
  mapsFile = GOAL_MAPS_FILE,
  templatesFile = PLAN_TEMPLATES_FILE,
  opSchemaFile = PLAN_OP_SCHEMA_FILE,
  intentSchemaFile = INTENT_SCHEMA_FILE,
  goalData = null,
  capabilities = null,
} = {}) {
  const vocabulary = new Set(capabilities?.vocabulary
    || capabilityVocabulary({ schemaFile: opSchemaFile }));
  const ops = capabilities?.ops || loadOpCapabilities({ opsFile }).ops;
  const data = goalData || loadGoalData({ mapsFile, templatesFile });
  const intentKinds = intentKindVocabulary({ schemaFile: intentSchemaFile });
  const problems = [];

  const untagged = ops.filter((op) => !op.provides.length).map((op) => op.name).sort();
  if (untagged.length) {
    problems.push(`ops without any provides capability tag in knowledge/tools/ops.sop: ${untagged.join(', ')}`);
  }
  const outsideVocabulary = [...new Set(ops.flatMap((op) => op.provides))]
    .filter((tag) => !vocabulary.has(tag)).sort();
  if (outsideVocabulary.length) {
    problems.push(`capability tags outside the closed vocabulary (schemas/w.s2a.op.schema.sop): ${outsideVocabulary.join(', ')}`);
  }

  const provided = new Set(ops.flatMap((op) => op.provides));
  const templateByName = new Map(data.templates.map((t) => [t.name, t]));
  const unprovided = [];
  for (const template of data.templates) {
    for (const step of template.steps) {
      for (const tag of step.requires) {
        if (provided.has(tag) || template.unsatisfiable) continue;
        unprovided.push(`${template.name} requires ${tag} (no op provides it; declare unsatisfiable=<reason> on the template)`);
      }
    }
  }
  for (const map of data.maps) {
    const template = map.template ? templateByName.get(map.template) : null;
    if (map.template && !template && !map.unsupported) {
      unprovided.push(`goal map ${map.name} names unknown plan template ${map.template}`);
    }
    for (const tag of map.requires) {
      if (provided.has(tag) || template?.unsatisfiable) continue;
      unprovided.push(`goal map ${map.name} requires ${tag} (no op provides it; declare unsatisfiable=<reason> on its template)`);
    }
  }
  if (unprovided.length) problems.push(...unprovided.sort());

  const mapped = new Set(data.maps.flatMap((map) => map.forIntent));
  const unmapped = intentKinds.filter((kind) => !mapped.has(kind)).sort();
  if (unmapped.length) {
    problems.push(`intent kinds without a goal.map row in knowledge/rules/plan/goal-maps.sop: ${unmapped.join(', ')}`);
  }
  const unknownKinds = data.maps
    .flatMap((map) => map.forIntent.filter((kind) => !intentKinds.includes(kind)).map((kind) => `${kind} (${map.name})`))
    .sort();
  if (unknownKinds.length) {
    problems.push(`goal.map rows naming intent kinds the schema does not allow: ${unknownKinds.join(', ')}`);
  }
  const noOwner = data.maps.filter((map) => !map.unsupported
    && (!map.template || !map.kind)).map((map) => map.name).sort();
  if (noOwner.length) {
    problems.push(`goal.map rows that neither open a goal (kind+template) nor declare unsupported=<reason>: ${noOwner.join(', ')}`);
  }

  return {
    ok: problems.length === 0,
    message: problems.length ? `plan capability parity check failed: ${problems.join('; ')}` : '',
    ops: ops.map((op) => op.name).sort(),
    vocabulary: [...vocabulary].sort(),
    intentKinds: [...intentKinds].sort(),
    unmapped,
    untagged,
    unprovided: unprovided.sort(),
  };
}

export function assertPlanCapabilities(opts = {}) {
  const result = checkPlanCapabilities(opts);
  if (!result.ok) throw new Error(result.message);
  return result;
}

function createStrategyEngine(strategy, { engineFor = null } = {}) {
  // The ensemble is a composition, not a sixth planner: it receives the host's engine factory so it
  // can run the members of knowledge/rules/ensemble/members.sop without a member list of its own.
  if (strategy === 'ensemble') return new EnsembleStrategy({ engineFor });
  if (strategy === 'decision-table') return new DecisionTableEngine([RULE_FILE('decision-table/tables.sop')]);
  if (strategy === 'beam-kernel') return new BeamKernelStrategy();
  if (strategy === 'horn-regression') return new HornRegressionStrategy();
  if (strategy === 'guided-synthesis') return new GuidedSynthesisStrategy();
  if (strategy === 'episodic-qud') return new EpisodicQudStrategy();
  throw new Error(`Unknown strategy "${strategy}". Expected one of: ${AVAILABLE_STRATEGIES.join(', ')}`);
}

/**
 * Create a sop-to-action Symbolic LLM session/synthesizer.
 * Host-configured `strategy` and `storage` ('memory' | 'sqlite') over 100% pure `.sop` primary files.
 * The wire program accepts additional wire.service declarations in wireServicesSop and
 * opt-in graph.rule SOP keyed by stage name in wireStageRulesSop.
 * Supports live switching via `setStrategy(nameOrAlias)` without losing session memory.
 */
export async function createSynthesizer({
  strategy = DEFAULT_STRATEGY,
  storage = 'memory',
  sqlitePath,
  nluStrategy = 'spacy',
  knowledgeDir,
  cultureDir,
  practicalDir,
  seed = 101,
  externalSop = '',
  nluReader = null,
  internetSearch = null,
  factContext = undefined,
  wireServicesSop = '',
  wireStageRulesSop = undefined,
  vsaIndexPath = process.env.SOP_VSA_INDEX || null,
} = {}) {
  let currentStrategy = resolveStrategyName(strategy);
  let resources;
  let preferences;
  let closing;
  // CLI presentation can read global preferences without opening the legacy store.
  const getPrefs = () => preferences ??= new PreferenceStore({ dir: process.env.SOP_PREFS_DIR || undefined });
  const getCatalog = () => {
    if (resources) return resources.catalog;
    if (closing) throw new Error('Synthesizer is closed');
    const catalog = new KnowledgeCatalog({
      storage, sqlitePath, knowledgeDir, cultureDir, practicalDir,
      preferenceStore: preferences,
      localWorlds: [
        KNOWLEDGE_FILE('knowledge/bridges/topics.sop'),
        KNOWLEDGE_FILE('knowledge/lexicon/cues.sop'),
        KNOWLEDGE_FILE('knowledge/lexicon/wsd-senses.sop'),
      ],
      extraSalienceFiles: [minedRuleFiles().retrieval],
    });
    let vsa;
    try {
      // Semantic fusion and prefetch only belong to the historical catalog path.
      vsa = vsaIndexPath ? VsaIndex.open(vsaIndexPath) : null;
      if (vsa) catalog.attachVsaIndex(vsa);
      if (externalSop) catalog.loadExternalSopText(externalSop, 'external:init');
    } catch (error) {
      try { catalog.close(); } finally { vsa?.close(); }
      throw error;
    }
    resources = { catalog, vsa };
    preferences = catalog.prefs;
    return catalog;
  };
  const closeLegacyResources = () => {
    try { resources?.catalog.close(); } finally { resources?.vsa?.close(); }
  };
  const engineCache = new Map();
  const getOrBuildEngine = (name) => {
    if (!engineCache.has(name)) engineCache.set(name, createStrategyEngine(name, { engineFor: getOrBuildEngine }));
    return engineCache.get(name);
  };

  let legacyRuntime;
  const getLegacyRuntime = () => {
    if (!legacyRuntime) {
      const rewriters = createRewriterRegistry();
      assertOpDeclarations({ registry: rewriters, opsFile: OPS_FILE });
      assertPlanCapabilities();
      legacyRuntime = {
        rewriters,
        realizer: new DiscourseRealizer([RULE_FILE('discourse/patterns.sop')]),
        intentPatterns: loadIntentPatternsWithMined(),
        discoursePolicy: loadDiscoursePolicy(),
      };
    }
    return legacyRuntime;
  };

  const schemaFiles = [
    SCHEMA_FILE('w.s2a.dt.schema.sop'),
    SCHEMA_FILE('w.s2a.blackboard.schema.sop'),
    SCHEMA_FILE('w.s2a.casual.schema.sop'),
    SCHEMA_FILE('w.s2a.culture.schema.sop'),
    SCHEMA_FILE('w.s2a.practical.schema.sop'),
    SCHEMA_FILE('w.s2a.requests.schema.sop'),
    SCHEMA_FILE('w.s2a.wsd.schema.sop'),
    SCHEMA_FILE('w.s2a.kernel.schema.sop'),
    SCHEMA_FILE('w.s2a.pref.schema.sop'),
    SCHEMA_FILE('w.s2a.op.schema.sop'),
    SCHEMA_FILE('w.s2a.intent.schema.sop'),
    SCHEMA_FILE('w.s2a.salience.schema.sop'),
    SCHEMA_FILE('w.s2a.discourse.schema.sop'),
    SCHEMA_FILE('w.s2a.ensemble.schema.sop'),
    SCHEMA_FILE('w.s2a.wire.schema.sop'),
    SCHEMA_FILE('w.s2a.wire-stage.schema.sop'),
    SCHEMA_FILE('w.s2a.fact-wire.schema.sop'),
    ...(existsSync(SYNTAX_SCHEMA_FILE) ? [SYNTAX_SCHEMA_FILE] : []),
  ].filter((p) => existsSync(p));
  const schemaValidator = new SchemaValidator(schemaFiles);
  let wireProgram;
  let wireSchemaRevision;
  const getWireProgram = () => {
    if (wireSchemaRevision !== schemaValidator.revision) {
      wireProgram = compileWireTurn(wireStageRulesSop, { schemaValidator });
      wireSchemaRevision = schemaValidator.revision;
    }
    return wireProgram;
  };
  if (currentStrategy === DEFAULT_STRATEGY || wireStageRulesSop !== undefined) getWireProgram();
  if (currentStrategy !== DEFAULT_STRATEGY) getCatalog();

  const ownReader = !nluReader;
  let reader;
  try {
    reader = nluReader || await createNluReader({ strategy: nluStrategy });
  } catch (error) {
    closeLegacyResources();
    throw error;
  }

  // How many capability expansions one turn may spend on the shared circuit. The goal's own
  // `refine_budget` (default 8, schemas/w.s2a.blackboard.schema.sop) decrements per expansion and
  // blocks the next step when it reaches 0, so this is only the loop's safety net.
  const SHARED_EXPANSION_WAVES = 8;

  /**
   * The turn's PLAN, computed ONCE on the shared circuit before any strategy forks from it
   * (docs/design/m8-plan-first.md, phase C): derive the intents, let the goal layer open the goal
   * and emit its capability-tagged skeleton (knowledge/rules/plan/goal-maps.sop +
   * templates.sop), then expand each skeleton step against the op catalog
   * (`op.decl.provides`) until nothing refinable is left. Members never re-plan over it: they
   * inherit the goal, the steps and the resolved op names, and `chat.reply` executes them through
   * the one shared dispatch.
   *
   * Returns null when the goal layer stood down for the turn (its intent kind is owned by another
   * layer, or the turn carries no request intent at all) — in that case the strategy plans the
   * turn exactly as before.
   */
  const planTurnShared = async (circuit, ctx) => {
    const wave = 0;
    materializeSessionInputs({ circuit, ctx, wave });
    // Bind FIRST: the goal layer is keyed on the turn's intent kinds, and the intent wires are
    // derived from the bound `lex.cue` wires. Binding here (not inside the strategy) is what makes
    // the plan exist before any strategy forks from the shared circuit; `bindCircuit` latches on
    // `turn.meta.bound`, so the strategy's own bind phase and the decision table's `g_bind` group
    // then see the SAME circuit instead of binding it twice.
    bindCircuit(circuit, ctx, wave);
    ctx.trace?.capture('bound syntax and memory', 'shared', circuit);
    await ctx.rewriters['interpret.intent']({ circuit, args: {}, ctx, wave });
    const synthesized = await ctx.rewriters['goal.synthesize']({ circuit, args: {}, ctx, wave });
    // Even a conversational turn without a task goal can carry new instructions. All strategy
    // forks and tools must see the same winning values that are recorded on the shared circuit.
    await ctx.rewriters['plan.resolve_constraints']({ circuit, args: {}, ctx, wave });
    ctx.prefs = effectivePrefs(ctx.catalog.prefs, ctx.session, circuit);
    if (!synthesized?.synthesized) return null;
    let expanded = 0;
    for (let i = 0; i < SHARED_EXPANSION_WAVES; i += 1) {
      const res = await ctx.rewriters['plan.refine_next']({ circuit, args: {}, ctx, wave });
      // A gap is progress too: the step is now blocked and the next step may still expand.
      if (!res?.refined && !res?.gap) break;
      expanded += 1;
    }
    await captureInternetSearch({ circuit, search: ctx.internetSearch, wave });
    return { goal: synthesized.goal, steps: synthesized.steps, expanded };
  };

  async function isPreferenceSentence(sentence) {
    if (!sentence.sop) return false;
    const probe = Circuit.fromSop(sentence.sop);
    const ctx = { text: sentence.text, catalog: getCatalog(), session: {}, intentPatterns: getLegacyRuntime().intentPatterns };
    await getLegacyRuntime().rewriters['lex.bind']({ circuit: probe, ctx, wave: 0, args: {} });
    await getLegacyRuntime().rewriters['interpret.intent']({ circuit: probe, ctx, wave: 0, args: {} });
    const intents = probe.byType('turn.intent');
    return intents.length > 0 && intents.every((intent) => attrFirst(intent, 'arg.pref'));
  }

  // Leading preference sentences supply constraints while the following question supplies the
  // syntax to ground. Keep the full text and all sentence parses available for intent and tools.
  async function readTurn(text) {
    if (splitSentencesClean(text).length < 2 || !reader.parseDiscourse) {
      return { nlu: await reader.parse(text), discourse: null };
    }
    const discourse = await reader.parseDiscourse(text);
    const sentences = discourse.sentences;
    let primary = sentences.find((sentence) => sentence.sop) || sentences[0];
    const question = sentences.findIndex((sentence) => sentence.text?.trimEnd().endsWith('?'));
    if (question > 0 && sentences[question].sop) {
      let i = 0;
      while (i < question && await isPreferenceSentence(sentences[i])) i++;
      if (i === question) primary = sentences[question];
    }
    return { discourse, nlu: {
      engine: primary?.engine || reader.name, text, sop: primary?.sop || null,
      valid: Boolean(primary?.sop), error: primary?.error || null, ms: discourse.ms,
    } };
  }

  const createSession = ({ sessionSeed = seed, initialSession = null } = {}) => {
    const session = initialSession
      ? structuredClone(initialSession)
      : {
        userName: null,
        focus: [],
        said: [],
        usedOpeners: [],
        history: [],
        memory: { likes: [], facts: [] },
      };
    const rng = createRng(sessionSeed);

    async function executeTurn(text, { turnSeed = null, syntaxSopOverride = null, strategyOverride = null, captureStages = false } = {}) {
      const t0 = performance.now();
      const activeName = strategyOverride ? resolveStrategyName(strategyOverride) : currentStrategy;
      if (activeName === DEFAULT_STRATEGY) {
        const executeWireTurn = getWireProgram();
        const trace = captureStages ? createTurnTrace({}) : null;
        const admitted = await admitWireTurn({ text, reader, syntaxSopOverride, session, trace, schemaValidator, factContext, wireServicesSop });
        trace?.record('NLU input to the planner', 'wire', admitted.nlu.sop || '');
        trace?.capture('Admitted syntax and artifact input', 'wire', admitted.circuit);
        const run = executeWireTurn(admitted.circuit, { trace, schemaValidator, admission: admitted.stage });
        const reply = attrFirst(run.circuit.get('reply1'), 'text', '');
        commitWireTurn(session, run.circuit);
        trace?.capture('selected final circuit', 'output', run.circuit);
        return {
          text, strategy: activeName, storage, nlu: admitted.nlu, reply, circuit: run.circuit, waves: run.waves,
          meta: { engine: DEFAULT_STRATEGY, status: run.status, wireStages: run.stages },
          ...(trace && { stages: trace.frames }),
          ms: performance.now() - t0,
        };
      }
      const catalog = getCatalog();
      const { rewriters, realizer, intentPatterns, discoursePolicy } = getLegacyRuntime();
      const activeEngine = getOrBuildEngine(activeName);

      const { nlu: nluRes, discourse } = syntaxSopOverride
        ? { nlu: { engine: 'override', text, sop: syntaxSopOverride, valid: true, ms: 0 }, discourse: null }
        : await readTurn(text);

      const trace = captureStages ? createTurnTrace(rewriters) : null;
      if (trace) {
        for (const [i, sentence] of (discourse?.sentences || []).entries()) {
          trace.record(`NLU sentence ${i + 1}: ${sentence.text}`, 'shared', sentence.sop || '');
        }
        trace.record('NLU input to the planner', 'shared', nluRes.sop || '');
      }

      if (!nluRes.sop) {
        return {
          text,
          strategy: activeName,
          storage,
          nlu: nluRes,
          reply: "I couldn't parse that sentence cleanly — could you rephrase it?",
          circuit: new Circuit(),
          ...(trace && { stages: trace.frames }),
          waves: 0,
          ms: performance.now() - t0,
        };
      }

      let circuit = Circuit.fromSop(nluRes.sop, { viaOp: 'soplang-nlu', wave: 0 });
      const turnRng = turnSeed !== null ? createRng(turnSeed) : rng;

      // One ctx for the whole turn: every op (and every strategy) sees the same effective
      // preferences (global agent.pref store overlaid by this session's stated preferences).
      const turnCtx = {
        text,
        catalog,
        prefs: effectivePrefs(catalog.prefs, session),
        intentPatterns,
        session,
        rng: turnRng,
        realizer,
        rewriters: trace?.operations ?? rewriters,
        trace,
        traceScope: 'shared',
        discoursePolicy,
        discourse,
        nluReader: reader,
        internetSearch,
      };

      // Bounded working-set prefetch (docs/design/attention.md): with a semantic index the intent
      // layer runs before the strategy so the turn's working set can be loaded into the catalog
      // FIRST.
      ensureWorkingSet(circuit, turnCtx);

      // THE PLAN, ONCE (docs/design/m8-plan-first.md): a request initializes a goal, the goal emits
      // a capability-tagged skeleton and the skeleton expands against the op catalog — all on the
      // SHARED circuit, before any strategy forks from it. Strategies then consume the same plan
      // instead of re-planning over it, and a strategy that never learned the goal layer (any of
      // them) still answers a request, because the expansion wrote the op names onto the steps and
      // `chat.reply` runs them through the same `intent.dispatch` it always used.
      await planTurnShared(circuit, turnCtx);

      turnCtx.traceScope = activeName;
      trace?.capture('strategy input', activeName, circuit);
      const runRes = await activeEngine.run(circuit, turnCtx);

      if (runRes?.circuit) circuit = runRes.circuit;

      // The intent layer runs in the shared pipeline for EVERY strategy: the op is pure and reads
      // the bound cues/syntax/features, so re-running it after the strategy's own grounding simply
      // refreshes the standardized turn.intent wires (question kinds are resolved by then).
      await rewriters['interpret.intent']({ circuit, args: {}, ctx: turnCtx, wave: 0 });
      // Host-owned commit of stated preferences: state_pref payloads change the prefs of the next turns.
      applyStatePrefIntents(session, circuit);

      const replyWire = circuit.get('reply1');
      const reply = replyWire ? attrFirst(replyWire, 'text', '') : '';
      updateQudFromReply(session, reply);
      // The host owns turn-level session writes: the chat.reply op itself stays pure.
      commitTurnToSession(session, circuit, { text, replyText: reply });
      trace?.capture('selected final circuit', 'output', circuit);

      return {
        text,
        strategy: activeName,
        storage,
        nlu: nluRes,
        reply,
        circuit,
        waves: runRes?.waves ?? 0,
        features: runRes?.features ?? null,
        meta: { ...runRes?.meta, engine: 'legacy', reference: true },
        workingSet: turnCtx.workingSet ?? null,
        ...(trace && { stages: trace.frames }),
        ms: performance.now() - t0,
      };
    }

    // A turn reads one committed session revision and publishes the next.
    // Readers in other sessions have their own queues.
    let queued = Promise.resolve();
    function turn(text, options = {}) {
      const strategyOverride = options.strategyOverride || currentStrategy;
      const result = queued.then(() => executeTurn(text, { ...options, strategyOverride }));
      queued = result.then(() => undefined, () => undefined);
      return result;
    }

    return {
      session,
      turn,
      getMemory: () => structuredClone(session),
    };
  };

  /** Compare the six reference engines without mutating the live session. */
  async function compareTurn(text, { sessionSnapshot = null, compareSeed = seed } = {}) {
    const catalog = getCatalog();
    const { rewriters, realizer, intentPatterns, discoursePolicy } = getLegacyRuntime();
    const { nlu: nluRes, discourse } = await readTurn(text);
    const out = [];
    let searchResponse;
    const searchOnce = internetSearch && ((input) => {
      searchResponse ??= Promise.resolve().then(() => internetSearch(input));
      return searchResponse;
    });
    for (const st of LEGACY_STRATEGIES) {
      const t0 = performance.now();
      if (!nluRes.sop) {
        out.push({ strategy: st, reply: '(NLU parse failed)', ms: 0, valid: false });
        continue;
      }
      const isoSession = sessionSnapshot
        ? structuredClone(sessionSnapshot)
        : { userName: null, focus: [], said: [], usedOpeners: [], history: [], memory: { likes: [], facts: [] } };
      let circuit = Circuit.fromSop(nluRes.sop, { viaOp: 'soplang-nlu', wave: 0 });
      const eng = getOrBuildEngine(st);
      const cmpCtx = {
        text,
        catalog,
        prefs: effectivePrefs(catalog.prefs, isoSession),
        intentPatterns,
        session: isoSession,
        rng: createRng(compareSeed),
        realizer,
        rewriters,
        discoursePolicy,
        internetSearch: searchOnce,
        discourse,
      };
      // The same PLAN-FIRST step a live turn takes, on this comparison's isolated circuit: a
      // comparison must isolate reasoning over the SAME plan, not whether the request was planned.
      await planTurnShared(circuit, cmpCtx);
      const res = await eng.run(circuit, cmpCtx);
      if (res?.circuit) circuit = res.circuit;
      await rewriters['interpret.intent']({ circuit, args: {}, ctx: cmpCtx, wave: 0 });
      const replyWire = circuit.get('reply1');
      const reply = replyWire ? attrFirst(replyWire, 'text', '') : '';
      const valid = schemaValidator.validate(circuit, { strictUnknownTypes: true }).ok;
      out.push({ strategy: st, reply, ms: performance.now() - t0, valid });
    }
    return { text, nlu: nluRes, results: out, reference: true };
  }

  return {
    get strategy() { return currentStrategy; },
    getStrategy: () => currentStrategy,
    setStrategy(nameOrAlias) {
      const next = resolveStrategyName(nameOrAlias);
      if (next === DEFAULT_STRATEGY) getWireProgram();
      else getCatalog();
      currentStrategy = next;
      return next;
    },
    availableStrategies: () => [...AVAILABLE_STRATEGIES],
    storage,
    get storeStats() { return getCatalog().storeStats; },
    get nluEngine() { return reader.name; },
    async setNluStrategy(nextNlu) {
      if (!ownReader) throw new Error('Cannot switch shared NLU reader');
      const fresh = await createNluReader({ strategy: nextNlu });
      await reader.close();
      reader = fresh;
      return reader.name;
    },
    get catalog() { return getCatalog(); },
    get prefs() { return getPrefs(); },
    get dtEngine() { return getOrBuildEngine('decision-table'); },
    schemaValidator,
    createSession,
    compareTurn,
    validateCircuit: (circuit) => schemaValidator.validate(circuit, { strictUnknownTypes: true }),
    validateReplySyntax: (replyText) => reader.parse(replyText),
    close() {
      closing ??= (async () => {
        try { closeLegacyResources(); } finally { if (ownReader) await reader.close(); }
      })();
      return closing;
    },
  };
}
