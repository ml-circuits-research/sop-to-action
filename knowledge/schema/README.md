# Wire schemas and ownership

| Directory | Contract | Producer |
| --- | --- | --- |
| syntax | Input normalization and source-envelope declarations, plus the typed supplied passage and its original offsets. Validated lexical spans preserve the source-word order. Grammatical wires use the sibling `soplang-nlu/schemas/syntax/schema.sop` contract. | Reader adapter and external reader |
| semantic | Source-linked mentions, candidate antecedents, grammatical role evidence, selected reference, original-span answer obligations and tentative surface-relation ownership. | Semantic SOP stage in this repository |
| data | Attributed descriptions (`kb.record`), entity-to-entity assertions (`kb.edge`), and source-linked name mappings (`kb.label`). The release catalog identifies the source and license. | Mechanical source adapters |
| planning | Grounded goals, method settings, refined steps, and operation-specific plan contracts | SOP stage rules |
| execution | Stage dependencies, graph rules, budgets, native bindings, invocations, results and evidence, including neutral expression tokens/trees, exact validation proofs, extraction spans, complete answer projections and physical effect checks | Stage loader, interpreter and tools |
| dialogue | Controlled Natural Language (CNL) template selection, rendering and the delivered English reply | Result selection and realization |

The stage program explicitly declares the types each interpreter can read and write. One validator loads the participating types so it can check references across boundaries. Graph rules undergo a second check against the stage signature before execution.

Each graph rule's `emit` must name every exact slot marked `required=true` or `present=true`, including inherited slots. Output encodings such as `ref`, `refs`, `words`, and `string` count toward their underlying slots. An `update` can supply only the slots it changes because it preserves other attributes of the matched wire. Runtime validation still checks emitted values, including whether a reference list supplies any values.

Before accepting a quiescent stage, the executor validates the stage-written public and internal wires that remain materialized. The output list contains the declared public writes. The turn circuit also retains internal evidence, which later stages can read if their input contracts admit it. Facts created and consumed within an interpreter invocation remain part of its firing trace.

The knowledge-record contract belongs to this repository. The fact and graph catalogs identify each installed source. Production does not load worlds or schemas from `sop-knowledge-worlds`. The four upstream syntax types are the one external schema dependency.
