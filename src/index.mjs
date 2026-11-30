import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Circuit } from './core/circuit.mjs';
import { createRng } from './core/rng.mjs';
import { SchemaValidator } from './core/schema-validator.mjs';
import { attrFirst } from './core/sop.mjs';
import { KnowledgeCatalog } from './knowledge/catalog.mjs';
import { createNluReader } from './nlu/reader.mjs';
import { DiscourseRealizer } from './realize/realizer.mjs';
import { createRewriterRegistry } from './rewriters/index.mjs';
import { DecisionTableEngine } from './strategies/decision-table.mjs';

const WORLD_FILE = (name) => fileURLToPath(new URL(`../worlds/${name}`, import.meta.url));
const SCHEMA_FILE = (name) => fileURLToPath(new URL(`../schemas/${name}`, import.meta.url));
const SYNTAX_SCHEMA_FILE = fileURLToPath(new URL('../../soplang-nlu/schemas/syntax/schema.sop', import.meta.url));

/**
 * Create a sop-to-action Symbolic LLM session/synthesizer.
 * Default strategy: `decision-table` with wildcards, groups, and recursive JS circuit rewriters.
 * Default NLU: `spacy` from `soplang-nlu` (86.8% Official GOAL).
 */
export async function createSynthesizer({
  strategy = 'decision-table',
  nluStrategy = 'spacy',
  knowledgeDir,
  seed = 101,
  externalSop = '',
  nluReader = null,
} = {}) {
  const catalog = new KnowledgeCatalog({
    knowledgeDir,
    localWorlds: [WORLD_FILE('topics-and-preferences.sop'), WORLD_FILE('lexical-cues.sop')],
  });
  if (externalSop) catalog.loadExternalSopText(externalSop, 'external:init');

  const dtEngine = new DecisionTableEngine([WORLD_FILE('decision-tables.sop')]);
  const realizer = new DiscourseRealizer([WORLD_FILE('discourse-patterns.sop')]);
  const rewriters = createRewriterRegistry();

  const schemaFiles = [
    SCHEMA_FILE('w.s2a.dt.schema.sop'),
    SCHEMA_FILE('w.s2a.blackboard.schema.sop'),
    SCHEMA_FILE('w.s2a.casual.schema.sop'),
    ...(existsSync(SYNTAX_SCHEMA_FILE) ? [SYNTAX_SCHEMA_FILE] : []),
  ].filter((p) => existsSync(p));
  const schemaValidator = new SchemaValidator(schemaFiles);

  const ownReader = !nluReader;
  const reader = nluReader || await createNluReader({ strategy: nluStrategy });

  const createSession = ({ sessionSeed = seed } = {}) => {
    const session = {
      userName: null,
      focus: [],
      said: [],
      history: [],
      memory: { likes: [], facts: [] },
    };
    const rng = createRng(sessionSeed);

    async function turn(text, { turnSeed = null, syntaxSopOverride = null } = {}) {
      const t0 = performance.now();
      const nluRes = syntaxSopOverride
        ? { engine: 'override', text, sop: syntaxSopOverride, valid: true, ms: 0 }
        : await reader.parse(text);

      if (!nluRes.sop) {
        return {
          text,
          nlu: nluRes,
          reply: "I couldn't parse that sentence cleanly — could you rephrase it?",
          circuit: new Circuit(),
          waves: 0,
          ms: performance.now() - t0,
        };
      }

      const circuit = Circuit.fromSop(nluRes.sop, { viaOp: 'soplang-nlu', wave: 0 });
      const turnRng = turnSeed !== null ? createRng(turnSeed) : rng;

      const { waves, features } = await dtEngine.run(circuit, {
        text,
        catalog,
        session,
        rng: turnRng,
        realizer,
        rewriters,
      });

      const replyWire = circuit.get('reply1');
      const reply = replyWire ? attrFirst(replyWire, 'text', '') : '';

      return {
        text,
        strategy,
        nlu: nluRes,
        reply,
        circuit,
        waves,
        features,
        ms: performance.now() - t0,
      };
    }

    return {
      session,
      turn,
      getMemory: () => structuredClone(session),
    };
  };

  return {
    strategy,
    nluEngine: reader.name,
    catalog,
    dtEngine,
    schemaValidator,
    createSession,
    validateCircuit: (circuit) => schemaValidator.validate(circuit, { strictUnknownTypes: true }),
    validateReplySyntax: (replyText) => reader.parse(replyText),
    async close() {
      if (ownReader) await reader.close();
    },
  };
}
