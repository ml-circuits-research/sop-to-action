# Wire schemas and ownership

| Directory | Contract | Producer |
| --- | --- | --- |
| syntax | Input normalization settings. The syntax wires themselves use the sibling `soplang-nlu/schemas/syntax/schema.sop` contract. | External reader |
| data | One attributed subject–relation–value assertion per `kb.record`. The release catalog identifies the source and license. | Mechanical source adapters |
| planning | Grounded goals, method settings and refined steps | SOP stage rules |
| execution | Stage dependencies, graph rules, budgets, native bindings, invocations, results and evidence | Stage loader, interpreter and tools |
| dialogue | Template selection, rendering and the delivered English reply | Result selection and realization |

The stage program explicitly declares the types each interpreter can read and write. One validator loads the participating types so it can check references across boundaries. Graph rules undergo a second check against the stage signature before execution.

The knowledge-record contract belongs to this repository. The installed facts come from the three pinned upstream datasets. Production does not load worlds or schemas from `sop-knowledge-worlds`. The four upstream syntax types are the one external schema dependency.
