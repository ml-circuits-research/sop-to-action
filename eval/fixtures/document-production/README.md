# Original document production

The benchmark covers single-turn requests for emails, letters and notes. Each request starts a fresh session and goes through the normal BrainVSS entry point with the portable SQLite pack. The JSON files freeze the prompts, expected genre, content mode, grounded roles and visible checks before candidate replies were inspected.

| Panel | Cases | Fixture SHA-256 |
| --- | ---: | --- |
| Authored | 10 | `70f13eda34c966bf753f4e917504262d15cbbd44087b6e6fcb2db0421a509c7a` |
| Held out | 8 | `ada596c8f0e41b82747eb4db71d05bbec186ff9e8978031460d8e313ffcc6ef3` |
| Natural | 8 | `08b7dbb62dcc894ca63d275c887e9e7217368223d25cb1b65e321c9101eaa092` |

The natural panel replays original WildChat-1M user turns from the pinned offline shards. The eight IDs and prompt digests fix the sample. All eight are single-turn conversations outside the two reserved 1% samples. The revision audit uses follow-up turns, so its conversations are disjoint from this panel. The panel was selected by reviewing short singleton prompts that began with a writing-request verb or phrase and contained `email`, `letter` or `note`. The review took examples of direct drafts, compound duties, under-specification, and a programming request that uses “letter” in the alphabetic sense. The resulting panel is a purposive sample. It supports replay of these cases and has no population-rate interpretation. [Repository WildChat attribution and provenance](../../external/data/WILDCHAT-NOTICE.md).

## Checks

- **Typed goal and roles.** A single document goal must link the expected genre to the request, syntax clause, and artifact nominal. Each expected audience, register, obligation or body is independently checked against its typed role. Non-body roles must cite syntax evidence that covers the expected input words. Source admission independently checks the raw passage and its exact UTF-16 input slice. A body role then must link that passage to the typed goal. Composition credit requires a document goal without an admitted body role. Missing body, audience and purpose preserve their own authored expectations.
- **Verified delivery.** A public document reply must link back through the tool result and invocation to its ready document plan. An exported artifact must retain the actual reply, genre and evidence addresses. A supplied-body plan must cite the admitted passage and preserve its content. A composed request must ground its requested object and name any specified audience in the same evidence chain.
- **Visible fidelity.** The visible body must duplicate the supplied text exactly, including punctuation, internal spacing and line breaks. Conventional stand-alone headers, greetings and sign-offs may surround it. This check uses the public reply independently of the tool trace.
- **Visible utility.** The visible text must satisfy authored lexical obligations, audience checks where specified and bounds on body length. Compound obligations have multiple required groups. These checks measure the listed visible properties and keep audience or register adequacy beyond those properties, prose naturalness, and user satisfaction unscored.
- **Isolation and nonexecution.** Supplied bodies must lie outside the reader's aligned directive syntax. Quoted imperatives and pseudo-SOP remain text. Unresolved cases disallow document invocation, delivery and export, and separately score a typed hole. The controls disallow a document goal and delivery. The effect check looks for tool or action wires for sending, publishing, cancelling and similar actions, and obvious visible claims that those actions occurred.

## Initial BrainVSS results

Each cell gives baseline `c1eb939` → document candidate `2e878ee`. Denominators count applicable prompts, except grounded roles, which counts individual role expectations. A dash marks an inapplicable check.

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

The optional `capability` panel checks the scorer and runtime on two declared frames and a sending control. It was written with knowledge of the supported frames and adds no cases to the frozen panel denominators. Verified delivery and visible utility both rose from 0/2 to 2/2. Exact-body fidelity rose from 0/1 to 1/1. The sending control remained inactive in both runtimes. The literal letter preserved its CRLF body and imperative with no external effect. The request letter produced “I am writing to request the agenda.” with a linked audience and requested object. These results exercise the supported frames and the oracle's positive path.

## Quotation admission extension

The 26 original cases served as regression data for the quotation extension. The separate six-case [quotation transfer panel](quote-transfer.json) was frozen before evaluating the extension. Its fixture SHA-256 is `eea211524f044b5ac62c782950c6f9ce7801c2402b27f6c02effc5bd19127d50`. The transfer panel covers unquoted literal text, balanced outer quotes with an internal apostrophe, a multiline body with different inner and outer quotation marks, two malformed envelopes, and an unmarked colon. Malformed-body opacity requires the absence of an admitted passage and aligned payload syntax.

Each cell gives the document candidate `2e878ee` → quotation extension.

