# Command candidate exposure

Run from the repository root.

```sh
node libs/semantics/eval/command-candidates/run.mjs --controlled-only
node libs/semantics/eval/command-candidates/run.mjs
node libs/semantics/eval/command-candidates/run.mjs --private-evidence
```

The runner replays saved BrainVSS readings and attributed historical replies through `createDialogueSemantics` in conversation order. The isolated projection receives the canonical current semantic circuit after commit. The replay uses a null knowledge store so unrelated relation lookups work offline. Each command candidate must cite the current user turn, its sole imperative clause, an exact initial verb span, the ordered syntax complement inventory when applicable, and the full source tail. Each port must cite an exact current head span governed by the clause. Prepositional ports also cite their relation and marker span. The runner verifies each source reference against the committed circuit and its archive. Only command candidates, ports and optional source-scoped attachments may be added by projection.

The controlled panel exercises unfamiliar calibration and deburring, an invented verb, case folding, a retained qualifier and an exact typed annotation. It also exercises negation, embedded and quoted commands, supplied text, first and sibling clauses, an explicit subject, and incomplete or misaligned readings. A verified outer command with a quoted or colon-delimited tail retains the raw payload and yields zero inner ports. The full panel produced seven candidates with seven ports across 17 cases, plus a separate intervention that attached one exact qualifier and withheld one ineligible attachment.

| Portable replay pool | Conversations | Turns | Candidate turns | Exact verb surfaces | Case-folded verb spellings |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed benchmark | 27 | 340 | 16 | 10 | 8 |
| WildBench | 10 | 16 | 0 | 0 | 0 |
| WildChat | 594 | 1,002 | 101 | 41 | 31 |
| Combined | 631 | 1,358 | 117 | 45 | 35 |

There were 101 standalone candidates and 16 with opaque tails. Fifty-eight candidate turns were follow-ups. All 117 candidates passed source and scope checks. The projection added 122 direct ports, 20 prepositional ports and zero planning or action wires. Twenty-four turns lacked current syntax, 695 had no imperative clause, and 522 had an imperative clause without a candidate. The syntax provides surface verbs, so the lemma count is zero. The aggregate receipt includes results by selected replay cohort and checksums for the portable inputs, the controlled panel, the rules and both projections.

These coverage counts measure exposure. Precision and recall require independent judgments about which requests and essential arguments are present, including turns where projection withheld a candidate. The optional private review packet samples only passing turns. It deterministically selects distinct conversations and folded verb spellings, with one ambiguity when eligible, using short current excerpts screened for sensitive or identifying content. The packet and its source excerpts stay in the ignored, owner-only local cache.

One blinded Sol batch rated two of eight candidates adequate and six partial. The governing command generally survived. A recipient, requested response length, repetition count or language could remain buried in the literal tail or appear as a grammatical complement. A planner needs an additional semantic role and constraints check before using such a port. The batch covered exposed candidates and provides no estimate of missed commands. [Scrubbed judgments and packet hash](review-sol.json)
