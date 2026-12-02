# Short fiction evaluation

The state-plan runtime turns a narrow set of fiction requests into a bounded sequence of actions. These evaluations count delivered stories separately from artifact goals and keep observable prose checks separate from plan validity.

## Authored transfer

The same frozen BrainVSS syntax drove both runtimes on 22 independently authored prompts. The requests and gold roles were fixed before the candidate code or output was examined. Eleven prompts ask for a brief story about an explicit subject. Eleven controls test exact length, title, genre, negation, quotation, compound obligations, an unresolved subject, or adjacent formats. The checker follows the executed state result, actor binding, and composition into the delivered reply. [Authored fixtures, runner, and oracle](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/fiction-transfer)

| Runtime | Rabbit prompts | Other named characters | Other subjects | Total stories | Controls without story activation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline `5898133` | 0/5 | 0/3 | 0/3 | 0/11 | 11/11 |
| State-plan candidate | 4/5 | 0/3 | 0/3 | 4/11 | 11/11 |

All four stories were brief at 64–65 words and five or six sentences. All kept the intended topic and an active protagonist. Both delivered requests that specified a single name preserved it. The checker independently replayed the action preconditions and effects, found an earlier state change required by a later action, and verified the order of the realized fragments in all four stories. The separate prose check for explicit causal wording left all four unscored. One action sequence accounted for all four. Both runtimes answered the controls with generic unsupported replies. The controls establish that no story ran and supply no evidence of a correct factual or poetic reply.

## Held-out WildChat request sample

The topic-blind detector excluded both previously reserved 200-conversation selections. Of the remaining 33,228 turns in 19,600 conversations, 540 turns in 458 conversations met the bounded prompt and explicit story or tale criteria. The sampler took one salted-hash turn per conversation and filled 64 slots stratified by original category and single- or multi-turn length. It selected 62 creative-writing conversations, one language conversation, and one writing conversation. This cohort measures short explicit requests. It favors the recognized English directive construction and omits indirect requests, many multipart turns, and text over 220 UTF-16 code units. [Selection and replay procedure](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/fiction-transfer/external.mjs)

| Runtime | Turns with a story goal | Turns with story execution | Delivered stories | Unsupported replies |
| --- | ---: | ---: | ---: | ---: |
| Baseline `5898133` | 4/64 | 0/64 | 0/64 | 64/64 |
| State-plan candidate | 5/64 | 0/64 | 0/64 | 64/64 |

Both ran the same BrainVSS capture and portable SQLite pack, with zero reader or execution errors. The added goal did not advance to execution. Human relevance was unscored. The authored successful cases establish operation on those specific rabbit requests. This separate sample supplies no measured delivery gain.

### Frozen syntax and first missing story boundary

The 64 saved BrainVSS circuits had 23 single imperative clauses and 41 multiclause structures. No circuit had zero clauses or a single clause of another form. The remaining observations overlap.

| Syntax observation | Turns / 64 |
| --- | ---: |
| Any clause modifier | 15 |
| Any nominal dependent | 64 |
| A nominal with the head `story` or `tale` | 63 |
| A `story` or `tale` head with a dependent outside the fixed simple-determiner set | 21 |
| Any relation wire | 62 |
| Any coordination wire | 18 |

The candidate's first missing story boundary was a story goal on 59 turns and an actor binding linked to that goal on five. No turn reached a ready story plan. The tallies describe reader shapes and observed stage evidence. Identifying a particular modifier or clause pattern as the cause would require controlled tests on other inputs. [Aggregate replay tool](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/fiction-transfer/external.mjs)

## Mixed conversation regressions

Four matched replays compared the integrated story and graph-path candidate with `5898133` on 1,021 frozen user turns. The portable SQLite pack, selected turns and syntax were the same on each side. The comparator applied the same current automated checks to both sets of replies. [Replay and comparison commands](../evaluation.md)

| Pool | Turns | Changed replies or dispositions | Nonempty grounding before → after | Passed / failed / unscored checks before → after |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 340 | 2 | 31 → 35 | 25 / 231 / 18 → 29 / 227 / 18 |
| WildBench development | 16 | 0 | 3 → 3 | 4 / 12 / 0 → 4 / 12 / 0 |
| WildChat `general-transfer-01` | 332 | 0 | 2 → 2 | 0 / 0 / 1 → 0 / 0 / 1 |
| WildChat `conversation-transfer-02` | 333 | 0 | 2 → 2 | 0 / 0 / 1 → 0 / 0 / 1 |

The two fixed replies moved from unsupported to `state_found` on the named-character requests for Juh and Bibil. Four checks for expected wording or minimum sentence count changed from failing to passing. The 25 prior passes stayed green. The fixed checks establish these observable changes. Human narrative quality remains unscored, and neither reserved sample supplies a measured story delivery gain.

## Optional subjective reading

One Luna reader rated three delivered stories from a convenience sample. It saw the English prompts and replies, scored each dimension from 1 to 5, and had no part in the deterministic checks above.

| Requested subject | Topical fit | Narrative coherence | Prose quality |
| --- | ---: | ---: | ---: |
| Rabbits | 4 | 4 | 2 |
| A traveler | 4 | 5 | 3 |
| A hero called Bibil | 5 | 5 | 3 |

The reader could follow the action and resolution, particularly the bridge repair and fox rescue. Repeated sentence openings with the same actor made the prose sound mechanical. These three ratings say little about other topics, and the external story cohort had no delivered prose to rate.

## Exact sentence counts

An independent panel froze 24 prompts before candidate inspection. Against `3abd349`, exact constraints grounded correctly on 6/11 authored story requests, up from 0/11. Four of those six delivered all verified events with the requested English sentence count. One retained the bound without finding an executable plan and one required 99 sentences for a five-segment plan. The other five exact requests remained unsupported. Neither runtime falsely activated on the twelve controls, and the single maximum request remained unsupported.

The English sentence count uses ICU segmentation independently from runtime rendering. The checker also validates the action effects, evidence ownership, ordered fragment content, and literal topic or name when specified. It does not rate fluency. A separate topic-blind detector selected 15 natural writing requests with explicit counts, including two stories or tales. No request in that cohort acquired an executable bound or a verified delivery. All 1,021 turns in the four mixed replays retained the same replies and outcomes. [Fixtures, commands and sampling limits](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/bounded-output)
