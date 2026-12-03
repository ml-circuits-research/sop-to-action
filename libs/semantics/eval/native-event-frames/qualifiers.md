# Native event port qualifiers

The replay uses the saved native circuits of 480 official turns and 1,358 natural turns with the installed context policy and the pinned version-one SQLite evidence pack. It folds only already-typed predicates or relation markers for tabulation. It reads no utterance text and runs no reader.

The creation catalog puts writing verbs in `command.create` alongside general creation verbs. The catalog assigns one direct-complement `theme` to creation and one to rewriting. The event distinguishes the predicate and polarity. The role distinguishes uniquely supported, open, and competing ports. Each port identifies the original nominal, whose head and dependents remain available as syntax. Before this change, local qualifiers were available as raw syntax edges. A3 already linked separately recognized response constraints to their owning obligation.

On both the pinned version-one browser pack and the pre-rebuild browser pack, A3 preserved 1,067 requested action obligations. Its creation and rewrite obligations used these wires.

| Frame | Obligations | Turns | Predicate counts | Theme statuses | Owned response constraints |
| --- | ---: | ---: | --- | --- | ---: |
| Creation | 261 | 259 | write 230, create 23, compose 6, draft 2 | 234 supported, 21 alternatives, 6 open | 7 obligations |
| Rewrite | 36 | 36 | rewrite 29, summarize 4, paraphrase 3 | 26 supported, 3 alternatives, 7 open | 1 obligation |

All 297 frames had unmarked polarity. The supported ports and the candidate ports under alternatives were direct complements. A3 retained the original A2 event, role and port wires and three creation obligations carried event-role preferences. Creation's ordinary theme nominal already carries the artifact head when the reader supplies it. Rewriting's theme denotes the putative source operand. Its nominal alone cannot establish a source payload or an output artifact.

The recurring gap was a local relation's membership in the port specification. Nominal edges with markers such as `about` and `for` repeatedly qualify creation's object. Saved clause attachments with `in` qualify heterogeneous shapes such as style, sections or form. A structural reference lets downstream code inspect an owned relation while preserving its original marker and nominal. Inferring audience, topic, representation, or length requires separate rule evidence. The same applies to modifiers and numeric units embedded in a nominal, clause-level directives, and downstream artifact methods.

A2's qualifier rules require a supported direct port on an unmarked event, a current nominal-to-nominal relation, and a target exclusive to that construction. A3 uses the same graph rules at admission to reject duplicated or unsupported references. Omitting the optional slot preserves admission for older circuits. The fixtures transfer to a novel frame, nominal and marker, retract the native attachment, and block ambiguous, competing, coordinated, negated, and cross-owner claims.

The paired replay removes only the new port citations before A3. When present, their native relation wires already exist on both sides. The replay checks exact A3 and ordinary A4 equality after removing the new citations. The replay verified 175 citations on 163 supported ports across 163 turns. Among requested actions, 146 creation obligations carried 158 citations and five rewrite obligations carried five. Creation contributed 64 `about` and 44 `for` citations. The same rule also transferred to retrieval, translation and communication. These counts measure structural ownership.

```sh
node --test libs/semantics/test/native-event-port-qualifiers.test.mjs
node libs/semantics/eval/native-event-frames/qualifiers-replay.mjs | diff -u libs/semantics/eval/native-event-frames/qualifiers-receipt.json -
npm run review:sop
```
