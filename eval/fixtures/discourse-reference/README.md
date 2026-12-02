# Reference resolution observability pilot

Eighteen authored dialogues cover same-turn and consecutive-turn references to pasted text, generated artifacts, and preferences. The gold records 10 bound references, two with competing eligible targets, three unknown targets, and three nonreferential uses. Preferences have their own target kind. A prior preference cannot stand in for a missing draft. Artifact IDs exist only in the gold and identify an artifact type and prior producing request.

The offline validator checks exact half-open UTF-16 intervals against the original turn text, validates artifact identities and anchors, and rejects duplicate targets, invalid chronology, and internal IDs or annotation markers in the user input. The reader and runtime receive only the original turns. A same-turn input can place the target text after its referring expression.

| Artifact | SHA-256 |
| --- | --- |
| `cases.json` | `b41b9bc456d2684faf0398cc83c938ea3643874c967759865d2e4d44ebad1434` |
| `brainvss.json` | `095b14fddca399b42ebb6745bb77307786bb57507350be87e26aec6ca4944f9b` |

## Baseline `a970065`

All 18 referring turns had admitted BrainVSS syntax. The runtime exposed no general decision connecting the exact referring interval to an antecedent or explicitly classifying a reference as ambiguous, unknown, or nonreferential. The panel is therefore **18/18 unobservable** for that decision, with no semantic accuracy assigned.

The auditor verified two narrower observations. The delivered summary and edit point through their execution results to the correct same-turn passage, including exact source offsets. Both preceding story requests delivered the expected artifact kind, and both subsequent requests about those stories produced unsupported replies. None of those observations establishes a referring-span decision. The remaining referring turns also produced unsupported replies. Unsupported delivery alone leaves the reference disposition unmeasured.

## Controlled factual transfer

A separate 13-dialogue panel supplies controlled description records and capital/currency edges for seven countries. Six cases expect a usable binding, three have competing targets, two lack an antecedent, and two quote the referring words without making the corresponding request. Both runtimes use the same reader snapshot. The factual checker verifies the referring token's offsets, the candidate's link to the earlier lookup result, the antecedent span owned by that description request, and the selected fact and execution receipt used for the delivered property answer.

| Artifact | SHA-256 |
| --- | --- |
| `factual.json` | `9f57e5ae0aac82ecb18e5e5172a5929a5cb183874b82fbc03417c8d3757d2c82` |
| `factual.brainvss.json` | `31d92786462f38fcc2cb6541edddc414beadb01be205567b025afa4f61ea2e69` |

| Check | Baseline `a970065` | Semantic-stage candidate |
| --- | ---: | ---: |
| Verified referent and both source spans | 0 / 6 | 5 / 6 |
| Verified binding and downstream answer | 0 / 6 | 4 / 6 |
| Verified ambiguous target set | 0 / 3 | 0 / 3 |
| Exact referring mentions observed | 0 / 13 | 12 / 13 |

One positive had an eligible candidate without a proven role. Another bound the referent, but the imperative property request reached no selected lookup. The factual candidate reported five `bound`, one `candidate_only`, six `no_candidate`, and one `unassessed` state. Empty abstention fell from 13 to one. Neither `no_candidate` nor `unassessed` establishes that a reference is semantically unknown or nonreferential.

On the original 18-dialogue panel, the factual-focus auditor observed seven exact referring mentions and verified zero bindings. The two source attachments and two delivered prior story artifacts remained observable. A separate artifact-link check scored the two prior-story targets. It verified 0/2 on `a970065` and `07cad07`, and 1/2 with artifact revision enabled. “Please shorten that story” selected the delivered traveler story, with the determiner and head attested at the full referring interval. The title request remained unsupported. The check follows the selected artifact to the earlier public reply, evidence, and producing request. The panels measure authored cases only.

