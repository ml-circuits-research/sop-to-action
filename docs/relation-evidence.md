# Reference evidence wires

The relation evidence rules inspect an unbound semantic reference and a pending property question. A knowledge store resolves the candidate label in the lexeme's namespace, then searches outgoing assertions by subject and exact predicate. Each lookup resolves at most two terms, sufficient to detect label ambiguity. A unique term can fetch up to 16 applicable edges plus one to detect overflow. The underlying candidate set and its resolution state remain visible. A relation-based assumption never creates a committed `sem.reference`.

| Wires | Contract |
| --- | --- |
| `relation.scope` | Owns the candidate inventory, resolution state, reference mention, turn and mention span. |
| `relation.role` | Links the scope to the licensed syntax clause, site, property nominal and exact head occurrence. |
| `relation.lexeme`, `relation.demand` | Authorize a predicate, term namespace and source release for the matched property role. |
| `relation.candidate`, `relation.lookup` | Preserve the original candidate and its label after an ownership check, then submit that candidate under the demand. |
| `relation.receipt`, `kb.edge` | The receipt links a request to the uniquely resolved subject and returned attributed edges. It can report an unmatched label, ambiguity, overflow, or unavailable store. |
| `relation.constraint`, `relation.applicable_constraint` | An explicit required or forbidden object IRI and the proof that its single site or property selector matches the licensed role. Matching conflicting constraints block lookup. |
| `relation.attested` | Links an attributed edge to a candidate after rechecking receipt subject, exact predicate and authorized release. |
| `relation.excluded`, `relation.support` | Cite the applicable forbidden edge or a qualifying positive edge. A missing required edge leaves the candidate open. |
| `relation.open`, `relation.uncertain` | Keep candidates visible when evidence is missing or when ambiguity, an unavailable store, or overflow prevents interpreting it. |
| `relation.block`, `relation.result` | Explain blocked retrieval, ties and abstentions. A provisional assumption names the supported candidate and links its proof. |

The [frozen experiment](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/experiments/relation-evidence/README.md) compares the relation result and existing origin ranking on the same candidate circuits. The [rules and lexical rows](https://github.com/ml-circuits-research/sop-to-action/tree/main/knowledge/stages/relation-evidence) specify the joins and source authority.
