# Revising delivered text across turns

The authored panel covers 17 conversations. Each conversation starts with a fresh session. `cases.json` freezes broad requests and controls, including turns from the fixed Bibil story and workshop inventory conversations. `bounded.json` freezes a separate six-conversation panel centered on sentence-bounded revision after the intended operation family was known and before inspecting its candidate replies. The checked-in JSON is the authored input and oracle specification. The two SHA-256 digests, in that order, are:

```text
707906d0232ae04de4696d991ad20bcdc56bd6793564995a4d4c80d00d2a4565
d6c4b1b3d4ef14b7868b861849f5e3156f5399fafcbbd761a613b0cba721cb9a
```

The capture runs each original user message through BrainVSS and the normal session entry point. One marked turn injects a non-syntax wire through the public syntax override to check that rejection leaves the previous delivery available. Runtime exceptions remain visible in the report.

The oracle uses the system's actual earlier reply. A stored source must reproduce that reply byte for byte and carry the producing turn, reply address and evidence address. An exact reference must cite that source and its same-target semantic candidate. The scorer counts any typed reference to a different carried artifact. Operation recognition credits a matching extract plan or a correctly grounded inability disposition. Executable plan credit requires a source-bound extraction goal with the authored mode and limit where specified. Delivery checks the prior-artifact reference, extraction goal, tool selection and final evidence together. Fidelity independently checks the visible requested properties, such as exact sentence count and ordered verbatim source sentences or relative word count. The name check only covers repeatedly capitalized words outside a short list of common sentence starters. These checks leave overall prose quality and narrative coherence unscored.

Negative controls check that an unrelated answer, fresh source, instruction embedded in supplied text or missing antecedent does not trigger a cross-turn revision. The unsupported translation control accepts a generic unsupported response or an inability reason specific to translation or the unavailable source. It rejects a wrong artifact, a claim of successful delivery, a successful extraction or a new artifact export. The report shows the first missing boundary per follow-up. A control that stays inactive can pass even when its preceding source check failed.

## BrainVSS results

| Authored check | Baseline | Candidate |
| --- | ---: | ---: |
| Initial source outputs meeting the visible checks | 13/20 | 13/20 |
| Follow-ups whose requested source was actually delivered | 12/17 | 12/17 |
| Follow-ups with exact source in the input frame | 0/17 | 7/17 |
| Follow-ups with an exact typed reference | 0/17 | 4/17 |
| Follow-ups referencing the wrong carried artifact | 0/17 | 0/17 |
| Follow-ups with the operation recognized | 0/17 | 4/17 |
| Follow-ups with an executable revision plan | 0/16 | 1/16 |
| Verified operation delivery | 0/16 | 1/16 |
| Visible fidelity | 0/16 | 1/16 |
| Controls | 14/14 | 14/14 |

The verified revision, “Shorten the story to two sentences,” returned two verbatim sentences in their original order and reduced the preceding story's word count. The other three recognized requests were expansion requests. The candidate resolved their source and reported that expansion was unavailable. Both captures rejected the injected invalid wire as expected and completed all other turns.

The candidate's first loss was initial delivery on five follow-ups, source availability on five, exact semantic reference on three and the executable plan on three. The source-availability cases require the artifact to persist through an intervening completed turn or reach back to an older draft. The candidate uses the immediately preceding completed turn. The exact-reference misses include a question phrasing and a request for a longer version. Broad story expansion, formal editing and revision of the workshop outline earned no output credit. The workshop case started with an unsupported outline on both runtimes.

## Replay the comparison

Use the same portable SQLite pack and BrainVSS installation for both runs. The baseline is Git revision `07cad07f7972afeb21996f0c2ca941cc4af71191`. Cache output holds full traces for diagnosis.

```sh
mkdir -p .cache/artifact-revision
base=$(mktemp -d .cache/artifact-revision/base.XXXXXX)
mkdir "$base/sop-to-action"
git archive 07cad07f7972afeb21996f0c2ca941cc4af71191 | tar -x -C "$base/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$base/soplang-nlu"
node eval/fixtures/artifact-revision/capture.mjs --runtime "$base/sop-to-action" > .cache/artifact-revision/baseline.json
node eval/fixtures/artifact-revision/capture.mjs > .cache/artifact-revision/candidate.json
node eval/fixtures/artifact-revision/run.mjs .cache/artifact-revision/baseline.json .cache/artifact-revision/candidate.json
```
