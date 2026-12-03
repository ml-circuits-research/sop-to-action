# Descriptive record directives

The paired A2 replay uses frozen native syntax, the same history window and the pinned browser SQLite snapshot. The baseline installs only the interrogative record frame and lookup declarations. The extended arm also installs the direct and marked directive declarations. Every baseline wire is checked for exact preservation.

| Cohort | Turns | Goals | Prior record scopes | Other interrogatives | Other imperatives | Composites | Added directive scopes | Added unresolved proofs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Natural dialogue | 1,358 | 1,294 | 19 | 468 | 643 | 164 | 1 | 1 |
| MT-Bench, IFEval, ARC | 480 | 698 | 1 | 195 | 424 | 78 | 0 | 0 |

The audit found 199 simple one-complement `write` imperatives. They were outside the descriptive lookup task. Unscoped interrogatives included quantity questions, copular questions lacking the required matrix demand or plain topic, and questions with extra attachments. The corpus also contained `describe` and `explain` imperatives with qualified topics, unresolved references or other dependent material. The single additional corpus match came from a uniquely attached marked topic. Direct topic directives are covered by typed controls, with zero additional frozen direct matches.

The same interpreter reads the installed verbs, topic ports, marker, recipient and record relations from SOP. The directive cites its own native clause and topic, and the marked directive also cites the uniquely owned relation. Controls replace the SOP verb, marker and recipient with unseen test values, reject ambiguous and crossed arguments, and preserve distinct source records with the same gloss. Relevance remains unresolved. [Frozen receipt](receipt.json)

```sh
node --test libs/semantics/test/native-record-evidence.test.mjs
node libs/semantics/eval/native-record-directives/run.mjs | diff -u libs/semantics/eval/native-record-directives/receipt.json -
npm run review:sop
```

## Follow-up audit

Among the 663 previously unscoped standalone interrogatives, 270 had no information demand and 170 had a value demand. The remaining demands were selection (79), manner (62), quantity (37), reason (18), person (12), degree (9), place (5), and time (1). The most frequent clause shape had one subject and one complement with no modifier (313). That surface shape still contains questions whose nominal topic has its own relation or an unsuitable demand.

Eight unscoped copular questions had one native subject, one complement, a matrix value demand at a nominal head, and no explicit modifier, polarity, auxiliary, ellipsis or relation on the clause or nominal ports. The captured topics were `a language model`, `media equation theory`, `multivariate analysis`, `mustering fields`, `my name`, `that`, `the oldest country`, and `the top 6 resorts`. Each occurred once.

A follow-up could construct exact full-topic keys from ordered A1 nominal dependents for the first four shapes. The other four supply negative controls for possession, deixis, superlatives and quantity. Additional controls should include a stored head-only decoy, the captured `central limit theorem` case with its extra native relation, an ambiguous attachment, and a sibling's topic. The exact-key arm should keep an explicit no-match result when no complete topic is stored.
