# sop-to-action — Home

A symbolic LLM over **SOP Lang** wires: knowledge, rules, preferences and intents —
all of them `.sop` files validated by closed schemas; the code only glues the tools together.
No hardcoded behaviour, no per-strategy special-casing; everything generic and reusable.

## What is here

| Area | Description |
| --- | --- |
| **Wiki** | Every concept: schemas, wire types with all their keys, strategies, rules, ops/tools — pages generated from code and data (`docs/wiki/`) |
| **Architecture & design** | The shared chat tool (`chat.reply`), the intent layer, plan refinement (HTN) and layered constraints |
| **Metrics without an LLM** | Fluency (trigram LM), VSA coherence, naturalness reviews |
| **Quality** | Failure analysis on a real transcript (12 classes), naturalness generalization |
| **Eval** | File-based cases, strict auto-checks, optional LLM judge |

## The project rules, in short

1. **SOP Lang wires + closed schemas** — every wire type has a schema in `schemas/`; nothing enters the circuit without one.
2. **Preferences = the RL substitute** — `knowledge/preferences/` global + session layer + request layer, with precedence `request > session > global > defaults`.
3. **Per-strategy rules** live in `knowledge/rules/<strategy>/` — shared ones in `knowledge/rules/discourse|retrieval|intent|eval/`.
4. **Knowledge at scale** in `knowledge/<domain>/` (`.sop` wires, files under 1000 lines), exported to `sop-knowledge-worlds` with honest headers (source/licence).
5. **The code is only glue** — it translates generic wires into particular technologies; strategies have no separate tool schemas, they all use the shared `chat.reply` op.

## Where to run things

- Tests: `npm test` · Eval smoke: `node eval/run-eval.mjs --cases smoke --strategies decision-table`
- Wire inventory: `node tools/wire-inventory.mjs` · Wiki: `node tools/build-wiki.mjs`
- Live documentation: GitHub Pages → `docs/` on main.
