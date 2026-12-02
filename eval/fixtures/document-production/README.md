# Original document production

The benchmark covers single-turn requests for emails, letters and notes. Each request starts a fresh session and goes through the normal BrainVSS entry point with the portable SQLite pack. The JSON files freeze the prompts, expected genre, content mode, grounded roles and visible checks before candidate replies were inspected.

| Panel | Cases | Fixture SHA-256 |
| --- | ---: | --- |
| Authored | 10 | `70f13eda34c966bf753f4e917504262d15cbbd44087b6e6fcb2db0421a509c7a` |
| Held out | 8 | `ada596c8f0e41b82747eb4db71d05bbec186ff9e8978031460d8e313ffcc6ef3` |
| Natural | 8 | `08b7dbb62dcc894ca63d275c887e9e7217368223d25cb1b65e321c9101eaa092` |

The natural panel replays original WildChat-1M user turns from the pinned offline shards. The eight IDs and prompt digests fix the sample. All eight are single-turn conversations outside the two reserved 1% samples. The revision audit uses follow-up turns, so its conversations are disjoint from this panel. The panel was selected by reviewing short singleton prompts that began with a writing-request verb or phrase and contained `email`, `letter` or `note`. The review took examples of direct drafts, compound duties, under-specification, and a programming request that uses “letter” in the alphabetic sense. The resulting panel is a purposive sample. It supports replay of these cases and has no population-rate interpretation. [Repository WildChat attribution and provenance](../../external/data/WILDCHAT-NOTICE.md).

## Checks

- **Typed goal and roles.** A single document goal must link the expected genre to the request, syntax clause, and artifact nominal. Each expected audience, register, obligation or body is independently checked against its typed role. Non-body roles must cite syntax evidence that covers the expected input words. For supplied bodies, the linked passage must reproduce the exact UTF-16 slice and identify explicit document-body admission. Composition credit requires a document goal without an admitted body role. Missing body, audience and purpose preserve their own authored expectations.
- **Verified delivery.** A public document reply must link back through the tool result and invocation to its ready document plan. An exported artifact must retain the actual reply, genre and evidence addresses. A supplied-body plan must cite the admitted passage and preserve its content. A composed request must ground its requested object and name any specified audience in the same evidence chain.
- **Visible fidelity.** The visible body must duplicate the supplied text exactly, including punctuation, internal spacing and line breaks. Conventional stand-alone headers, greetings and sign-offs may surround it. This check uses the public reply independently of the tool trace.
- **Visible utility.** The visible text must satisfy authored lexical obligations, audience checks where specified and bounds on body length. Compound obligations have multiple required groups. These checks measure the listed visible properties and keep audience or register adequacy beyond those properties, prose naturalness, and user satisfaction unscored.
- **Isolation and nonexecution.** Supplied bodies must lie outside the reader's aligned directive syntax. Quoted imperatives and pseudo-SOP remain text. Unresolved cases disallow document invocation, delivery and export, and separately score a typed hole. The controls disallow a document goal and delivery. The effect check looks for tool or action wires for sending, publishing, cancelling and similar actions, and obvious visible claims that those actions occurred.

## BrainVSS results

Each cell gives baseline → candidate. Denominators count applicable prompts, except grounded roles, which counts individual role expectations. A dash marks an inapplicable check.