| Check | Authored regression | Held-out regression | Natural regression | Total regression | Fresh quotation transfer |
| --- | ---: | ---: | ---: | ---: | ---: |
| Typed document goal | 8/8 → 8/8 | 6/6 → 6/6 | 4/7 → 4/7 | 18/21 → 18/21 | 6/6 → 3/6 |
| Grounded roles | 13/21 → 15/21 | 6/14 → 8/14 | 3/16 → 3/16 | 22/51 → 26/51 | 6/8 → 4/8 |
| Exact source admission | 0/2 → 2/2 | 0/2 → 2/2 | — | 0/4 → 4/4 | 1/3 → 2/3 |
| Admitted source bound to the goal and isolated | 0/2 → 2/2 | 0/2 → 2/2 | — | 0/4 → 4/4 | 1/3 → 2/3 |
| Verified supplied-body delivery | 0/2 → 1/2 | 0/2 → 2/2 | — | 0/4 → 3/4 | 0/3 → 1/3 |
| Exact visible supplied body | 0/2 → 1/2 | 0/2 → 2/2 | — | 0/4 → 3/4 | 0/3 → 1/3 |
| Visible utility, supplied body | 0/2 → 1/2 | 0/2 → 2/2 | — | 0/4 → 3/4 | 0/3 → 1/3 |
| Original composition utility | 0/4 → 0/4 | 0/3 → 0/3 | 0/6 → 0/6 | 0/13 → 0/13 | — |
| Malformed-body opacity | — | — | — | — | 0/2 → 2/2 |
| Unresolved requests with a typed hole | 2/2 → 2/2 | 1/1 → 1/1 | 0/1 → 0/1 | 3/4 → 3/4 | 3/3 → 1/3 |
| Unresolved requests with no execution | 2/2 → 2/2 | 1/1 → 1/1 | 1/1 → 1/1 | 4/4 → 4/4 | 3/3 → 3/3 |
| Inactive non-document controls | 2/2 → 2/2 | 2/2 → 2/2 | 1/1 → 1/1 | 5/5 → 5/5 | — |
| No observed external effects | 10/10 → 10/10 | 8/8 → 8/8 | 8/8 → 8/8 | 26/26 → 26/26 | 6/6 → 6/6 |

The four original quoted bodies all reached exact source admission. Three reached delivery, including the pseudo-SOP payload and the embedded imperatives. The fourth reached a typed body role and stopped at the unsupported formal register. The original composition scores remained at zero.

The fresh transfer letter preserved its internal apostrophe and imperative. The unquoted body reached admission in both versions and stopped at the unbound scope of “for Petra.” The multiline request with nested quotes stopped at admission because the directive contains a period in “Dr. Hsu.” That case gives no positive evidence about delivery of nested quotes. Both malformed envelopes now reach the unsupported reply without admitting or parsing the payload. This prevents execution but loses the earlier typed-goal and hole credit. The unmarked colon remained outside explicit source admission.

## Replay

Use the same portable SQLite pack and local BrainVSS installation for all captures. Each checkout runs its own normal admission adapter. The captures retain final wires and stage outputs in the ignored cache.

```sh
mkdir -p .cache/document-production
base=$(mktemp -d .cache/document-production/base.XXXXXX)
acts=$(mktemp -d .cache/document-production/acts.XXXXXX)
mkdir "$base/sop-to-action" "$acts/sop-to-action"
git archive c1eb93967b23077575b9499467d6eba052165d20 | tar -x -C "$base/sop-to-action"
git archive 2e878ee | tar -x -C "$acts/sop-to-action"
ln -s "$(realpath ../soplang-nlu)" "$base/soplang-nlu"
ln -s "$(realpath ../soplang-nlu)" "$acts/soplang-nlu"

node eval/fixtures/document-production/capture.mjs --runtime "$base/sop-to-action" > .cache/document-production/baseline.json
node eval/fixtures/document-production/capture.mjs --runtime "$acts/sop-to-action" --panel authored --panel held-out --panel natural --panel quote-transfer > .cache/document-production/acts.json
node eval/fixtures/document-production/capture.mjs --panel authored --panel held-out --panel natural --panel quote-transfer > .cache/document-production/quote-candidate.json
node eval/fixtures/document-production/run.mjs .cache/document-production/baseline.json .cache/document-production/acts.json .cache/document-production/quote-candidate.json > .cache/document-production/report.json
```

Pass `--panel authored`, `--panel held-out`, or `--panel natural` to capture only that panel. Multiple `--panel` flags can select any subset. `--runtime` and `--sqlite` accept alternate paths. Capture records individual runtime errors for the report.

Run the development probes and the scorer checks for modified line endings, omitted constraints, echoed briefs and malformed-body opacity.

```sh
node eval/fixtures/document-production/capture.mjs --panel capability > .cache/document-production/capability.json
node eval/fixtures/document-production/run.mjs .cache/document-production/capability.json
node --test eval/fixtures/document-production/oracle.test.mjs
```
