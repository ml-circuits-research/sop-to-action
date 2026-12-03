# Relation evidence through the dialogue entrypoint

Run from the repository root.

```sh
node libs/semantics/eval/operational-grounding/run.mjs
node libs/semantics/eval/operational-grounding/run.mjs --browser
node libs/semantics/eval/dialogue-continuity/run.mjs
```

The first command builds an indexed SQLite browser-format pack in a temporary directory and replays the frozen panel against it and the memory store. Both enter through `createDialogueSemantics` with only the store supplied. The runner interprets each opening and follow-up in order and checks the outgoing semantic wires and their archived references. The `--browser` option also exercises automatic discovery of the installed `knowledge/data/browser.sqlite`. It expects the checked Wikidata5M snapshot.

The portable panel covers 35 follow-ups in six conversations, plus one unsupported question control. It uses authored saved syntax in the same format as BrainVSS output. The product, book and film records and the adverse source records are synthetic. Their graph edges exercise the same implementation as the geography records. Geography facts in the portable pack are deliberately incomplete. The local browser checks use the installed release and verify the exact relation, objects and provenance.

The country cases hold the two reference candidates fixed and switch the demanded relation. A second country conversation holds the current text and syntax fixed and changes the earlier named topic. The gate also checks duplicate labels in the authorized namespace, a label only in a foreign namespace, an unknown label, an incoming edge, a matching predicate from a foreign graph source, a missing graph store, and a question outside the licensed syntax. Typed require and forbid inputs target the current property in its syntax circuit. A known forbidden edge excludes its candidate. A required edge missing from the graph leaves the candidate open. A supported assumption leaves other unexcluded candidates in the semantic basis.

| Parsed follow-up check | Indexed SQLite | Memory |
| --- | ---: | ---: |
| Follow-ups passed | 35 | 35 |
| Candidate options retained in scope | 70 | 70 |
| Scoped roles / predicate demands | 35 / 32 | 35 / 32 |
| Authorized edge attestations | 30 | 30 |
| Provisional assumptions / ties | 18 / 2 | 18 / 2 |
| Open candidates / candidates excluded by an attested edge | 30 / 4 | 30 / 4 |
| Unexcluded and unselected alternatives | 48 | 48 |
| Bounded label reads / outgoing predicate reads | 58 / 54 | 58 / 54 |
| Reads on openings and unsupported or blocked inputs | 0 | 0 |

Both backends produced the same outcomes. The installed pack passed four additional checks with its Wikidata5M evidence IDs. The portable continuity replay passed 40 controlled cases and 631 recorded conversations, with 1,358 user turns and 727 prefix ablations. It found zero mechanical failures, one structurally attested change due to history, and zero mandatory bindings. That replay checks source fidelity and continuity. It supplies no labels for whether a natural turn should trigger an evidence demand or whether a provisional choice resolves the user's intent.

On the 1,358 committed user turns in the portable replay, 1,334 had saved syntax. Five turns (5/1,358) published an eligible `relation.role`. All five published `unlicensed_term` because their property terms had no lexicon row. No turn published a predicate demand or a provisional assumption (0/1,358 for each). These counts use the ordinary dialogue runs and count each status at most once per turn. They exclude the controlled cases and no-history ablations. This measures exposure to the relation rules in this sample. Correctness of natural reference resolution remains unscored.

The targeted gate covers licensed possessive and `of it` questions with exact current syntax spans, an earlier typed topic and a local candidate. It checks source-qualified outgoing predicates and current property-targeted typed constraints. Arbitrary property requests, natural-language conversion of exclusions into typed constraints, and use of these semantic wires by downstream response generation are outside this gate's coverage.
