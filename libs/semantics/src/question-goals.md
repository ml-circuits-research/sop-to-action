# Direct question goals

`projectQuestionGoals(circuit)` adds one `sem.request_goal` to an admissible current user question. The input is a trusted syntax-to-semantics `Circuit` or array of parsed SOP wires. It can already contain command goals. The projection preserves their addresses and wires.

A question goal uses the same root as a command goal. The root references its turn, interrogative clause, and a `sem.question_candidate`. The candidate records the exact source opening and verb. The target describes the unresolved information in the grammatical question. A WH opening leaves an `unknown_value` target. A polar opening leaves `proposition_truth` with the overt subject span. The turn retains the whole written question. Marked relations retain their syntax edge and exact lexical spans. In-scope mentions, reference candidates, and property readings remain available when the input carries them. A property reading retains the evidence for its current role and mention, including open and excluded candidates. The property-question round-trip test verifies that a separate read-only planning pass can recheck that evidence from the isolated goal circuit.

The current rules cover one English interrogative clause with a final question mark and an independently anchored opening, verb, and, for polar questions, a subject after the opening. Ambiguous span ownership, quotation, supplied passages, and multiple clauses can withhold a goal. Grammar and source are both required. The projection does not infer the missing answer, a relation predicate, or whether an operation is available. A second-person modal such as “Could you …?” carries `intent=question_or_request` because it can also function as an indirect request. The projection otherwise leaves `intent=underdetermined`.

The focused unit suite checks the evidence contract and includes structural negatives. The corpus run replays the frozen natural-dialogue inputs and checks every emitted question graph against its source. Its total is all deduplicated user turns in the pack. The frozen run has 1,358 deduplicated user turns across 631 conversations. Of these, 329 end in a question mark, 508 carry a parsed interrogative clause, and 285 satisfy both signals. The projection emits 97 goals, split into 63 WH and 34 polar. Thirteen of the polar goals carry the question-or-request ambiguity. The projection preserves marked relations in 36 goals and an available reference option in one. These are mechanical selection counts. They do not provide human question labels or a recall estimate.

```sh
node --test libs/semantics/test/question-goals.test.mjs
node libs/semantics/eval/question-goals/run.mjs
```
