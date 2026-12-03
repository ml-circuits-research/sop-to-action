# sop-to-action

Olivaw is an English-language symbolic assistant. Its wire runtime translates admitted syntax into a plan, executes its typed tool circuit, and renders the result using SOP Controlled Natural Language (CNL). The reply circuit retains the plan, lookup outcome, and source records.

A property question such as “What is the capital of Portugal?” selects a declared graph predicate, retrieves a sourced edge, and binds the result into an English statement. Supported descriptive directives use a single target or an explicit topic. For article-bearing names, the exact title has priority. A fallback for an indefinite common noun requires lexical noun-kind evidence. [Worked CNL example](docs/architecture.md#from-a-capital-question-to-controlled-english)

Bare comparison requests can now compile to two independent lookups and one sourced, ordered reply. Explicit country or birthplace comparisons resolve two graph objects and compare their identifiers, retaining the source edges and any ambiguity. The single-lookup path handles structured description and coordinate lookups when the reader produces a supported syntax graph and the normalized label matches an indexed record. The runtime distinguishes a missing match, multiple candidate values, an unavailable index, and an unsupported request. The same pipeline also executes bounded exact arithmetic, operations on explicit numeric sequences, and literal text transformations. It can extract a sentence-bounded summary from a passage supplied after the directive’s colon. It also supports a narrow one-turn continuation for sourced factual lookups. A session can retain its latest eligible focus or artifact frame across unrelated turns. A named session can also reopen its history from SQLite. [Supplied-passage example](docs/architecture.md#extract-a-summary-from-a-supplied-passage)

Short fiction can bind a protagonist from an explicit role or verified lexical class, plan actions in a declared world, and render their effects as a story. The measured external sample still had zero deliveries on 64 natural story requests. [Worked example](docs/architecture.md#from-a-fiction-request-to-an-event-sequence) · [Evaluation](docs/evaluation/fiction.md)

[Start with the documentation](docs/index.md) for the knowledge installation, worked traces, and evaluation. The [twelve-phase guide](docs/rewrite-phases.md) describes the shipped stage contracts and strategy options. The [library map](libs/README.md) identifies the Node modules and their shared SOP catalog.

## Run locally

Use Node.js 22.13 or later and a sibling `soplang-nlu` checkout. Follow the [knowledge installation guide](docs/knowledge.md) to build the local SQLite pack, then run:

```sh
npm run chat -- --once "What is Saturn?" --debug
npm test
npm run eval:circuits
```

[Test locations and commands](test/README.md) · [Evaluation guide](docs/evaluation.md)

[Refactoring plan](refactory_plan.md) · [Public documentation](https://ml-circuits-research.github.io/sop-to-action/) · [Interactive CLI](demo-chat/README.md) · [Measured findings](asta_review.md)
