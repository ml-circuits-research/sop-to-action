# Governing requests with dependent clauses

`interpretGoverningSemanticGoals(wires)` is an opt-in experiment over a committed user semantic circuit. It accepts a wire array or a circuit with a `wires` array. The default interpreter and the separate sentence-scope experiment keep their own entry points.

The [SOP rules](../../../knowledge/stages/governing-goals/rules.sop) require one source-initial, ungoverned imperative or interrogative and at least one dependent clause. The imperative starts at its own verified verb. A question needs its own source-initial wh modifier or a source-initial auxiliary followed by its subject and verb, plus final question punctuation. Every remaining clause must be reachable through a unique, forward, unambiguous relation from a clause in that same tree. The tree can have multiple levels. Marked edges cite their source marker between the parent's and child's verbs. Clause coordination, disconnected clauses, quoted material, recognized supplied passages and internal comma, colon, or sentence boundaries cause abstention.

For example, a committed reading of “Explain why metal rusts” can carry a directive and a dependent interrogative linked by a relation with a verified marker. The projection emits a single `sem.governing_request` rooted in the directive, with a `sem.governing_dependent` carrying the child, its governor, the relation and the exact witnesses. The dependent's role is `unclassified`. The graph can preserve dependency without deciding whether it contributes content, a constraint, or other material.

The result reports `goal_hypotheses` with one root and its reference closure, or `unsupported` with the unchanged input and empty root and slice arrays. In either case the original circuit retains the full source. The only added wire types are `sem.governing_request` and `sem.governing_dependent`. Both describe evidence for one act and are isolated from planning and execution. JavaScript validates the complete reader alignment against source offsets, runs the rules over current evidence, validates projected wire shapes, and constructs reference closures.

The controls cover missing and competing links, cycles, coordination, detached clauses, citations from another turn, modified offsets, and sentence and quotation boundaries. Explicit relations are a narrow source of governing evidence. A request can remain unsupported when the reader leaves an apparent dependency disconnected, attaches it through a nominal, omits an opening witness, or represents a valid question with a different opener.

```sh
node --test libs/semantics/test/governing-goals.test.mjs
```
