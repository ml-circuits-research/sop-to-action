# A2 questions without information demands

This audit replays the native A2 goal interpreter on the frozen 1,358-turn natural dialogue and 480-turn official panels. It counts standalone interrogative roots whose goal has zero `sem.information_demand` wires, including nested demands. There were 683 interrogative roots and 270 roots in this audit. The runner reads A1 syntax fields and uses the installed [information lexicon](../../../../knowledge/stages/information-demands/catalog.sop) and [demand rules](../../../../knowledge/stages/information-demands/rules.sop). It checks that the graph replay reproduces the public A2 demand wires by ID and contents on every audited turn.

| Primary native evidence class | Natural | Official | Total |
| --- | ---: | ---: | ---: |
| No operator cue, auxiliary present | 130 | 30 | 160 |
| No operator cue, no auxiliary | 45 | 19 | 64 |
| Explicit alternative coordination | 16 | 1 | 17 |
| Declared operator in an embedded clause outside an admitted form | 6 | 2 | 8 |
| Declared operator on a nominal outside a governed argument port | 8 | 4 | 12 |
| Declared nominal operator rejected by the direct-port ownership check | 1 | 0 | 1 |
| Cue-like token in a relation marker | 4 | 1 | 5 |
| Cue-like token inside an opaque multiword native slot | 2 | 1 | 3 |
| **Total** | **212** | **58** | **270** |

Categories are exclusive. The audit follows typed clause ports, explicit native relations, and coordination membership from each current root. It checks exact declaration leads and adjacent fields first. Without an exact slot cue, it inventories opaque text or relation markers, then alternative coordination, then auxiliary shape. A token inside a marker or opaque slot is a diagnostic trace. It does not have the ownership or operator status implied by a licensed site. Similarly, the 224 roots with no such operator or choice cue can include polar, modal or incomplete readings. The audit does not classify every one as a missed WH demand.

The [receipt](receipt.json) retains frozen turn IDs, goal addresses, native clause and cue addresses, paths, and applicable lexeme IDs for each sampled class. `--cases` lists these references for every audited root. The output contains no original prompt text.

## Scope extension candidate

An information-selecting matrix predicate can take an unmarked dependent clause with a leading, declared WH modifier, even when A1 gives that dependent clause declarative form. The [isolated scope probe](embedded-scope.sop) requires an existing A2 dependency, a unique unmarked A1 edge from the matrix to the dependent clause, and a declared governing predicate. It yields only a nested scope. The existing demand rules choose the operator, type and native owner. The matrix question keeps its own force and scope.

The probe recovers four nested candidate demands across the two cohorts. Previously derived demand wires and goal ownership were preserved, and the probe added zero demands to already-demanded sibling goals on the audited turns.

| Frozen turn | Nested clause | Native scope edge | Installed lexeme |
| --- | --- | --- | --- |
| `fixed/memory-preferences/7` | `x5` | `x4` | `information.why` |
| `wildchat-1m/wildchat-2eeefe9db68e21a2a461ed8e49434e9a-1510477/1` | `x3` | `x2` | `information.how_much` |
| `mtbench/103` | `x3` | `x2` | `information.why` |
| `ifeval/ifeval-3025` | `x4` | `x3` | `information.why` |

The independent transfer fixture changes only the SOP governor declaration for a new native verb. It produces a nested frequency demand with the installed adjacent-field lexeme, the original clause and edge, and the same goal address. Removing that declaration or supplying unowned, competing, marked or opaque input leaves the scope closed.

A separate rule family could represent selection over explicit coordinated alternatives when A1 assigns the coordination to a unique question argument. That family needs its own positive and negative panel, including polar questions about a disjunction. The 17 coordination traces are an upper bound on this audit's potential cases. The 12 out-of-port nominal cues need a licensed path to a scoped argument before they can be promoted. The single direct-port ownership conflict calls for better A1 attachment evidence. Neither inventory justifies searching all words in a goal for a replacement operator.

```sh
node --test libs/semantics/eval/next-demand-audit/transfer.test.mjs
node libs/semantics/eval/next-demand-audit/run.mjs | diff -u libs/semantics/eval/next-demand-audit/receipt.json -
node libs/semantics/eval/next-demand-audit/run.mjs --cases
```