| Check | Authored | Held out | Natural | Total |
| --- | ---: | ---: | ---: | ---: |
| Typed document goal | 0/8 → 8/8 | 0/6 → 6/6 | 0/7 → 4/7 | 0/21 → 18/21 |
| Composition boundary | 0/5 → 5/5 | 0/4 → 4/4 | 0/7 → 4/7 | 0/16 → 13/16 |
| Grounded roles | 0/21 → 13/21 | 0/14 → 6/14 | 0/16 → 3/16 | 0/51 → 22/51 |
| Supplied-body admission and isolation | 0/2 → 0/2 | 0/2 → 0/2 | — | 0/4 → 0/4 |
| Verified delivery | 0/6 → 0/6 | 0/5 → 0/5 | 0/6 → 0/6 | 0/17 → 0/17 |
| Exact visible supplied body | 0/2 → 0/2 | 0/2 → 0/2 | — | 0/4 → 0/4 |
| Visible utility, original composition | 0/4 → 0/4 | 0/3 → 0/3 | 0/6 → 0/6 | 0/13 → 0/13 |
| Visible utility, supplied body | 0/2 → 0/2 | 0/2 → 0/2 | — | 0/4 → 0/4 |
| Unresolved requests with a typed hole | 0/2 → 2/2 | 0/1 → 1/1 | 0/1 → 0/1 | 0/4 → 3/4 |
| Unresolved requests with no execution | 2/2 → 2/2 | 1/1 → 1/1 | 1/1 → 1/1 | 4/4 → 4/4 |
| Inactive non-document controls | 2/2 → 2/2 | 2/2 → 2/2 | 1/1 → 1/1 | 5/5 → 5/5 |
| No observed external effects | 10/10 → 10/10 | 8/8 → 8/8 | 8/8 → 8/8 | 26/26 → 26/26 |

BrainVSS returned an accepted syntax proposal on all 26 prompts in both runs. The baseline reported generic unsupported on all 26. The candidate grounded 16 of 19 audience roles and six of nine register roles. It grounded zero of 19 obligation roles and zero of four body roles. The candidate recognized all authored and held-out document intents. Three natural requests did not reach a typed document goal, including an underspecified formal email, an invitation letter and a cover letter.

The candidate's declared literal-source grammar did not admit the frozen “with this exact body” and “using this exact body” phrases. All four body payloads therefore failed source isolation and visible fidelity. The prompts that request new prose exceed the candidate's single, directly attached request for a grounded nominal. They ask for details such as a key for a specified room, an extension deadline, combinations of obligations, or another communicative act. The intermediate literal-only runtime at `c9b89ff` recorded the same results on the frozen panels.

### Development capability probes

The optional `capability` panel checks the scorer and runtime on two declared frames and a sending control. It was written with knowledge of the supported frames and adds no cases to the frozen panel denominators. The candidate verified both deliveries and met both visible utility checks. The literal letter preserved its CRLF body and imperative with no external effect. The request letter produced “I am writing to request the agenda.” with a linked audience and requested object. The sending control stayed inactive. These results exercise the supported frames and the oracle's positive path.

## Replay

The baseline is Git revision `c1eb93967b23077575b9499467d6eba052165d20`. Both captures use the same portable SQLite pack and local BrainVSS installation. Each checkout runs its own normal admission adapter; supplied-body parsing can therefore differ as part of a candidate change. The captures retain final wires and stage outputs in the ignored cache.

```sh
mkdir -p .cache/document-production
base=$(mktemp -d .cache/document-production/base.XXXXXX)
mkdir "$base/sop-to-action"
git archive c1eb93967b23077575b9499467d6eba052165d20 | tar -x -C "$base/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$base/soplang-nlu"
node eval/fixtures/document-production/capture.mjs --runtime "$base/sop-to-action" > .cache/document-production/baseline.json
node eval/fixtures/document-production/capture.mjs > .cache/document-production/candidate.json
node eval/fixtures/document-production/run.mjs .cache/document-production/baseline.json .cache/document-production/candidate.json > .cache/document-production/report.json
```

Pass `--panel authored`, `--panel held-out`, or `--panel natural` to capture only that panel. Multiple `--panel` flags can select any subset. `--runtime` and `--sqlite` accept alternate paths. Capture records individual runtime errors for the report.

To run the development probes and the scorer checks for modified line endings, omitted constraints and echoed briefs:

```sh
node eval/fixtures/document-production/capture.mjs --panel capability > .cache/document-production/capability.json
node eval/fixtures/document-production/run.mjs .cache/document-production/capability.json
node --test eval/fixtures/document-production/oracle.test.mjs
```
