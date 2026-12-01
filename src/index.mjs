import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Circuit } from './core/circuit.mjs';
import { createRng } from './core/rng.mjs';
import { SchemaValidator } from './core/schema-validator.mjs';
import { attrFirst } from './core/sop.mjs';
import { KnowledgeCatalog } from './knowledge/catalog.mjs';
import { createNluReader, splitSentencesClean } from './nlu/reader.mjs';
import { DiscourseRealizer } from './realize/realizer.mjs';
import { updateQudFromReply } from './rewriters/episodic-qud.mjs';
import { createRewriterRegistry } from './rewriters/index.mjs';
import { BeamKernelStrategy } from './strategies/beam-kernel.mjs';
import { DecisionTableEngine } from './strategies/decision-table.mjs';
import { EpisodicQudStrategy } from './strategies/episodic-qud.mjs';
import { GuidedSynthesisStrategy } from './strategies/guided-synthesis.mjs';
import { HornRegressionStrategy } from './strategies/horn-regression.mjs';

const WORLD_FILE = (name) => fileURLToPath(new URL(`../worlds/${name}`, import.meta.url));
const RULE_FILE = (name) => fileURLToPath(new URL(`../knowledge/rules/${name}`, import.meta.url));
const SCHEMA_FILE = (name) => fileURLToPath(new URL(`../schemas/${name}`, import.meta.url));
const SYNTAX_SCHEMA_FILE = fileURLToPath(new URL('../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url));

export const AVAILABLE_STRATEGIES = ['decision-table', 'beam-kernel', 'horn-regression', 'guided-synthesis', 'episodic-qud'];
export const AVAILABLE_STORAGES = ['memory', 'sqlite'];

const STRATEGY_ALIASES = new Map([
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
    throw new Error(`Unknown strategy "${input}". Choose one of: ${AVAILABLE_STRATEGIES.join(', ')} (or 1..5 / dt / beam / horn / guided / episodic)`);
  }
  return canonical;
}

function createStrategyEngine(strategy) {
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
} = {}) {
  const catalog = new KnowledgeCatalog({
    storage,
    sqlitePath,
    knowledgeDir,
    cultureDir,
    practicalDir,
    localWorlds: [WORLD_FILE('topics-and-preferences.sop'), WORLD_FILE('lexical-cues.sop'), WORLD_FILE('wsd-senses.sop')],
  });
  if (externalSop) catalog.loadExternalSopText(externalSop, 'external:init');

  let currentStrategy = resolveStrategyName(strategy);
  const engineCache = new Map();
  const getOrBuildEngine = (name) => {
    if (!engineCache.has(name)) engineCache.set(name, createStrategyEngine(name));
    return engineCache.get(name);
  };

  let strategyEngine = getOrBuildEngine(currentStrategy);
  const dtEngine = getOrBuildEngine('decision-table');
  const realizer = new DiscourseRealizer([WORLD_FILE('discourse-patterns.sop')]);
  const rewriters = createRewriterRegistry();

  const schemaFiles = [
    SCHEMA_FILE('w.s2a.dt.schema.sop'),
    SCHEMA_FILE('w.s2a.blackboard.schema.sop'),
    SCHEMA_FILE('w.s2a.casual.schema.sop'),
    SCHEMA_FILE('w.s2a.culture.schema.sop'),
    SCHEMA_FILE('w.s2a.practical.schema.sop'),
    SCHEMA_FILE('w.s2a.wsd.schema.sop'),
    SCHEMA_FILE('w.s2a.kernel.schema.sop'),
    SCHEMA_FILE('w.s2a.pref.schema.sop'),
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

      const runRes = await activeEngine.run(circuit, {
        text,
        catalog,
        session,
        rng: turnRng,
        realizer,
        rewriters,
        discourse,
        nluReader: reader,
      });

      if (runRes?.circuit) circuit = runRes.circuit;
      const replyWire = circuit.get('reply1');
      const reply = replyWire ? attrFirst(replyWire, 'text', '') : '';
      updateQudFromReply(session, reply);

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
      const res = await eng.run(circuit, {
        text,
        catalog,
        session: isoSession,
        rng: createRng(compareSeed),
        realizer,
        rewriters,
      });
      if (res?.circuit) circuit = res.circuit;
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
      if (ownReader) await reader.close();
    },
  };
}
