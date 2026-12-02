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
