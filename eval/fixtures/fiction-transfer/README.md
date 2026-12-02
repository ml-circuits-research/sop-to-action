# Directed short fiction transfer

The 22 prompts and gold requirements were fixed before looking at the candidate story implementation, reader parses, or outputs. Eleven affirmative prompts request one brief English story about an explicit subject. They cover singular and plural rabbits, novel named characters, other kinds of protagonists, and an object topic. Eleven controls request unsupported constraints or a different operation, mention a quoted instruction, negate the story request, combine obligations, or leave the subject unresolved.

The quality observations are independent of the runtime story template. Brief form uses two to eight unique sentences and 12 to 160 words. Topic and name checks use the authored requirements. An active-protagonist signal requires the named or topical actor to govern a recognized action. A causal-link signal requires an explicit causal connector between distinct action roles with a recoverable actor. These lexical signals are conservative and leave ambiguous passages unscored. They do not assess aesthetics, originality, or the coherence of every sentence. Execution and any trace-level state checks are reported separately from the observable prose checks.

## Authored replay

```sh
node eval/fixtures/fiction-transfer/run.mjs
node eval/fixtures/fiction-transfer/run.mjs --runtime-dir /path/to/baseline/sop-to-action
node --test eval/fixtures/fiction-transfer/oracle.test.mjs
```

| Runtime | Rabbit topics | Other named characters | Cross-topic | Total stories | Controls without story activation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline `5898133` | 0/5 | 0/3 | 0/3 | 0/11 | 11/11 |
| Candidate state-plan runtime | 4/5 | 0/3 | 0/3 | 4/11 | 11/11 |

The four stories were 64–65 words and five or six sentences. All had the requested topic and the two cases that specified a single name preserved it. Each story had an active protagonist, at least two identifiable prose event roles, and a verified sequence of dependent state transitions linked to the ordered realized fragments. The explicit prose causal-link signal was unscored in all four. One action sequence accounted for all four stories. Both runtimes answered every negative control with generic unsupported wording. These controls establish abstention on the story path and supply no positive evidence for factual or poetic replies.

## Independent WildChat sample

The sampler starts with the pinned 20,000-conversation English project pool and excludes both reserved 1% seed selections. An anchored pattern looks for an affirmative writing or telling directive, a singular determiner, up to five bounded descriptor words, and the word `story` or `tale`. It checks prompt length and line or sentence shape independently of any subject or character. Where several eligible turns occur in one conversation, a salted hash selects one. The existing sampler then allocates 64 slots by source category and original single- or multi-turn status using seed `fiction-explicit-transfer-01`.

Of 33,228 nonreserved user turns, 540 in 458 distinct conversations matched the detector. The 64 sampled requests came from 38 single-turn and 24 multi-turn creative-writing conversations, one single-turn language conversation, and one multi-turn writing conversation. This is a deliberately enriched sample of short explicit requests. It favors the recognized directive forms and omits indirect prompts, many multipart requests, and text over 220 UTF-16 code units. The detector provides no independent labels about genre, topic, feasibility or user satisfaction.

```sh
node eval/fixtures/fiction-transfer/external.mjs --select
node eval/fixtures/fiction-transfer/external.mjs --record
node eval/fixtures/fiction-transfer/external.mjs --replay before /path/to/baseline/sop-to-action
node eval/fixtures/fiction-transfer/external.mjs --replay after
```

Selection, reader capture and reports are saved under ignored `.cache/fiction-wildchat-transfer/`. The two runtimes share the saved reader capture and portable SQLite file. Each sampled turn runs in an independent session. The checker measures observable story delivery and validates the linked state result, composition and execution evidence. Human relevance remains unscored.

| Runtime | Turns with a story goal | Turns with story execution | Delivered stories | Unsupported replies |
| --- | ---: | ---: | ---: | ---: |
| Baseline `5898133` | 4/64 | 0/64 | 0/64 | 64/64 |
| Candidate state-plan runtime | 5/64 | 0/64 | 0/64 | 64/64 |

The shared BrainVSS snapshot produced scorable syntax for all 64 prompts. Both replays completed without execution errors. The one additional story goal did not reach a tool or deliver a story. The selection digest is `7c6f7affd11ca947d5334e7de4583ffa2dab08242c3ac4df14f5dec3aa220b97`.
