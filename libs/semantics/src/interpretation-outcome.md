# Semantic interpretation outcome

The unified goal entry returns one `sem.interpretation_outcome` in the outgoing circuit for each valid current-turn input. Its `turn` reference identifies the original input and its status describes the evidence available at this stage.

| Status | Evidence in the outgoing circuit |
| --- | --- |
| `missing_syntax` | The current turn has no saved syntax. |
| `no_licensed_goal` | Saved syntax is present and this projection licensed zero goal hypotheses. |
| `goal_hypotheses` | The outcome cites the saved syntax and the licensed current-turn goal roots. |

The outcome cites the available syntax and provides separate clause links when the reading supplies clauses. The goal slices continue to start at their respective roots. A semantic outcome records the result of interpretation separately from downstream argument availability. A cited hypothesis can still contain unresolved roles and incomplete context. Reapplying the outcome projection preserves the same wire. Conflicting outcomes, invalid references and ambiguous current-turn identity raise a type error.
