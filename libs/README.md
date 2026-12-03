# Runtime libraries

The library directories hold the installed Node runtime implementation and stage evaluation. They share this repository's canonical SOP schemas, rules, defaults and CNL templates. The runtime adapter compiles the same catalog used by the CLI. Markdown cases live with their owning stage under `libs/<owner>/cases/<stage>/`. The full evaluator and the legacy 1,546-case command read those same cases. Legacy module paths under `src/core`, `src/runtime`, and `src/knowledge-pack` continue to expose the extracted code. [Runtime adapter](../src/runtime/program.mjs) · [Phase and strategy guide](../docs/rewrite-phases.md)

| Location | Installed responsibility |
| --- | --- |
| [`kernel`](kernel/src/) | SOP parsing, circuit identity and references, schema validation, graph rules and preflight, stage declarations, bounded wave execution and replay. |
| [`semantics`](semantics/src/) | Source scanning, source argument and lexical projections, expression parsing, and the reference strategy for `source_analysis`, `syntax_to_semantics`, `expression_analysis`, and `expression_validation`. |
| [`completion`](completion/src/) | Bounded graph-path and label-identity primitives called from the installed planning rules. |
| [`planning`](planning/src/) | Native A3 goal formation and A4 plan refinement accept typed circuit inputs. Run `npm run eval:a3` or `npm run eval:a4` for the respective isolated suite. The library also owns the installed demo strategies for `syntax_to_plan` and `plan_refinement`. |
| [`lowering`](lowering/src/) | Strategy ownership for `plan_to_tool`. SOP rules declare typed executable invocations and ordered operands. |
| [`execution`](execution/src/) | Primitive bindings for retrieval, arithmetic, text, state-space operations and effect verification. Owns `tool_execution` and `effect_verification`. |
| [`realization`](realization/src/) | Controlled-language rendering and composition. Owns `result_to_reply` and `realization`. |
| [`memory`](memory/src/) | Turn-qualified carry frames, indexed in-memory and SQLite conversation history, and `session_export` strategy ownership. `result_to_reply` also exports eligible focus. |
| [`knowledge`](knowledge/src/) | Shared in-memory and read-only SQLite lookup providers, with record labels and typed graph edges. |
| [`evaluation`](evaluation/README.md) | Shared Markdown case loader, contract evaluator, strategy comparison, timed replay and benchmark continuity. |

[`stages.mjs`](stages.mjs) resolves stage and library strategy IDs and routes invocations through the shared boundary checks. The physical modules still use shared helpers, including request-region verification and the sibling reader's lexical tokenization function. The supported distribution is the repository with its catalog and declared sibling dependency. [Canonical catalog](../knowledge/) · [Refactoring plan](../refactory_plan.md)
