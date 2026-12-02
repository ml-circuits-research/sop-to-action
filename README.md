# sop-to-action

Olivaw is an English-language symbolic assistant named after R. Daneel Olivaw. Its default `wire` engine executes schema-directed SOP circuits. It can chain supported text transformations, refine a desired result such as a numbered digest into tool steps, and answer definition questions from eight pinned culture shards. A reply can explicitly report an unsupported request, ambiguity, or missing knowledge. Broader historical capabilities remain available through the explicit `/legacy` comparison mode. [Verified capabilities and limits](docs/design/circuit-execution-iteration-1.md) · [Default engine eval](eval/wire/last-run.md)

## Follow one request

1. Start with `npm run chat`. Try `What is Petra?` for an attributed fact or `Summarize this, then outline it: Nine swifts arrived. A storm passed. Two swifts stayed.` for a two-step transformation.
2. Use `/debug short` to see the last submitted message, schema boundaries, applied rules and actual tool executions. Plain `/debug` adds the changes to the circuit. `/debug full` shows snapshots, and `/circuit` shows the final graph and schema check. `/reset` and `/seed <n>` clear the stored trace.
3. The selected rule binds each invocation to its input artifact and output address. The scheduler runs ready wires and publishes checked patches in waves. The realizer emits `chat.reply`, then a separate SOP stage selects the next-turn state to persist. `/wire` selects this engine explicitly. `/legacy` selects the old ensemble for comparison. [Stage declarations](knowledge/rules/wire/stages.sop) · [Topological scheduler](src/core/wave-executor.mjs) · [CLI guide](demo-chat/README.md)

## Preference coverage

The wire engine can learn the preferred format for factual answers from English, use a one-turn override, and carry a delivered artifact into a later edit. For example, try `I prefer detailed answers.` followed by `What is Guernica?`. The broader preference behavior described below belongs to the legacy comparison engine. [Remaining migration gates](docs/design/circuit-execution.md)

### Legacy preference resolution

“From now on, answer in one word” sets a session preference. “For this question, answer normally” takes precedence for a single response. A later standing instruction replaces the earlier value for that key. Other keys, such as permission to ask follow-up questions, retain their values. On a request to edit supplied text, the tool returns the edited document. Instructions inside that document belong to its content. The winning values and their sources appear in `constraint.resolved` wires, available through `/circuit`. [Preference layers](docs/wiki/preferences.html) · [Test conversation](eval/cases/chat-preference-in-edit/chat.md)

## Architecture & Vision

The [circuit execution decision and migration plan](docs/design/circuit-execution.md) defines the target runtime, schema interpreters, environment policies, CNL delivery, evaluation and acceptance gates. Published ensemble scores refer to the comparison runtime.

- [Open issues and the checks required to close them](asta_review.md)
- Architecture & design document: [vision/proposal.md](vision/proposal.md)
- Live simulated dialogues evaluation (`spacy` + `sop-knowledge-worlds` + `decision-table`): [vision/simulated-dialogues-eval.md](vision/simulated-dialogues-eval.md)
- Interactive CLI demo (`symbolic-spell` + `soplang-nlu` + `sop-to-action`): [demo-chat/README.md](demo-chat/README.md)
- Generated HTML wiki — every schema slot, wire type, op, strategy rule and tool: [docs/wiki/index.html](docs/wiki/index.html) (`node tools/build-wiki.mjs` to regenerate)

## Structure

- [Local SOP schemas](schemas/) for planning, operations, strategy state, discourse, preferences, evaluation and local knowledge. The generated [schema inventory](docs/wiki/schemas.html) lists their types and slots.
- `knowledge/` — Primary `.sop` knowledge, split by role:
  - `knowledge/preferences/` — `agent.pref` conversational style preferences (`style.sop`), loaded by `PreferenceStore` (`src/knowledge/preferences.mjs`) and exposed as `catalog.prefs` / `synth.prefs`.
  - `knowledge/rules/` — Rule worlds per strategy: `decision-table/tables.sop`, `beam-kernel/refinements.sop`, `horn-regression/rules.sop`, `plan/`, `retrieval/`, `eval/`, `intent/patterns.sop`, the [ensemble policy and member list](knowledge/rules/ensemble/), and the guided and episodic rule directories.
  - `knowledge/rules/discourse/` — Discourse-layer rules: the surface realization patterns (`patterns.sop`, loaded by `DiscourseRealizer`) and `constraints.sop`.
  - `knowledge/tools/ops.sop` — Declarative `op.decl` catalog of the rewriting ops; its names are parity-checked against the JS registry at startup (`checkOpDeclarations`).
  - `knowledge/knowledge/` — Local knowledge domains discovered generically (`culture/`, `practical/`, plus any new `<domain>/` folder): general-culture items and practical QA/how-to cards; big datasets use nested shard folders `<domain>/<source>/<category>/NNNN.sop` (`practical/dolly/open-qa/0001.sop`, `practical/truthful/health/0001.sop`, ≤900 wires per file) written by `node src/ingest/import-chat-knowledge.mjs`.
  - `knowledge/knowledge/lexicon/` — Lexicon loaded as local worlds: `core.word` cue phrases (`cues.sop`) driving NLU interpretation, and the WSD senses (`wsd-senses.sop`).
  - `knowledge/knowledge/bridges/` — Topic bridges (`topics.sop`): `topic.bridge` / `bridge.rule` / `topic.seed` / `bridge.assoc` / `bridge.insight` wires joining topic to shard.
  - `knowledge/knowledge/requests/` — `k.request.example` shards (`schemas/w.s2a.requests.schema.sop`): one real instruction/input/output pair per wire for `summarize`, `rewrite`, `outline`, `extract` and `qa_context` (proofreading has an executable tool and no local example shard), sampled from selected `allenai/natural-instructions` tasks by `node tools/fetch-request-datasets.mjs`.
- `demo-chat/` — Interactive CLI (`cli.mjs` + `spell-bridge.mjs`) integrating `symbolic-spell` before NLU & synthesis.
- `src/core/` — Standalone SOP Lang v1.1 parser/serializer, closed schema validator (`SchemaValidator`), `Circuit` Blackboard with provenance, and seeded PRNG.
- `src/knowledge/` — The catalog combines published SKW worlds and their vocabulary index with local shards. S2A owns the `k.culture.item`, `k.practical.qa`, `k.practical.ctx_qa` and `k.request.example` schemas in this repository.
- `src/nlu/` — Adapter over `soplang-nlu` (`spacy`, `rvss`, `brainvss`, or the Node-only `hmm-rules`). Each parse retains the ordered public syntax candidates, their source indices, the text submitted to the reader and the IDs of any SOP input-normalization rules applied. Chat admission currently uses the first usable circuit. BrainVSS can return up to three.
- `src/features/`, `src/strategies/`, `src/rewriters/`, `src/realize/` — Feature extraction, wildcard `decision-table` loop, modular circuit-rewriting primitives, and surface realizer.
- `eval/` — [Chat cases and deterministic checks](eval/README.md), [intent checks](eval/intent/README.md) and [paired syntax diagnostics](eval/diagnostics/README.md).

## Commands

```bash
npm test
npm run chat
node eval/run-eval.mjs --cases classroom-moon-cards --strategies guided-synthesis --nlu hmm-rules --no-write
node tools/wire-inventory.mjs
```
