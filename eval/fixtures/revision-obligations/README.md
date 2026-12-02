# Does a shorter draft still make the request?

The primary panel contains 11 authored conversations with ordinary English wording. It includes first drafts composed from a communicative act and drafts formatted around a supplied body. One conversation asks for a second revision. The controls are an unsupported translation obligation after a usable draft, a missing email after a numeric answer, and an ordinary story extraction. Four supplementary pronoun conversations reuse the supplied drafts to bypass named-target admission. The primary prompts were frozen before the baseline run. The supplementary prompts were frozen after the baseline exposed the named-target admission boundary and before observing the pronoun results.

| Fixture | SHA-256 |
| --- | --- |
| `panel.json` | `2a0989c6949edc338c87468e5f37ce40712c3386afbcf6235d28ac44397a0e97` |
| `pronoun-panel.json` | `9bed96f7c34faae8ca5d40339de1f818445c50318e29f454aa08f4d1422d15cd` |

The controlled pass supplies authored syntax for both sides of the document pairs, preserving the baseline source admission through the normal reader interface. Arithmetic and story source syntax and the story follow-up carry over from the baseline BrainVSS capture. The harness runs every conversation through a real fresh session and gives it the actual prior output, including after the first revision.

The oracle checks the previous export and matching carried artifact against the original reply, turn and evidence, then checks the new semantic reference through its candidate, extraction evidence and new export. The visible checks separately count the reduction in words and the body sentences, using ICU and excluding a leading addressee. Full object credit requires that the object, including its qualifier chain, occupy the request verb's object position. A declarative mention earns no full object credit. The deadline must modify that request. The condition must occur within the request or in the immediately following sentence referring to it. The addressee and a narrow witness for formal wording are scored independently. A courtesy closing is reported separately. Its removal does not fail utility. A retained closing cannot substitute for a request. The deterministic visible patterns are tailored to the panel's wording and do not measure unrestricted paraphrase or tone.

## Baseline at `8e4881f`

| Cohort | Usable drafts | Exact references | Verified reductions | Preserved act and full object | Useful reductions | Controls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Primary, BrainVSS | 6/9 | 1/9 | 1/9 | 0/9 | 0/9 | 3/3 |
| Primary, controlled | 9/9 | 2/9 | 2/9 | 0/9 | 0/9 | 3/3 |
| Supplementary, BrainVSS | 4/4 | 4/4 | 3/4 | 0/4 | 0/4 | none |
| Supplementary, controlled | 4/4 | 4/4 | 3/4 | 0/4 | 0/4 | none |

The baseline formal email became “Thank you for considering my request.” The controlled Keira request became “To: Keira”. Both shorter replies were exported as the same kind of document. All named document follow-ups failed at artifact reference, where the baseline definite-target vocabulary covers story, description, summary, reply, answer and text. The four supplementary pronoun requests all bound their source. The outputs kept only a heading, only a heading at a requested one-body-sentence bound, an isolated condition, or a declarative full-object mention. None kept the request. The exact-two-sentence story extract succeeded in both runs.

The three missed live composed drafts all delivered with controlled syntax. BrainVSS attached “with the glass doors” and “from the repair shop” to the requesting verb rather than the requested object. It split “the records office” into two linked nominals. A revision depends on its first draft being delivered. For exact length after a previous reduction, the chained case can reach a state where a whole-sentence shortening is no longer possible. The scorer distinguishes export, actual reduction and failure to retain the obligations.

## Named targets alone and combined with required units

All versions use the same authored prompts and checks. The candidate runs replay the baseline BrainVSS syntax and source admissions. The baseline uses the live captures. The names-only runtime is `ff57b83`. The combined candidate adds required request and addressee units.

| Version and reader | Usable drafts | Exact references | Verified reductions | Preserved act and full object | Useful reductions | Controls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Named kinds only, frozen BrainVSS | 6/9 | 6/9 | 4/9 | 0/9 | 0/9 | 3/3 |
| Named kinds only, controlled | 9/9 | 9/9 | 6/9 | 0/9 | 0/9 | 3/3 |
| Combined, frozen BrainVSS | 6/9 | 6/9 | 4/9 | 1/9 | 1/9 | 3/3 |
| Combined, controlled | 9/9 | 9/9 | 4/9 | 1/9 | 1/9 | 3/3 |

