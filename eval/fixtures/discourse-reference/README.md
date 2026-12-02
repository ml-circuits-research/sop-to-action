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

On the original 18-dialogue panel, the candidate observed seven exact referring mentions and verified zero reference bindings. The two source attachments and two delivered prior story artifacts remained observable. The panels measure authored cases only.

```sh
node eval/fixtures/discourse-reference/validate.mjs
node --test eval/fixtures/discourse-reference/*.test.mjs
node eval/fixtures/discourse-reference/run.mjs
node eval/fixtures/discourse-reference/run.mjs --factual

mkdir -p .cache
baseline=$(mktemp -d .cache/discourse-reference.XXXXXX)
mkdir "$baseline/sop-to-action"
git archive a970065 | tar -x -C "$baseline/sop-to-action"
node eval/fixtures/discourse-reference/run.mjs --runtime "$baseline/sop-to-action"
node eval/fixtures/discourse-reference/run.mjs --factual --runtime "$baseline/sop-to-action"
```

Replay needs no reader service. Recording requires the sibling reader and replaces the checked-in syntax snapshot.
