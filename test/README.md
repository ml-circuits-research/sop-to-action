# Test locations

From the repository root, run `npm test` for the Node suites. The top-level `test/*.test.mjs` files check the composed runtime, including multi-turn chat, cross-stage provenance, installed strategy selection and session persistence through the CLI.

Run `node --test libs/semantics/test/*.test.mjs` for one component. Replace `semantics` with the owner of the behavior under test.

| Library | Node suites |
| --- | --- |
| [Kernel](../libs/kernel/test/) | SOP parsing, graph matching, context, wave execution and replay |
| [Semantics](../libs/semantics/test/) | Reader adapters, source admission, lexical occurrences, expression validation and reference evidence |
| [Completion](../libs/completion/test/) | Graph paths and label identity |
| [Planning](../libs/planning/test/) | Method selection, ordered roles, directive coverage and plan authority |
| [Execution](../libs/execution/test/) | Tool arithmetic, comparisons, lookup, extraction, reshaping and span maps |
| [Realization](../libs/realization/test/) | Story composition, result custody and debug rendering |
| [Memory](../libs/memory/test/) | Session carry, history selection and storage adapters |
| [Knowledge](../libs/knowledge/test/) | Imports, portable indexes and store parity |
| [Evaluation](../libs/evaluation/test/) | Corpus parsing and scoring, benchmark replays, documentation and report contracts |

The ConceptNet importer also has a Python suite. Run `python3 -m unittest discover -s libs/knowledge/test -p '*_test.py'` from the repository root.

For phase-local checks, run `npm run eval:circuits -- --stage syntax_to_semantics` or replace the stage name with another installed phase. Scored Markdown cards specify boundary inputs and the required or forbidden output evidence. See the [phase and strategy guide](../docs/rewrite-phases.md) and the [evaluation guide](../docs/evaluation.md) for card formats, sampling and chained checks.