```sh
node eval/fixtures/discourse-reference/validate.mjs
node --test eval/fixtures/discourse-reference/*.test.mjs
node eval/fixtures/discourse-reference/run.mjs
node eval/fixtures/discourse-reference/run.mjs --factual

mkdir -p .cache
baseline=$(mktemp -d .cache/discourse-reference.XXXXXX)
mkdir "$baseline/sop-to-action"
git archive a970065 | tar -x -C "$baseline/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$baseline/soplang-nlu"
node eval/fixtures/discourse-reference/run.mjs --runtime "$baseline/sop-to-action"
node eval/fixtures/discourse-reference/run.mjs --factual --runtime "$baseline/sop-to-action"
```

Replay needs no reader service. Recording requires the sibling reader and replaces the checked-in syntax snapshot.

## Same-turn candidate sets

Three frozen panels score prior-mention candidates separately from references and downstream actions. Each expected candidate names an exact earlier source interval and its grammatical role. The auditor follows both the referring and antecedent span references back to the original turn, verifies the governing syntax edge, and compares the whole candidate set. Missing one repeated occurrence fails exact-set credit. Empty controls verify only that the circuit forwarded no prior-mention candidates.

The original 12-case panel exposed a mismatch with the initial article-only rule and is development evidence after that observation. The two disjoint panels were frozen before the strengthened implementation was replayed. Reader-wording and hand-authored shuffled syntax graphs have separate denominators. These authored tests give no estimate of natural transfer.

| Panel | Reader wording, nonempty exact sets | Controlled order, nonempty exact sets | Empty controls |
| --- | ---: | ---: | ---: |
| Original development panel | 0 / 5 → 3 / 5 | 0 / 2 → 1 / 2 | 5 / 5 → 5 / 5 |
| Disjoint common-noun panel | 0 / 5 → 3 / 5 | 0 / 2 → 0 / 2 | 4 / 4 → 4 / 4 |
| Disjoint lexical-name panel | 0 / 4 → 2 / 4 | 0 / 1 → 1 / 1 | 3 / 3 → 3 / 3 |

The common-noun and lexical-name reader panels verified five and three individual candidates, respectively. The passing disjoint shuffled graph verified two earlier antecedents with source token positions below 10 and a referring token at position 10, with deliberately unrelated syntax IDs. The two missed common-noun controlled graphs produced no lexical spans, so the first observed gap preceded candidate selection. Both disjoint duplicate-surface reader cases recovered only one of two expected occurrences. All 31 local cases produced zero selected references and zero audited downstream actions.

The comparison baseline was `ff15011`. On the earlier 18-case and 13-case panels, the candidate added zero local proposals and preserved the prior semantic verdicts, including five verified factual referents and four verified property answers. No local candidate gets credit as a resolution.

| Panel | Manifest SHA-256 | Syntax replay SHA-256 |
| --- | --- | --- |
| `local-order` | `71c80235e819cc2ed155dd1b6605d4783789ef71f658d37fca642df82438eefc` | `7b4cb1f96d39e76b7c6cc400a28a5e73e1e1036016e3d89b522fc8e5c86bcc12` |
| `local-determiner` | `390f90366d68d91ae0d118672b3f0be073c86af76c863f6621bd8617b672d8dc` | `f484dc9d0614cc1d718e5c8916e13731710a0ad72d25befd07ceea4392946e2f` |
| `local-names` | `d3925c566bbd20908fca14d141000ec3510adb02ade34dccbf81f0b0d569187f` | `436410af08383c9e52b9f39b1afa5b2530399a9edf65a50da2a277d799ffe7a5` |

```sh
node eval/fixtures/discourse-reference/local-order.mjs
node eval/fixtures/discourse-reference/local-order.mjs --determiner
node eval/fixtures/discourse-reference/local-order.mjs --names
```

To compare a baseline, export `ff15011` into a repository-local directory as above and pass its path to `--runtime`. The replay stores the two original controlled graphs and three disjoint controlled graphs separately from the live reader cases through their manifest membership.
