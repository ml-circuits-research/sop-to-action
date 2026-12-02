# Wire schemas and ownership

| Directory | Contract | Producer |
| --- | --- | --- |
| syntax | Input normalization and source-envelope declarations, plus the typed supplied passage and its original offsets. Validated lexical spans preserve the source-word order. Grammatical wires use the sibling `soplang-nlu/schemas/syntax/schema.sop` contract. | Reader adapter and external reader |
| semantic | Source-linked mentions, candidate antecedents, grammatical role evidence and selected reference. | Semantic SOP stage in this repository |
| data | Attributed descriptions (`kb.record`), entity-to-entity assertions (`kb.edge`), and source-linked name mappings (`kb.label`). The release catalog identifies the source and license. | Mechanical source adapters |
| planning | Grounded goals, method settings, refined steps, and operation-specific plan contracts | SOP stage rules |
| execution | Stage dependencies, graph rules, budgets, native bindings, invocations, results and evidence, including extraction spans and scores | Stage loader, interpreter and tools |
| dialogue | Controlled Natural Language (CNL) template selection, rendering and the delivered English reply | Result selection and realization |

The stage program explicitly declares the types each interpreter can read and write. One validator loads the participating types so it can check references across boundaries. Graph rules undergo a second check against the stage signature before execution.

The knowledge-record contract belongs to this repository. The fact and graph catalogs identify each installed source. Production does not load worlds or schemas from `sop-knowledge-worlds`. The four upstream syntax types are the one external schema dependency.
