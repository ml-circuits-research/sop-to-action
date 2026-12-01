import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Circuit } from './core/circuit.mjs';
import { createRng } from './core/rng.mjs';
import { SchemaValidator } from './core/schema-validator.mjs';
import { attrFirst, attrValues, parseSop } from './core/sop.mjs';
import { KnowledgeCatalog } from './knowledge/catalog.mjs';
import { applyStatePrefIntents, effectivePrefs } from './knowledge/preferences.mjs';
import { ensureWorkingSet } from './knowledge/semantic-prefetch.mjs';
import { VsaIndex } from './vsa/index.mjs';
import { createNluReader, splitSentencesClean } from './nlu/reader.mjs';
import { DiscourseRealizer } from './realize/realizer.mjs';
import { updateQudFromReply } from './rewriters/episodic-qud.mjs';
import { createRewriterRegistry } from './rewriters/index.mjs';
import { loadIntentPatterns } from './rewriters/intent.mjs';
import { commitTurnToSession, loadDiscourseConstraints } from './rewriters/transforms.mjs';
import { BeamKernelStrategy } from './strategies/beam-kernel.mjs';
import { DecisionTableEngine } from './strategies/decision-table.mjs';
import { EnsembleStrategy } from './strategies/ensemble.mjs';
import { EpisodicQudStrategy } from './strategies/episodic-qud.mjs';
import { GuidedSynthesisStrategy } from './strategies/guided-synthesis.mjs';
import { HornRegressionStrategy } from './strategies/horn-regression.mjs';

const KNOWLEDGE_FILE = (name) => fileURLToPath(new URL(`../knowledge/${name}`, import.meta.url));
const RULE_FILE = (name) => fileURLToPath(new URL(`../knowledge/rules/${name}`, import.meta.url));
const SCHEMA_FILE = (name) => fileURLToPath(new URL(`../schemas/${name}`, import.meta.url));

