# sop-to-action

Olivaw is an English-language symbolic chat assistant named after R. Daneel Olivaw. It uses SOP Lang circuits to answer questions, transform supplied text and compose short passages from available knowledge. Its identity is [data](knowledge/preferences/identity.sop). In the CLI, the ensemble runs five reasoning strategies and selects a candidate. Library callers can also choose a single strategy.

## Follow one request

1. The [reader](src/nlu/reader.mjs) takes the first candidate emitted by the sibling `soplang-nlu` checkout. It preserves the upstream `syntax.*` wires. The host also supplies sentence-level parses for multi-sentence inputs.
2. Binding adds entities and lexical cues. The [intent patterns](knowledge/rules/intent/patterns.sop) produce `turn.intent` wires. For supported request kinds the [goal maps](knowledge/rules/plan/goal-maps.sop) and [templates](knowledge/rules/plan/templates.sop) emit a goal and ordered steps. The shared planner resolves required capability tags against [declared operations](knowledge/tools/ops.sop) before candidate strategies run. Some intents explicitly delegate planning to the strategy.
3. Candidate strategies work on circuit forks. The request dispatcher runs the named tool, which publishes a finding. The reply layer realizes the selected answer. In the CLI, `/debug` starts with the last chat input as typed, then gives a route through the selected phases and the operations they invoked, followed by the recorded SOP wire changes. Use `/debug short` for only the route. A minus marks a removed declaration and a plus marks an added one. Slash commands such as strategy switches leave the recorded turn available. `/reset` and `/seed <n>` clear it. Phase colors are enabled on terminals and can be disabled with `--no-color` or `NO_COLOR=1`. Use `/debug full` for the recorded circuits on the selected path, `/debug list` to find a stage, `/debug <number>` for its complete SOP, `/debug all` for every ensemble member, and `/circuit` for the final circuit and schema check. [Planning design](docs/design/m8-plan-first.md) · [English search with sources](docs/design/search.md)

## How chat preferences work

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
- `src/nlu/` — Adapter over `soplang-nlu` (`spacy`, `rvss`, `brainvss`, or the Node-only `hmm-rules`).
- `src/features/`, `src/strategies/`, `src/rewriters/`, `src/realize/` — Feature extraction, wildcard `decision-table` loop, modular circuit-rewriting primitives, and surface realizer.
- `eval/` — [Chat cases and deterministic checks](eval/README.md), [intent checks](eval/intent/README.md) and [paired syntax diagnostics](eval/diagnostics/README.md).

## Commands

```bash
npm test
npm run chat
node eval/run-eval.mjs --cases classroom-moon-cards --strategies guided-synthesis --nlu hmm-rules --no-write
node tools/wire-inventory.mjs
```
