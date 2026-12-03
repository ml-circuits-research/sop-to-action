# Native method availability

Run the paired A4 replay from the repository root.

```sh
node libs/planning/eval/native-method-gap/run.mjs > /tmp/native-method-gap.json
diff -u libs/planning/eval/native-method-gap/receipt.json /tmp/native-method-gap.json
node --test libs/planning/eval/native-record-continuity/controls.test.mjs
```

The replay uses 480 official and 1,358 natural turns. It uses captured native syntax wires, speaker and position metadata, and up to four preceding syntax frames. Both arms share relation, event and role-preference projections. The baseline record catalog keeps its interrogative frames and policies. The second arm also installs the directive frames and policies. Both A4 arms consume admitted A3 obligations. The receipt pins the official fixture and capture digests, natural syntax archive, SQLite pack, context policy and record catalog. [Receipt](receipt.json)

The panel contains 1,992 obligations. At baseline, 15 were refined and 1,977 were pending. Method availability is counted once per obligation that carries the `method_missing` blocker. Blocker combinations retain the complete set of reasons, including cases where a different reason takes priority.

| Baseline reasons | Obligations |
| --- | ---: |
| Method missing only | 1,266 |
| Method missing and dependent scope open | 379 |
| Method missing and response target unresolved | 76 |
| Method missing, dependent scope open, and response target unresolved | 11 |
| Method missing and goal role unresolved | 1 |
| Composite activation unresolved only | 157 |
| Composite activation unresolved and dependent scope open | 83 |
| Other pending combinations | 4 |
| Refined | 15 |

Of the 1,266 obligations with method availability as their sole blocker, 796 were requested actions and 470 were information questions. A3 retained 232 creation, 27 rewrite, 10 translation and 7 retrieval event frames among the actions. The remaining 520 had no event frame. The questions included 124 value, 51 selection, 47 manner and 28 quantity demands. A typed information demand was absent on 189 questions.

Creation is the largest typed action family. Its event roles can support structure preparation, while general artifact creation needs a verified specification and an executable method that fulfils it. Local rewrite tools require a verified payload and an explicit operation or source span. A native nominal or contextual preference supplies a possible mention. The syntax-only capture offers neither operation bindings nor exact payload evidence for general rewriting. An information demand identifies what is being asked and still needs a grounded operation with admissible operands.

Description and definition requests that already supply a uniquely owned nominal can use the installed record lookup. The directives bridge these requests into the existing captured-record projection. A3 replays the directive under its captured frame and port declaration. A4 checks its original obligation, topic, scoped lookup receipt and captured record. A5 keeps the directive reference on the candidate destination. A6 projects the bounded value and its source evidence, and A7 renders a possible match. One natural directive gained a refinement and a captured record, moving the panel from 15 to 16 refinements. All existing refinements remained. These counts measure licensed stage outputs. They do not grade answer relevance.

The chain controls cover installed descriptive and definition directives, an unseen authored directive frame and port, evidence removal, ambiguous attachment, mixed goals, forged ownership, and address renaming. The CNL check confirms that two attributed candidates and a sibling pending action each retain their own sentence. [Chain controls](../native-record-continuity/controls.test.mjs)
