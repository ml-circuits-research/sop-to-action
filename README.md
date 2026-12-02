# sop-to-action

Olivaw is an English-language symbolic lookup assistant. Its wire runtime translates admitted syntax into a plan, executes an indexed knowledge lookup, and renders the result using SOP controlled natural language. The reply circuit retains the plan, lookup outcome, and source records.

The implemented path handles structured description and coordinate lookups when the reader produces a supported syntax graph and the normalized label matches an indexed record. The runtime distinguishes a missing match, multiple candidate values, an unavailable index, and an unsupported request. General dialogue, document editing, arithmetic, and open-ended generation are outside the current feature set.

## Run locally

Use Node.js 22.13 or later and place the `soplang-nlu` checkout next to this repository. Follow the [knowledge installation guide](docs/knowledge.md) to install the importer dependencies. Build the [portable graph index](docs/knowledge.md#install-and-verify-the-portable-pack) for linked facts and ontology traversal.

```sh
npm run knowledge:browser
npm run knowledge:lookup -- Saturn description
npm run chat -- --once "What is Saturn?"
npm test
```

Use [the CLI guide](demo-chat/README.md) to inspect a turn. The [architecture](docs/architecture.md) explains stage boundaries and provenance. The [evaluation guide](eval/README.md) describes measured coverage, and [open issues](asta_review.md) tracks current gaps.

The [action tool design](docs/action-tool-design.md) specifies composable planner operations and distinguishes executable capabilities from proposed ones.
