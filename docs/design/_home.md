# sop-to-action — Home

Olivaw's default `wire` engine translates admitted syntax into requests, plans, typed tool invocations, CNL and session deltas. The legacy engines retain host-side policies that remain outside this execution model. The current decision, supported paths, measured coverage and remaining work are recorded in the [architecture plan](circuit-execution.md) and [first iteration report](circuit-execution-iteration-1.md). [Current implementation and measured limits](circuit-execution-generality.md)

## What is here

| Area | Description |
| --- | --- |
| **Wiki** | Every concept: schemas, wire types with all their keys, strategies, rules, ops/tools — pages generated from code and data (`docs/wiki/`) |
| **Architecture & design** | The shared chat tool (`chat.reply`), the intent layer, plan refinement (HTN) and layered constraints |
| **Metrics without an LLM** | Fluency (trigram LM), VSA coherence, naturalness reviews |
| **Quality** | Failure analysis on a real transcript (12 classes), naturalness generalization |
| **Eval** | File-based cases, strict auto-checks, optional LLM judge |

## Runtime and project boundaries

The formalizer supplies syntax. Source worlds supply attributable facts. Project-owned SOP programs bind roles, produce plans and choose tools. The default engine executes those invocations in dependency order. Its CNL replies can communicate missing knowledge, ambiguity and unsupported tasks. The historical strategies have separate implementation and evaluation coverage. [Decision](circuit-execution.md) · [Current coverage](circuit-execution-iteration-1.md)

## Where to run things

- Tests: `npm test` · Eval smoke: `node eval/run-eval.mjs --cases smoke --strategies decision-table`
- Wire inventory: `node tools/wire-inventory.mjs` · Wiki: `node tools/build-wiki.mjs`
- Live documentation: GitHub Pages → `docs/` on main.
