# Revision follow-ups in WildChat

The audit selects original English follow-ups that contain a short imperative or an embedded expression for shortening or extending a previous answer. An utterance must follow at least one earlier user turn, fit within 280 UTF-16 units, and contain no line break or colon. The text detector provides a reproducible sampling frame. Some matches may have other obligations or refer to a different object.

The two reserved 1% samples are excluded. In the remaining 19,600 conversations, 32 turns across 31 conversations matched. A salted hash selects one turn per conversation and up to 24 from each direction. The resulting 30 prefixes contain 72 original user turns. The selection digest is `67457ce9153e6eb14deb6dc4b32ba9cb33f1cc98c9218722f563de2241eb172e`. Raw turns and reader recordings remain in the local cache.

```sh
node eval/fixtures/artifact-revision/natural.mjs --select
node eval/fixtures/artifact-revision/natural.mjs --record
node eval/fixtures/artifact-revision/natural.mjs
node eval/fixtures/artifact-revision/natural.mjs --story-context
node eval/fixtures/artifact-revision/natural.mjs --document-context
```

All replays use the same frozen BrainVSS syntax for the follow-ups and the same portable SQLite pack. The original replay preserves all user turns and uses the actual Olivaw reply at each step. The story replay substitutes one independently recorded producer request, “Write a story about rabbits.”, before each unchanged follow-up. The document replay substitutes “Draft a formal email to Mira to request the invoice.” with controlled syntax declared in the runner. The runtime composes the email, including the addressee, full request and courtesy closing. The substitutions measure what a revision can do when the producer succeeds. They cannot establish which artifact or action the original user intended.

The counters check the public reply, carry address, producing turn, selected reference, sentence budget and exact ordered source slices of a strictly shorter delivery. Declared structural spans retain their whitespace and consume no sentence slots. A deictic occurrence measures only a word aligned to the input. Use `--runtime PATH` to replay a different checkout with the same source and index.

On baseline `07cad07` the previous answer in all 30 original prefixes was unsupported. The substituted story was delivered in all 30 cases. Neither replay selected or revised an artifact.

| Context and direction | Follow-ups | Prior text carried exactly | Prior text selected | Verified shorter extract |
| --- | ---: | ---: | ---: | ---: |
| Original, shorten | 24 | 0 | 0 | 0 |
| Original, expand | 6 | 0 | 0 | 0 |
| Substituted story, shorten | 24 | 24 | 10 | 9 |
| Substituted story, expand | 6 | 6 | 2 | 0 |

On original prefixes, BrainVSS accepted a proposal on all 30 producer requests. Each produced zero planning outputs. Ten shortening requests and two expansion requests now report a missing artifact. In the controlled story replay, one selected shortening had an unsupported constraint. Both selected expansion requests reported the unavailable method.

A one-time reading classified the original producer requests by primary purpose: 12 constrained writing requests, eight requests to transform existing text, seven requests for explanation or synthesis, two requests for technical guidance and one request for song lyrics. Three of the eight transformations supplied their text inline and five depended on earlier context. These categories guide work on the producer. They are judgments about demand, separate from the deterministic scores above.

## Document preservation comparison

The before run used `8e4881f`. The after run used the revision-preservation changes. Each context replayed the full sample of 24 shortening and six expansion follow-ups with the selection digest above.

| Context and direction | Follow-ups | Carried matching artifacts before → after | Selected carried artifacts before → after | Verified shorter deliveries before → after |
| --- | ---: | ---: | ---: | ---: |
| Original, shorten | 24 | 0 → 0 | 0 → 0 | 0 → 0 |
| Original, expand | 6 | 0 → 0 | 0 → 0 | 0 → 0 |
| Substituted email, shorten | 24 | 24 → 24 | 10 → 10 | 9 → 9 |
| Substituted email, expand | 6 | 6 → 6 | 2 → 2 | 0 → 0 |

Both email runs produced the same expected draft for all 30 substitutions. One selected shortening reported an unsupported constraint. Both selected expansion turns reported that expansion was unavailable. The original runs produced identical counters and final statuses.

| Check among the nine verified email reductions per run | Before | After |
| --- | ---: | ---: |
| Exported the shorter delivery as an email | 9 | 9 |
| Retained the request act and explicit object, “the invoice” | 9 | 9 |
| Retained the exact addressee line and following blank line | 0 | 9 |
| Retained both the request with its object and the addressee | 0 | 9 |
| Verified both protected ranges from rendered source through extraction and re-export | 0 | 9 |

The last row requires both output slices to match their recorded source text and coordinates, link to the extraction and its prior requirements, and retain the original template-unit provenance in the re-exported email. The audit checks preservation of these declared parts. It leaves style, fit to the original conversation, broader preservation of meaning and user satisfaction ungraded.