The combined runtime shortened the formal email to its addressee and complete request for “a badge for the evening session.” It removed only the courtesy closing. The chained follow-up resolved that shortened draft by name. The names-only runtime resolved the same chain, whose preceding revision consisted entirely of the courtesy closing.

The original nine-turn denominators include requests whose immediately preceding draft already consisted of an addressee and one complete request sentence. For these separately counted turns, the shortest permissible whole-sentence extract already existed. The oracle recognizes that state from the previous visible draft, and credits a source-bound `extract_not_shorter` result with no new export. Missing initial drafts and damaged first revisions do not qualify.

| Version | Already shortest, frozen BrainVSS | Already shortest, controlled |
| --- | ---: | ---: |
| Baseline | no applicable turns | 0/3 correct abstentions |
| Named kinds only | no applicable turns | 0/3 correct abstentions |
| Combined | 1/1 correct abstentions | 4/4 correct abstentions |

Three of the controlled first drafts already fit that minimum. The fourth qualifying turn in the combined run is the chained formal email, also present in the frozen BrainVSS run. The drop from six to four verified reductions in the controlled panel reflects previously counted extracts that lost their request.

The four supplied-body prompts newly resolved by name and produced the same replies as their pronoun counterparts. Neither combined reader mode reached any useful reduction on this subset. Both kept only headings for the context and deadline drafts, the detached condition for the conditional letter, and the declarative object mention for the decoy. In the exact-one-sentence conditional case the independent oracle sees a request and a separate condition, so a whole-sentence method cannot preserve both at that bound. All runtimes had zero bound-specific, source-grounded abstentions on that case, whether named or pronominal. The conditional case would require an explicit inability result or a rewrite that keeps the condition attached to the request. The other supplied examples each have a request that fits in one body sentence, including its complete object and any deadline. They expose selection and addressee losses on supplied bodies without grounded obligations.

All four supplementary cases kept exact source binding and three independently verified length reductions in each version and reader mode. They stayed at zero useful reductions. The three ordinary first drafts missed by BrainVSS remained available through their authored controlled syntax, so those live failures still occur before revision.

## Reproduce

Run from the repository root with the portable SQLite pack and BrainVSS available.

```sh
mkdir -p .cache/revision-obligations
baseline=$(mktemp -d .cache/revision-obligations/base.XXXXXX)
names=$(mktemp -d .cache/revision-obligations/names.XXXXXX)
mkdir "$baseline/sop-to-action" "$names/sop-to-action"
git archive 8e4881f | tar -x -C "$baseline/sop-to-action"
git archive ff57b83 | tar -x -C "$names/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$baseline/soplang-nlu"
ln -s "$(realpath ../soplang-nlu)" "$names/soplang-nlu"
capture=eval/fixtures/revision-obligations/capture.mjs
live=.cache/revision-obligations/baseline-live.json
node "$capture" --runtime "$baseline/sop-to-action" > "$live"
node "$capture" --runtime "$baseline/sop-to-action" --controlled --replay "$live" > .cache/revision-obligations/baseline-controlled.json
node "$capture" --runtime "$names/sop-to-action" --replay "$live" > .cache/revision-obligations/names-live.json
node "$capture" --runtime "$names/sop-to-action" --controlled --replay "$live" > .cache/revision-obligations/names-controlled.json
node "$capture" --replay "$live" > .cache/revision-obligations/candidate-live.json
node "$capture" --controlled --replay "$live" > .cache/revision-obligations/candidate-controlled.json
node eval/fixtures/revision-obligations/check-oracle.mjs
node eval/fixtures/revision-obligations/run.mjs .cache/revision-obligations/{baseline,names,candidate}-{live,controlled}.json
```

## Addressed supplied documents

A subsequent change protected the verified addressee line of literal drafts while leaving their supplied body verbatim on first delivery. On the same primary panel, both frozen BrainVSS and controlled syntax now scored 5/9 verified reductions, 3/9 for the request act with its complete object and 2/9 useful results. Exact references stayed at 6/9 and 9/9 respectively. All three controls passed in each run. Minimal sources correctly declined further shortening in 1/1 live and 4/4 controlled cases. The four supplementary pronoun requests all bound their source; one revision retained all its obligations.

The additional useful reduction kept the supplied request and its deadline in one body sentence. A different reduction kept a request but dropped its separate condition. Verified headers and sentence counts supply independent evidence; they cannot certify the meaning of arbitrary supplied prose.
