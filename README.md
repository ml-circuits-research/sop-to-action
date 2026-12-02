# sop-to-action

Olivaw is an English-language symbolic lookup assistant. Its wire runtime translates admitted syntax into a plan, executes an indexed knowledge lookup, and renders the result using SOP controlled natural language. The reply circuit retains the plan, lookup outcome, and source records.

Bare comparison requests can now compile to two independent lookups and one sourced, ordered reply. Explicit country or birthplace comparisons resolve two graph objects and compare their identifiers, retaining the source edges and any ambiguity. The single-lookup path handles structured description and coordinate lookups when the reader produces a supported syntax graph and the normalized label matches an indexed record. The runtime distinguishes a missing match, multiple candidate values, an unavailable index, and an unsupported request. General dialogue, document editing, arithmetic, and open-ended generation are outside the current feature set.

[Start with the documentation](docs/index.md) for the knowledge installation, a worked circuit trace, transformation rules, proposed actions and evaluation.

## Run locally

Use Node.js 22.13 or later and a sibling `soplang-nlu` checkout. Follow the [knowledge installation guide](docs/knowledge.md) to build the local SQLite pack, then run:

```sh
npm run chat -- --once "What is Saturn?" --debug
npm test
```

[Public documentation](https://ml-circuits-research.github.io/sop-to-action/) · [Interactive CLI](demo-chat/README.md) · [Open issues](asta_review.md)
