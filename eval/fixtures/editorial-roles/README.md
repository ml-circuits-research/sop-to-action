# Editorial source and transformation roles

This offline experiment borrows FrameNet's distinction between a lexical cue and the roles that make its reading usable. Its question is whether a source-span witness and an owned transformation improve a lexical shortlist before asking the production planner to act. [FrameNet data and annotated valence patterns](https://berkeleyfn.framenetbr.ufjf.br/framenet_data)

The 24 existing WildChat requests come from the two archived 1% replays. A deterministic wording screen and hashed IDs select 12 edit-shaped and 12 neighboring writing requests from distinct conversations. The gold annotation was made from raw prompts before examining runtime output. It specifies literal source, explicit source selector where present, transformation span, and intended operation. There are 10 supplied-source editorial requests, one missing-source request, and 13 controls, including the code-edit case. Twenty-three recorded reads reported OK and one reported no-match. [Selector](select.mjs) · [Independent annotation](gold.json) · [Dataset provenance](../../external/data/WILDCHAT-NOTICE.md)

## Comparison

The production baseline reports all emitted `plan.edit_goal` and `plan.edit_step` wires independently of the experimental adapter. When a production goal has a source passage, the role comparison uses its passage offsets and the literal admitted directive header as a conservative transformation-span surrogate. The nomination baseline proposes an editorial reading whenever a saved syntax clause supplies a declared cue. It supplies no source binding and cannot score an exact role pair.

The role binder requires an aligned imperative or second-person modal and accounts for every header word. It supports a bare rewrite role, a grammar-owned proofreading role, and explicit adverbial register from installed lexical policy. A production-admitted passage can supply source evidence. A single colon followed by a body can also nominate a source in the offline graph, with full header lexical coverage and an owned transform required before the role pair is reported. A candidate with an unbound header role or competing inputs remains open. Prior-artifact selection and arbitrary register constraints remain outside this experiment.

`windows()` is an **offline** coordinate and coverage adapter. It checks source slices and exact lexical coverage using actual saved trace wires. It emits fixture-local windows and spans, and the two SOP rule passes supply nomination, boundary proposal, and role binding. Before production use, a typed stage primitive would need to emit and attest equivalent evidence. The colon proposal cannot authorize execution. Executable credit requires an exact pair, any explicit source selector to be accounted for, and a matching installed `plan.edit_step` on an independently admitted passage. This is credit for the narrow installed capability. Full rewriting or proofreading quality requires separate realization evidence.

## Frozen result

| Measure | Current editorial planner | Lexical nomination | Evidence-bound roles |
| --- | ---: | ---: | ---: |
| Editorial proposals | 0 | 11 | 4 |
| Proposals on controls or missing-source requests | 0 | 2 | 0 |
| Exact source and operation | 0 | 0 | 4 |
| Exact source and transformation pair with correct operation | 0 | 0 | 1 |
| Strict false acceptances relative to available evidence | 0 | 2 | 3 |
| Verified executable editorial plans | 0 | 0 | 0 |

The strict nomination column counts nominations on ineligible requests. The strict role column counts proposed pairs that miss either gold span or the operation. All four roles found the exact source and intent. Three grammar-correction proposals retained a leading politeness word outside the independently annotated transformation span. The rules remained frozen after that observation. One selected grammar-correction turn had also appeared in the earlier diagnostic sample of planning misses. The exact pair used an already admitted source. Two writing controls formed noneditorial production plans. The panel therefore demonstrates diagnostic gains and zero executable editorial gain. Production promotion requires separate evidence.

## Reproduce

```sh
node eval/fixtures/editorial-roles/run.mjs
node --test eval/fixtures/editorial-roles/editorial-roles.test.mjs
```

[Saved reads](brainvss.json) contain the 35 necessary prefix reads, keyed by selected turn, and no separately copied transcript. They replay using the installed portable pack and require no reader service. Their selection digest is `f6733ab48dd30c74fc773835d68f0298ae259eabd04d13a89a3078b87a31ce49`, and their parse digest is `3232e79d0def870c4c0ccef3133d89d18f01f743e99229110c168bfbaac56ac4`. To regenerate from the original saved full reads, run:

```sh
node eval/fixtures/editorial-roles/freeze.mjs \
  .cache/register-edit/wildchat1.final.syntax.json \
  .cache/register-edit/wildchat2.final.syntax.json
```

The source parse digests are `0a9478a4f77d7ecf7230f4f72e3442edf1321fa3ada58e0e1e55e9b3d4323de7` for `general-transfer-01` and `ccf9b9a4ebfe5a5630248edb27df1529deb4899592f9554da5af58ea0d8a6a71` for `conversation-transfer-02`. The runner reports the pre-gold digests for [nomination and boundary](rules.sop), [binding](bind.sop), and [lexemes](lexemes.sop). The [schema](schema.sop) validates fixture wires against visible trace references.
