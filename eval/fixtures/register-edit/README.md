# Source-bound register edits

The authored panel and separate topic-transfer panel freeze 31 requests before inspecting their candidate outputs. They cover contractions, formal and professional register, concision, and controls for quoted material, ambiguous contractions, possessives, missing sources, negation and competing operations. The comparator uses runtime `92155d8` and its original BrainVSS source policy. The candidate uses a separate BrainVSS capture on the same prompts because its source admission can parse only the directive. Both use the same portable SQLite pack.

The oracle checks the original passage boundary, the goal and method that own it, and ordered, nonoverlapping span edits and receipts. It independently replays the edits and verifies the visible text. Expansion requires the predeclared exact result. Register checks preserved facts, removal of named informal phrases and a relevant wording change. Concision checks a token-count decrease and retained facts. These authored checks score specific visible properties and do not give a global quality grade to partial rewrites. Whitespace alone earns no credit.

| Authored operation | Cases | Baseline | Candidate |
| --- | ---: | ---: | ---: |
| Contraction expansion | 9 | 0 exact | 5 exact |
| Formal or professional register | 6 | 0 meaningful partial | 3 meaningful partial, 1 meets predeclared wording and preservation checks |
| Concision | 3 | 0 | 0 |
| False activations on controls | 13 | 0 | 0 |

Among the controls, the candidate preserved a quoted directive while expanding the surrounding contraction, verified three no-change outcomes and abstained on an ambiguous contraction. These controls are separate from the nine positive expansion cases. All 31 author-written turns replayed without reader or runtime errors on both sides. An unsupported response earns no edit credit.

## Natural transfer

The topic-blind screen excludes both reserved WildChat groups by their original seeds. It considers explicit English register, concision or contraction wording in leading edit directives followed by supplied text bounded by a colon or line break. After the exclusions, 19,600 conversations contained 33,228 user turns. The screen found 25 matching turns in 23 conversations. It flagged 23 register turns and two concision turns. The separate explicit contraction-expansion stratum had zero matches, so external operation-specific transfer remains unmeasured. The selector keeps at most one hashed turn per conversation per stratum, with a fixed maximum of 24, and retains all 23 general conversations here. Both runtimes returned unsupported on all 23, with zero edit goals, tool executions or useful edits. No raw external transcript or snapshot is checked in.

An independent Sol review inspected redacted linguistic and privacy indicators for all selected turns and annotated the task form before examining individual runtime outputs. It found no concrete exclusions in the material reviewed and identified supplied text on all 23. The review classified 15 as tone-only, six as combined, one as concision-only and one as uncertain. These are one-off annotations on redacted information. They do not certify that the raw material is safe, that requests are all achievable, or that a person reviewed the conversations. No prose rating or model judgment is part of the checker or runtime.

| Candidate boundary observation | Turns |
| --- | ---: |
| Leading rewrite/edit phrasing | 21 |
| Leading make/change phrasing | 2 |
| Bounded source envelope | 9 |
| Ordinary reader input | 11 |
| Quarantined source envelope | 3 |
| First missing boundary at source admission | 14 |
| Bounded and reader OK, first missing boundary at edit goals | 9 |

The largest observed boundary gap is source admission. The nine bounded turns also give no evidence of transfer through grounding. These observations identify where evidence stops and do not establish which syntax rule or wording caused each miss.

The mixed suite replayed 340 fixed, 16 WildBench development, 332 general WildChat and 333 conversation WildChat turns. The admission refresh rerouted 0, 0, 11 and 10 reader entries respectively. All 1,021 replies, dispositions and automated check verdicts were unchanged.

## Replay

Run from the repository root with the portable SQLite pack installed. Authored snapshots are included. Use `--record` to make fresh captures and name them separately when admission policies differ.

```sh
mkdir -p .cache/register-edit
base=$(mktemp -d .cache/register-edit-92155d8.XXXXXX)
mkdir "$base/sop-to-action"
git archive 92155d8 | tar -x -C "$base/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$base/soplang-nlu"

node --test eval/fixtures/register-edit/oracle.test.mjs
node eval/fixtures/register-edit/run.mjs --runtime "$base/sop-to-action"
node eval/fixtures/register-edit/run.mjs --snapshot eval/fixtures/register-edit/brainvss-envelope.json
node eval/fixtures/register-edit/run.mjs --transfer --runtime "$base/sop-to-action"
node eval/fixtures/register-edit/run.mjs --transfer --snapshot eval/fixtures/register-edit/transfer.envelope.json

node eval/fixtures/register-edit/selection.mjs
node eval/fixtures/register-edit/run.mjs --external --record --runtime "$base/sop-to-action"
node eval/fixtures/register-edit/run.mjs --external --record --snapshot .cache/register-edit/brainvss-envelope.json
node eval/fixtures/register-edit/run.mjs --external --runtime "$base/sop-to-action"
node eval/fixtures/register-edit/run.mjs --external --snapshot .cache/register-edit/brainvss-envelope.json
```