export const OPS_FILE = KNOWLEDGE_FILE('tools/ops.sop');
const SYNTAX_SCHEMA_FILE = fileURLToPath(new URL('../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url));

// `ensemble` is first because it is the demo CLI's default: it runs the five member engines on one
// formalization and picks a winner with the policy in knowledge/rules/ensemble/policy.sop.
export const AVAILABLE_STRATEGIES = ['ensemble', 'decision-table', 'beam-kernel', 'horn-regression', 'guided-synthesis', 'episodic-qud'];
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
 * Supports zero-latency live switching via `setStrategy(nameOrAlias)` without losing session memory.
 */
export async function createSynthesizer({
  strategy = 'guided-synthesis',
  storage = 'memory',
  sqlitePath,
  nluStrategy = 'spacy',
  knowledgeDir,
  cultureDir,
  practicalDir,
  seed = 101,
  externalSop = '',
  nluReader = null,
  vsaIndexPath = process.env.SOP_VSA_INDEX || null,
} = {}) {
  const catalog = new KnowledgeCatalog({
    storage,
    sqlitePath,
    knowledgeDir,
    cultureDir,
    practicalDir,
    localWorlds: [
      KNOWLEDGE_FILE('knowledge/bridges/topics.sop'),
      KNOWLEDGE_FILE('knowledge/lexicon/cues.sop'),
      KNOWLEDGE_FILE('knowledge/lexicon/wsd-senses.sop'),
    ],
    // The promoted salience appendix (empty until tools/validate-candidates.mjs promotes a wire).
    extraSalienceFiles: [minedRuleFiles().retrieval],
  });
  // Optional semantic index (build/vsa.sqlite from tools/build-vsa-index.py). Absent by default:
  // the fusion/veto weights and the working-set prefetch stay inert until a host opts in.
  const vsa = vsaIndexPath ? VsaIndex.open(vsaIndexPath) : null;
  if (vsa) catalog.attachVsaIndex(vsa);
  if (externalSop) catalog.loadExternalSopText(externalSop, 'external:init');

  let currentStrategy = resolveStrategyName(strategy);
  const engineCache = new Map();
  const getOrBuildEngine = (name) => {
    if (!engineCache.has(name)) engineCache.set(name, createStrategyEngine(name, { engineFor: getOrBuildEngine }));
    return engineCache.get(name);
  };

  let strategyEngine = getOrBuildEngine(currentStrategy);
  const dtEngine = getOrBuildEngine('decision-table');
  const realizer = new DiscourseRealizer([RULE_FILE('discourse/patterns.sop')]);
  const rewriters = createRewriterRegistry();
  assertOpDeclarations({ registry: rewriters, opsFile: OPS_FILE });
  // Intent detection data (knowledge/rules/intent/patterns.sop + its mined appendix), parsed once
  // per synthesizer. The discourse policy (base + mined appendix) is resolved the same way.
  const intentPatterns = loadIntentPatternsWithMined();
  const discoursePolicy = loadDiscoursePolicy();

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
    ...(existsSync(SYNTAX_SCHEMA_FILE) ? [SYNTAX_SCHEMA_FILE] : []),
  ].filter((p) => existsSync(p));
  const schemaValidator = new SchemaValidator(schemaFiles);

  const ownReader = !nluReader;
  let reader = nluReader || await createNluReader({ strategy: nluStrategy });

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

    async function turn(text, { turnSeed = null, syntaxSopOverride = null, strategyOverride = null } = {}) {
      const t0 = performance.now();
      const activeName = strategyOverride ? resolveStrategyName(strategyOverride) : currentStrategy;
      const activeEngine = getOrBuildEngine(activeName);

      let nluRes;
      let discourse = null;
      if (syntaxSopOverride) {
        nluRes = { engine: 'override', text, sop: syntaxSopOverride, valid: true, ms: 0 };
      } else {
        const sents = splitSentencesClean(text);
        if (sents.length >= 2 && typeof reader.parseDiscourse === 'function') {
          discourse = await reader.parseDiscourse(text);
          const validFirst = discourse.sentences.find((x) => x.sop) || discourse.sentences[0];
          nluRes = {
            engine: validFirst?.engine || reader.name,
            text,
            sop: validFirst?.sop || null,
            valid: Boolean(validFirst?.sop),
            error: validFirst?.error || null,
            ms: discourse.ms,
          };
        } else {
          nluRes = await reader.parse(text);
        }
      }

      if (!nluRes.sop) {
        return {
          text,
          strategy: activeName,
          storage,
          nlu: nluRes,
          reply: "I couldn't parse that sentence cleanly — could you rephrase it?",
          circuit: new Circuit(),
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
        rewriters,
        discoursePolicy,
        discourse,
        nluReader: reader,
      };

      // Bounded working-set prefetch (docs/design/attention.md): with a semantic index the intent
      // layer runs before the strategy so the turn's working set can be loaded into the catalog
      // FIRST. Without an index both calls are no-ops and the turn is byte-identical to before.
      if (catalog.vsa) {
        await rewriters['interpret.intent']({ circuit, args: {}, ctx: turnCtx, wave: 0 });
      }
      ensureWorkingSet(circuit, turnCtx);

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

      return {
        text,
        strategy: activeName,
        storage,
        nlu: nluRes,
        reply,
        circuit,
        waves: runRes?.waves ?? 0,
        features: runRes?.features ?? null,
        meta: runRes?.meta ?? null,
        workingSet: turnCtx.workingSet ?? null,
        ms: performance.now() - t0,
      };
    }

    return {
      session,
      turn,
      getMemory: () => structuredClone(session),
    };
  };

  /** Parse once and compare all 4 symbolic strategies side-by-side without mutating the live session. */
  async function compareTurn(text, { sessionSnapshot = null, compareSeed = seed } = {}) {
    const nluRes = await reader.parse(text);
    const out = [];
    for (const st of AVAILABLE_STRATEGIES) {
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
      };
      const res = await eng.run(circuit, cmpCtx);
      if (res?.circuit) circuit = res.circuit;
      await rewriters['interpret.intent']({ circuit, args: {}, ctx: cmpCtx, wave: 0 });
      const replyWire = circuit.get('reply1');
      const reply = replyWire ? attrFirst(replyWire, 'text', '') : '';
      const valid = schemaValidator.validate(circuit, { strictUnknownTypes: true }).ok;
      out.push({ strategy: st, reply, ms: performance.now() - t0, valid });
    }
    return { text, nlu: nluRes, results: out };
  }

  return {
    get strategy() { return currentStrategy; },
    getStrategy: () => currentStrategy,
    setStrategy(nameOrAlias) {
      const next = resolveStrategyName(nameOrAlias);
      currentStrategy = next;
      strategyEngine = getOrBuildEngine(next);
      return next;
    },
    availableStrategies: () => [...AVAILABLE_STRATEGIES],
    storage,
    storeStats: catalog.storeStats,
    get nluEngine() { return reader.name; },
    async setNluStrategy(nextNlu) {
      if (!ownReader) throw new Error('Cannot switch shared NLU reader');
      const fresh = await createNluReader({ strategy: nextNlu });
      await reader.close();
      reader = fresh;
      return reader.name;
    },
    catalog,
    prefs: catalog.prefs,
    dtEngine,
    schemaValidator,
    createSession,
    compareTurn,
    validateCircuit: (circuit) => schemaValidator.validate(circuit, { strictUnknownTypes: true }),
    validateReplySyntax: (replyText) => reader.parse(replyText),
    async close() {
      catalog.close();
      if (vsa) vsa.close();
      if (ownReader) await reader.close();
    },
  };
}
