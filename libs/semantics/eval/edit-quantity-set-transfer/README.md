# Set-valued edit quantity constraints

This panel evaluates only `syntax_to_semantics` using frozen typed circuits. Four source contexts supply distinct passage and directive structures, with the action verbs Rewrite, revise, Edit and Polish. The 39 cases are controlled interventions on those four contexts, including six joint rename-and-reorder variants. The historical [review](../edit-quantity-multiaxis-transfer/review-sol.json) identified the error that motivated the panel. The corrected case uses the original input byte-for-byte.

The 27 positive cases require the complete inventory of independently source-backed quantities. Distinct units coexist. Two occurrences of the same direction and unit can each carry independent evidence from different source intervals. Opposite directions for one unit suppress that unit while a valid independent dimension can survive. The 12 no-constraint controls cover conflicts without another dimension and malformed or out-of-scope evidence. The checker compares exact turn, passage, directive, action, target, relation, quantity, lexical witnesses and policy for every requested output. It verifies original source slices, schema checks and output cardinality. Results cover semantic interpretation only.

The previous multiaxis strategy at `749a8f5` delivered 4/27 exact positives, all singles. It withheld constraints on 12/12 controls and raised zero errors. On the corrected historical input it emitted zero of the two expected constraints. These scores use the new oracle. The earlier report still reflects its original oracle.

From the repository root, verify the panel and run the installed candidate with Node.

```sh
panel=libs/semantics/eval/edit-quantity-set-transfer
node "$panel/panel.mjs" | cmp "$panel/panel.json"
node "$panel/run.mjs" editQuantitySetStrategies
```

Use `node "$panel/run.mjs" editQuantityMultiaxisStrategies /absolute/old/checkout` to reproduce the previous arm from a checkout at `749a8f5`. The old checkout needs the normal sibling `soplang-nlu` checkout for imports. The runner uses the saved circuits, so it does not invoke a reader or chat runtime.

The frozen set strategy passed 27/27 positives and 12/12 controls with zero errors. The corrected historical case produced both exact relation proofs and all six rename-and-reorder variants passed. Each coordinated claim also retained the exact original group and conjunction witness. These checks establish semantic interpretation on the panel.

[Previous receipt](previous.json) · [Set strategy receipt](candidate.json) · [Eight-case blind review packet](review-packet.json)

Generate the packet with `node "$panel/run.mjs" editQuantitySetStrategies "$(pwd)" --review`. The command emits a packet only when every symbolic case passes.


The independent review approved five of eight outputs, rejected one and marked two uncertain. One foreign-turn witness coincided with loss of a separately supported dimension. Both uncertain cases omitted an explicit disposition for conflicting directions. These judgments are recorded individually and the library gate checks their packet identity. [Stored Sol judgments](review-sol.json)


## Interpreting unresolved groups

A separate opt-in preset, `editQuantityConflictStrategies`, emits one `sem.constraint_group_status` when different original relations support opposite directions for the same owner, source, target and unit. It retains the evidence for both and preserves independent dimensions. The unchanged 39-case gate still scores the effective constraints. The status itself is checked by the stage tests across all four units, both orders, equivalent repetitions and unrelated owners.

```sh
node libs/semantics/eval/edit-quantity-set-transfer/run.mjs editQuantityConflictStrategies
node --test libs/semantics/test/edit-quantity-set.test.mjs
```

The foreign-turn case exposes two separate boundaries. With two `turn.input` wires the existing supplied-directive rule declines ownership and emits no directive. Removing the extra turn and its span restores the directive. A still-missing local lexical witness prevents the quantity sequence from closing. Restoring that witness yields two backed constraints. Recovery of an independently supported dimension from a partly unowned sequence remains open. The saved eight-case judgment applies to the earlier set preset.