## Second iteration

The immediate baseline is `45fb294`. The 23 lexical development conversations were already inspected at the aggregate boundary level during the first iteration. The second holdout excludes all 23 and both reserved WildChat cohorts. A broader topic-blind screen looks for an editing verb and explicit register, concision or contraction terms near a separated source, including directives after a text block. It found 50 turns in 42 conversations across 33,195 turns and 19,577 conversations. It capped the stratum sample at 32 and retained one turn per conversation, producing 32 general candidates and one contraction-wording candidate. The latter did not clearly request expansion, so it supplies no verified expansion gold. These are lexical matches and may include different or combined tasks. Selection was frozen before observing candidate replies.

Natural evaluation now verifies the passage's ownership and offsets independently of goal formation or edit delivery. For natural source envelopes, exterior whitespace can differ between the selection screen and the runtime span. The runtime span must still match the untouched prompt by exact offsets. The previous oracle required the full trimmed screen text to equal the runtime substring and could report a mismatch when only exterior layout differed. The updated checker also extracts the scope of explicit length or preservation wording. It reports these constraints separately and leaves them unscored when their interpretation cannot be established independently. A nontrivial verified edit means the reply shows actual, traceable substitutions, with the rest of the exact source unchanged. It carries no inference about overall register or content quality.

| Natural panel and boundary | Baseline `45fb294` | Second candidate |
| --- | ---: | ---: |
| Development source passages verified | 9/23 | 17/23 |
| Development partial goals and tool runs | 0/23 | 2/23 |
| Development nontrivial verified edits | 0/23 | 1/23 |
| Holdout source passages verified | 9/33 | 10/33 |
| Holdout partial goals and tool runs | 0/33 | 1/33 |
| Holdout nontrivial verified edits | 0/33 | 0/33 |

The verified development edit preserved both numeric literals, with none missing or added. The second development execution and the single holdout execution returned `edit_unchanged`. These outcomes remain separate from successful edits. On the holdout, 23 candidate turns first stopped at source admission, nine at goal formation and one at delivery of an actual edit. No natural candidate acquired a grounded exact contraction-expansion goal. The explicit-length and source-preservation phrase screen supplied no independently gradable output constraints in these cohorts. Content quality is unscored.

The 31 authored regressions moved from five to six verified positive contraction edits and from three to four meaningful register partials. The number of partials meeting the independent wording and preservation checks stayed at one. Concision remained unsupported, and control false activations stayed at zero. On the four mixed suites, policy refresh reran 0, 0, 11 and 12 entries. All 1,021 delivered replies, dispositions and automated-verdict outcomes were unchanged against the first-iteration reports.

To reproduce the second comparison, create an archive using `45fb294` in the commands above. Record each runtime separately so its source admission and reader are exercised together. Use `--external` for the prior 23 conversations and `--holdout` for the new 33. Keep all natural captures and reports under the ignored cache.

```sh
node eval/fixtures/register-edit/holdout.mjs
node eval/fixtures/register-edit/run.mjs --external --record --runtime "$base/sop-to-action" --snapshot .cache/register-edit/dev.iter1.syntax.json
node eval/fixtures/register-edit/run.mjs --external --record --snapshot .cache/register-edit/dev.iter2.syntax.json
node eval/fixtures/register-edit/run.mjs --external --runtime "$base/sop-to-action" --snapshot .cache/register-edit/dev.iter1.syntax.json
node eval/fixtures/register-edit/run.mjs --external --snapshot .cache/register-edit/dev.iter2.syntax.json
node eval/fixtures/register-edit/run.mjs --holdout --record --runtime "$base/sop-to-action" --snapshot .cache/register-edit/holdout.iter1.syntax.json
node eval/fixtures/register-edit/run.mjs --holdout --record --snapshot .cache/register-edit/holdout.iter2.syntax.json
node eval/fixtures/register-edit/run.mjs --holdout --runtime "$base/sop-to-action" --snapshot .cache/register-edit/holdout.iter1.syntax.json
node eval/fixtures/register-edit/run.mjs --holdout --snapshot .cache/register-edit/holdout.iter2.syntax.json
```
