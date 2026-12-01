# sop-to-action

Symbolic LLM prototype (`casual-chat` Action Synthesizer): translates `soplang-nlu` (`syntax` v3) circuits, conversational context, long-term memory, and `sop-knowledge-worlds` facts into explicit plans, recursive circuit rewrites, and natural grounded replies using compact wildcard Decision Tables in SOP Lang v1.1.

## Architecture & Vision

- Architecture & design document: [vision/proposal.md](vision/proposal.md)
- Live simulated dialogues evaluation (`spacy` + `sop-knowledge-worlds` + `decision-table`): [vision/simulated-dialogues-eval.md](vision/simulated-dialogues-eval.md)
- Interactive CLI demo (`symbolic-spell` + `soplang-nlu` + `sop-to-action`): [demo-chat/README.md](demo-chat/README.md)
- Generated HTML wiki — every schema slot, wire type, op, strategy rule and tool: [docs/wiki/index.html](docs/wiki/index.html) (`node tools/build-wiki.mjs` / `npm run wiki:build` to regenerate)

## Structure

- `schemas/` — Closed SOP Lang v1.1 schemas: `w.s2a.dt.schema.sop`, `w.s2a.blackboard.schema.sop`, `w.s2a.casual.schema.sop`, `w.s2a.culture.schema.sop`, `w.s2a.practical.schema.sop`, `w.s2a.wsd.schema.sop`, `w.s2a.kernel.schema.sop`, and `w.s2a.pref.schema.sop` (`agent.pref` preferences).
- `knowledge/` — Primary `.sop` knowledge, split by role:
  - `knowledge/preferences/` — `agent.pref` conversational style preferences (`style.sop`), loaded by `PreferenceStore` (`src/knowledge/preferences.mjs`) and exposed as `catalog.prefs` / `synth.prefs`.
  - `knowledge/rules/` — Rule worlds per strategy: `decision-table/tables.sop`, `beam-kernel/refinements.sop`, `horn-regression/rules.sop`, `plan/`, `retrieval/`, `eval/`, `intent/patterns.sop`, plus `guided-synthesis/` and `episodic-qud/` placeholders.
  - `knowledge/rules/discourse/` — Discourse-layer rules: the surface realization patterns (`patterns.sop`, loaded by `DiscourseRealizer`) and `constraints.sop`.
  - `knowledge/tools/ops.sop` — Declarative `op.decl` catalog of the rewriting ops; its names are parity-checked against the JS registry at startup (`checkOpDeclarations`).
  - `knowledge/knowledge/` — Local knowledge domains discovered generically (`culture/`, `practical/`, plus any new `<domain>/` folder): general-culture items and practical QA/how-to cards; big datasets use nested shard folders `<domain>/<source>/<category>/NNNN.sop` (`practical/dolly/open-qa/0001.sop`, `practical/truthful/health/0001.sop`, ≤900 wires per file) written by `node src/ingest/import-chat-knowledge.mjs`.
  - `knowledge/knowledge/lexicon/` — Lexicon loaded as local worlds: `core.word` cue phrases (`cues.sop`) driving NLU interpretation, and the WSD senses (`wsd-senses.sop`).
  - `knowledge/knowledge/bridges/` — Topic bridges (`topics.sop`): `topic.bridge` / `bridge.rule` / `topic.seed` / `bridge.assoc` / `bridge.insight` wires joining topic to shard.
  - `knowledge/knowledge/requests/` — `k.request.example` shards (`schemas/w.s2a.requests.schema.sop`): one real instruction/input/output pair per wire for the typical request types (`proofread`, `summarize`, `rewrite`, `outline`, `extract`, `qa_context`), sampled from selected `allenai/natural-instructions` tasks by `node tools/fetch-request-datasets.mjs`.
- `demo-chat/` — Interactive CLI (`cli.mjs` + `spell-bridge.mjs`) integrating `symbolic-spell` before NLU & synthesis.
- `src/core/` — Standalone SOP Lang v1.1 parser/serializer, closed schema validator (`SchemaValidator`), `Circuit` Blackboard with provenance, and seeded PRNG.
- `src/knowledge/` — Lazy `KnowledgeCatalog` over `sop-knowledge-worlds/docs/worlds/vocab.json` + English lemmatizer.
- `src/nlu/` — Adapter over `soplang-nlu` (`spacy` default, `hmm-rules` fallback).
- `src/features/`, `src/strategies/`, `src/rewriters/`, `src/realize/` — Feature extraction, wildcard `decision-table` loop, modular circuit-rewriting primitives, and surface realizer.
- `eval/` — 6 multi-turn simulated casual conversations + 3-seed anti-boredom diversity run.

## Commands

```bash
npm test
npm run eval:dialogues
npm run chat
```
