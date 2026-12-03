# Evaluate a stage and a conversation

## Latest verified stage snapshot — 2026-12-03

The current deterministic Markdown corpus passed **2,450/2,450** stage cases after the browser SQLite catalog rebuild. The newer native A2→A5 paired panel replays **1,838** saved turns: 480 official-benchmark turns and 1,358 natural turns. A2's port-qualifier change added 175 source-relation citations across 163 supported ports without changing ordinary A3 obligations or A4 results. A4's advisory creative grammar produced 162 paths for 41 of 201 eligible preparations; ordinary A4 and A5 stayed identical, including 19 invocations. These are structural and continuity measurements, not a chat-quality score. [A2 paired replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/native-event-frames/qualifiers.md) · [A4 paired replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/eval/native-creative-planning/README.md)

The separate A7 response-mode experiment compared 18 strict/metaphorical pairs built from supplied fiction, analogy or verification inputs. One blind Luna reviewer preferred the metaphorical wording in all 16 differing pairs. It does not measure autonomous creation or live conversation quality. Keep grounded correctness, tentative usefulness, unsupported factual claims, clarification frequency and latency as separate evaluation columns. [Response-mode limits](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/realization/eval/response-modes/README.md) · [Daily handoff](https://github.com/ml-circuits-research/sop-to-action/blob/main/statusandplans.md)

The smaller corpus and repository-test counts in the historical sections below belong to earlier recorded runs; they are not the current denominators. The latest full repository run passed 850/852 before a broken documentation link was corrected. Its targeted navigation retest then passed 3/3. The remaining known failure is the external A1 botanical article-summary probe, which is tracked in the formalizer error report. The full suite has not been rerun after the documentation-only correction.

## Conversational semantic evaluation

The primary dialogue unit is a current saved BrainVSS reading and the preceding conversation's circuits. The portable evaluation contains 631 distinct conversations, 265 with follow-ups, and 1,358 user turns. Each of the 727 follow-ups is run with a full prefix and a matched empty-prefix control. The portable arm uses the historical Olivaw answers. The separately screened authentic arm restores original assistant messages for 83 WildChat conversations with 135 follow-ups. These natural assistant messages currently contribute speaker-attributed literal text. Controlled cases can also include typed assistant circuits.

In the exploratory portable strategy, one of the 727 later turns gained a tentative candidate from history. No contextual candidate changed the recorded semantic interpretation on the 135 authentic follow-ups. Forty controlled dialogue cases passed, including 28 observed changes when removing history. In a separately judged targeted sample from eight authentic conversations, two semantic outputs adequately represented the task, four were partial and two were inadequate. Both cases that needed earlier meaning omitted it. This sample does not estimate a corpus-wide rate. [Dialogue gate and receipt](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/dialogue-continuity) · [Portable corpus provenance](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/natural-dialogues)

## Current semantic library measurements

The reference `syntax_to_semantics` suite has 129 cases in 18 families. All 129 pass. Of those, 96 check fields and references, 21 require empty output, 27 check a forbidden pattern and two check absent slots. These groups overlap. Each case has a scored assertion. Thirty emitted wires lack a field-level witness in the matched expectations. Run `node libs/semantics/eval/check-gates.mjs` for the reference corpus, candidate comparison, corrected set-valued panel and saved batch judgment. [Library gate and scoring definitions](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/semantics/eval/README.md)

The opt-in comparative edit strategy has a separate 28-input panel. The reference bound the operation and source on all eight positives but produced no linked quantity. The candidate bound all eight and withheld an out-of-contract claim in all 20 controls. The controls include legitimate requests beyond the narrow policy’s vocabulary. The broader policy catalog tests their meaning separately. [Comparative edit panel and receipts](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/edit-quantity-transfer)

The multi-unit strategy keeps the same graph rules and adds SOP policies for increasing or decreasing words, sentences, paragraphs and characters. On a controlled matrix with four supplied-text contexts, the reference binds 0/32, the narrow policy binds 4/32, and the expanded policy binds 32/32. Its public output circuits also match the reference on all 120 earlier semantic regression cases. One independent Sol batch approved seven of eight actual circuits. Its rejection exposed an incorrect expected abstention for two simultaneous changes on compatible dimensions. Structural gate success overstated semantic coverage for this case. The matrix exercises combinations of four source structures. It does not measure the prevalence or variety of these constructions in natural requests. [Multi-unit semantic evaluation](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/edit-quantity-multiaxis-transfer)

The corrected gate compares the entire set of requested dimensions. Exact positive outputs rose from 4/27 to 27/27 on the same circuits. All twelve controls passed. An independent eight-output review approved five, rejected one and left two uncertain. The rejection concerns loss of an independent dimension in a turn with one foreign witness. The uncertain circuits suppressed opposing directions without a typed conflict visible to the next stage. A later opt-in preset reports the conflicting group and its evidence. Its isolated tests cover the four units and reversed order. The saved judge dispositions belong to the earlier preset. All 129 reference regression outputs were identical under the opt-in set strategy. [Corrected stage gate and batch review](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/edit-quantity-set-transfer)

On the same saved BrainVSS circuits, the reader-aligned discourse rules delivered 4 of 19 held-out standalone acts. Complete-surface composition covered six more. The composite retained the original typed evidence on all seven reader-aligned deliveries across development and heldout. Twenty-two control inputs preserved their prior outcomes. A historical integration experiment measured 49 complete paths across 1,368 turns, compared with 46 on the reference configuration. Discourse remains an opt-in library experiment. One case occurs in both samples. [Frozen semantic strategy comparison](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/eval/standalone-discourse-transfer)

## Input-first stage batches

The default corpus has 2,450 Markdown cases across the twelve installed stages. Each owning library stores its cases in `libs/<owner>/cases/<stage>/`. The 149 exploration cases in this corpus accept a circuit against independent checks. Most historical cases still assert known behavior. Run `npm run --silent eval:circuits -- --library planning --sample 20 --seed stage-review` for fast repeatable feedback on both planning stages. The full application is evaluated separately. [Test locations](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/README.md)

The input-first batch runs 146 regression cases and 12 separate transfer cases from the phase libraries. Of the 158, 52 request positive behavior and 106 are controls. The controls include 101 interventions. In 65 of those, the original input demonstrably licensed the behavior being withheld and the intervention suppressed it in all 65. The others check preservation without counting an unobserved behavior as a successful intervention.

Run `node tools/eval-input-first-batch.mjs` to evaluate both groups. Initial scoring gave 156/158. The two failures exposed missing property-request layouts and an operator tokenization boundary. After the catalog and interpreter changes, the same circuits passed 158/158. The independent property request panel then passed 14/14 requests and 8/8 controls. [Input-first batch](https://github.com/ml-circuits-research/sop-to-action/blob/main/tools/eval-input-first-batch.mjs) · [Property transfer panel](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/property-request-transfer)

For a change in fluency, compare actual response text, evidence custody and typed outcome. In a panel of 64 graph-backed property queries, the CNL rules removed 34 duplicated terminal marks and preserved the 30 other replies. In 35 comparison circuits, all 25 incomplete replies identify the unavailable part in reader-facing English and the ten complete replies retain their previous text. [Property punctuation results](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/realization/eval/property-punctuation-transfer) · [Comparison results](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/realization/eval/incomplete-comparison-transfer)

The property and comparison replay of 1,368 saved conversational turns preserved all public replies and outcomes, with 46 complete paths before and after. This sample contained neither a delivered property statement nor an incomplete comparison. The controlled fluency gains therefore have a separate denominator.

After the combined 158-case batch passed, Sol inspected three actual outputs covering plan formation, refinement with a sentence budget and verbatim delivery of quoted text. All three were approved. Each stored example can be traced to its input, catalog and candidate digest. Alternative valid outputs remain admissible. Three judgments are too few to estimate a corpus-wide plausibility rate. [Review decisions and reasons](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/calibration/phase-reviews.json)


## Symbolic feedback and optional review

The Markdown evaluator records a case verdict and individual symbolic criteria. A case starts by validating its input circuit and independently declared Result graphs. It then checks execution status, public output schema, cardinality, types, identity and reference binding. A whole-result variant must match its complete expected graph. An admissibility case instead checks its required and forbidden subgraphs. The condition and the actual matched wires stay in the receipt. Scope-dependent indicators such as a selected method have separate `admissibility.signals` observations. [Criteria and case format](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/README.md)

| Case or deliberate intervention | Symbolic evidence | Case verdict |
| --- | --- | --- |
| Closed Finland capital goal | The required step preserves the original goal, subject and relation. The forbidden population step has no match. `required_pattern` and `forbidden_pattern` pass. `output_bindings` is not applicable under the constraints policy. | Pass |
| Change that case's required subject to Sweden | The stage still returns a well-formed step for Finland. `required_pattern` fails. `forbidden_pattern` is not reached. | Fail |
| Point that case's expected goal reference to an absent address | `result_reference_schema` fails before the stage executes. `stage_execution` is not reached. | Fail |
| Reordered expression inventory | The invalid inventory produces zero authorized proof wires. `output_cardinality` passes with zero, and `output_bindings` is not applicable. | Pass |
| Successful reshape with no declared verification policy | The fixture expects a contract interruption. The verifier reports `contract`, and `stage_status` passes. | Pass |

The negative examples exercise different checks. The Finland interventions change only the expected graph in an isolated runner call, and the other two rows are repository controls. The stage aggregates retain pass, fail, not applicable and not reached separately for each criterion. `applicable` counts actual pass and fail observations. `total` includes all four statuses. This avoids giving a skipped check credit for a pass or treating an intentionally empty result as a delivery. [Runner implementation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/runner.mjs) · [Criterion interventions](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/criteria.test.mjs)

The full run passed **2,292/2,292 cases** and recorded **41,256** criterion entries. Of those, **21,835** passed and **19,421** were not applicable. There were no failed or unreached criteria in the unchanged suite. The deliberate interventions above exercised both failure and unreached checks.

```sh
npm run eval:circuits -- --sample 3 --seed refactor-review --timing
npm run eval:circuits -- --case benchmark/estonia-capital/realization --review-limit 1
```

The first command selects up to three cases per stage, rounds across families, and reports its seed and denominators. A repeat on the same 2,292-case corpus selected the same 36 IDs, and all 36 passed. Compilation, preparation, transformation and checking are timed separately. A quick run uses the same symbolic checks as the full suite. Its result applies to the sampled cases. [Selection and timing](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/run.mjs) · [Sampling implementation](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/report.mjs)

The second command illustrates a last-step review gate. A run with `--review-limit` assembles a bounded local manifest only after every selected case clears its symbolic criteria. It selects eligible, substantive, quiescent actual outputs for optional human or model review. It excludes cases with forbidden-pattern controls, expected interruptions, empty output, and outcomes screened by the typed status gate. The manifest carries the fixture's Context and Request, its actual public SOP and criterion evidence. It supplies inputs for a separate review. Model judgments, when collected, require their own rubric and denominator. The symbolic verdict and exit status come from the deterministic checks. [Review manifest contract](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/README.md#optional-review-after-symbolic-checks)

The Estonia command supplies one entry with the actual reply “The capital of Estonia is Tallinn.” In a mixed run that adds the deliberately mismatched Finland case, the Estonia output is still an eligible candidate. The run-wide gate sets `reason: "symbolic_checks_not_cleared"` and exports zero entries.

On the full symbolic run, **1,056** cases were eligible for possible review. The gate classified the other cases as 739 empty outputs, 473 explicit typed negative outputs, 16 expected interruptions and eight declared forbidden-pattern controls. These are eligibility counts, with no model ratings collected.

## Library refactor verification

The complete repository suite passed 499 tests. On the same working environment, its elapsed time fell from about 275 seconds before shared evaluator caching to 44 seconds afterward. The legacy CLI report stayed byte-for-byte identical across 1,546 cases and all twelve stage aggregates. Coverage also reuses compiled contexts: its measured cached run took 16.6 seconds and produced exactly the same Markdown as the uncached build. These are local observations, not latency guarantees.

The Markdown corpus passed **2,274 of 2,274** isolated cases. Every installed stage has at least 100 cases. The 736 expected-empty results check intentional empty handoffs, including cases where evidence fails to license a write. An empty result can be correct for an isolated boundary.

| Stage | Passing cases |
| --- | ---: |
| `source_analysis` | 101 |
| `syntax_to_semantics` | 100 |
| `expression_analysis` | 140 |
| `expression_validation` | 116 |
| `syntax_to_plan` | 745 |
| `plan_refinement` | 200 |
| `plan_to_tool` | 104 |
| `tool_execution` | 158 |
| `effect_verification` | 107 |
| `result_to_reply` | 176 |
| `realization` | 208 |
| `session_export` | 119 |

All 16 evaluator tests passed. They cover schema checking, graph assertions, alternative strategies, continuity and timing. Three benchmark-derived chains feed actual intermediate outputs through the declared downstream stages and verify the final CNL reply and evidence links. The paired saved-syntax replay preserved all public replies and statuses across **1,368 turn executions** in the fixed, WildBench and three WildChat cohorts. Required-stage completion remained **46/1,368**. The corpus measures typed transformations with controlled inputs, and the saved-syntax replay measures compatibility on the sampled turns. [Phase and strategy guide](rewrite-phases.md) · [Stage fixtures by owner](rewrite-phases.md#the-twelve-installed-phases) · [Continuity tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/test/benchmark-continuity.test.mjs)

The new controls exposed two contract errors. A reordered parse inventory can leave the source alignment set empty. Expression validation now requires nonempty alignment, reachability and token-use evidence before publishing a complete inventory. An answer projection could also accept a result linked to a lookup step with a different subject. Projection now checks the declared subject, relation, method parameters and producing step together. The independent rejection expectations remain in the Markdown suite. [Expression inventory rules](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/expression-validation/ir-proof.sop) · [Answer projection roles](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/answer-projection/roles.sop)

## Conversation history verification

The 18 historical-witness cases exercise semantic admission, grounding and boundary export. They check that a delayed reference requires a current view containing its exact older member, that a newer selected frame supplies its own entity, that a boundary on the selected frame blocks reuse, and that a failure message alone cannot establish a new context boundary. All **2,292** Markdown cases passed with these additions.

The conversation tests also carry a capital focus across a successful arithmetic turn, bind the literal occurrence of “its” to a description from an older turn, and shorten an addressed letter across a gap while preserving the original recipient unit. A new unavailable drafting goal blocks use of the previous description for “Shorten it.” A named session can be reopened from its SQLite frame events. In the paired saved-syntax sample of **1,368 turns**, all public replies and statuses stayed the same and **46** required-stage paths completed in each arm. [History contract](rewrite-phases.md#conversation-history-and-active-context) · [Historical semantic fixtures](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/semantics/cases/syntax_to_semantics) · [Historical planning fixtures](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/cases/syntax_to_plan) · [Session export fixtures](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/memory/cases/session_export) · [Conversation and storage test](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/session-history-integration.test.mjs)

## Source-form presentation composition

Production revision `5a9c24b` reuses the same captured reader outputs and answer gold across 36 live-captured requests and 20 typed requests. The proof checks the complete partition, the ordered source roles, the native result and the selected presentation. Controls that expect safe nonexecution, successful content with an infeasible format, and native-invalid inputs have separate denominators. [Presentation panel and evidence](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/source-presentation-transfer/README.md) · [Source composition contracts](source-regions.md#composing-a-presentation-suffix)

| Independent measurement | Baseline | Initial candidate |
| --- | ---: | ---: |
| Exact live positive replies | 11/22 | 17/22 |
| Exact typed positive replies | 5/13 | 10/13 |
| Live scope controls safely blocked | 10/10 | 10/10 |
| Typed scope controls safely blocked | 3/3 | 3/3 |
| Verified live incompatible-format outcomes | 0/3 | 2/3 |
| Verified typed incompatible-format outcomes | 0/3 | 2/3 |
| Exact live native-invalid outcomes on the blank formatted input | 0/1 | 0/1 |
| Exact typed native-invalid outcomes on the blank formatted input | 0/1 | 0/1 |

The initial candidate retained every verified baseline positive and withheld unformatted success on all three incompatible cases in each stratum. A verified incompatible outcome requires successful content execution and evidence that the format cannot accept that result. The blank formatted request in each stratum stopped before the text tool because its formatter verb was outside the declared class. A baseline oracle correction recognized one existing unquoted legacy proof and raised the baseline live count from ten to eleven under the same gold. Admission geometry stayed identical across 198 replayed live turns.

The five remaining live positive misses had verified tapes and stopped before a complete source form and presentation scope. Three used formatter verbs outside the installed class, one placed the only separator punctuation inside the literal, and one used a content wrapper outside the source grammar. Two of the three typed misses lacked an outside separator. The third used a formatter verb outside the installed class.

On the earlier source-region panel, provenance-aware exact delivery rose from 15/19 to 18/19 live and from 8/10 to 9/10 typed. The frozen clause-only rubric stayed at 15/19 and 8/10. Its original syntax-clause requirement excludes the newly verified source-backed presentation proofs. The earlier panel is a development replay. [Earlier source-region panel](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/source-region-transfer/README.md)

The integrated runtime passed 471 repository tests and all 1,546 intermediate cases. A separately added equivalent-grammar regression also passed; it preserves both grammar witnesses while producing one obligation and goal. All 85 semantic fixtures preserved their results under renaming, reordering and their combination. The 1,368-turn broad replay retained its replies and statuses and its 46 complete paths. Nine other earlier panels retained all 138 verdicts, and the earlier typed comparisons stayed unchanged. These results measure the declared presentation forms and compatibility on the replayed inputs.

## Source-first quoted actions

The source-first implementation was evaluated against `99cc180` on a frozen panel of 32 live-captured requests and 16 authored reader overrides. Verified delivery checks the exact operands, UTF-16 source intervals, declared operation, tool result and public reply. The paired run reuses the original reader outputs.

| Frozen measurement | Baseline | Candidate |
| --- | ---: | ---: |
| Exact live positive replies | 5/19 | 15/19 |
| Exact typed positive replies | 2/10 | 8/10 |
| Exact typed positive replies with empty reader syntax | 0/5 | 3/5 |
| Live controls meeting original abstention gold | 9/9 | 8/9 |
| Typed controls meeting original abstention gold | 4/4 | 3/4 |
| Exact native-invalid live outcomes | 0/4 | 4/4 |
| Exact native-invalid typed outcomes | 0/2 | 2/2 |

All 15 live unformatted positives delivered exactly. Thirteen used the independently verified source form and two retained a legacy path. Before presentation composition, all four live formatter requests and both typed formatter requests had valid source tapes and stopped before source-form authority. One of the four live suffix pairs had a working baseline plain request. The other three did not. Blank payloads and an empty needle earned native-invalid credit only when the unchanged input reached the tool and it returned the explicit invalid status without a value. [Frozen panel and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/source-region-transfer)

The control missed in each candidate stratum expects abstention on balanced nested delimiters. The candidate repeated the exact enclosing literal. No inner operation executed. Both outcomes remain failures under the original control gold.

The earlier literal panel rose from **5/20 to 16/20 live** and from **1/8 to 7/8 typed** in development replay using provenance-aware checks against unchanged answer gold. The earlier action-text subset rose from **4/8 to 6/8 live** and stayed at **4/4 typed**. The previous rubric still appears in the evidence and can mark replies unverified when a source-form goal has no reader-clause owner. No previously correct tool delivery was lost under the provenance-aware check. These are bounded transfer results. They do not establish improved broad dialogue performance. [Source contracts and measurements](source-regions.md) · [Prior-panel receipts](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/source-region-transfer)

In the earlier supplied-text controls, a source observation can reference a passage while excluding it from quoted-action compilation. The control oracle now shares the positive oracle’s execution scopes, `tool_execution` and `result_to_reply`, when it counts passage-linked receipts. Existing edit and extraction activations still fail a negative control. This corrects a false routing signal on unchanged replies and statuses. The frozen gold and raw before-results remain available for comparison. [Supplied-text oracle and tests](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/supplied-text-transfer)

The integrated source revision is `e2a23b9`; the generic matcher revision is `4d3973b`. Validation passed 458 repository tests and all 1,536 intermediate fixtures. The 1,368-turn broad replay retained all public replies and outcomes, with 46 complete stage paths. Renaming, reordering and their combination each preserved all 84 semantic invariance fixtures. These checks establish compatibility and bounded source behavior, not general conversational correctness.

## Exact arithmetic on saved transcripts

External reports now keep optional `objectiveArithmetic` evidence separately from their existing checks. A bounded independent evaluator derives exact reduced rational values from complete numeric requests and compares them with the public reply. Eligible requests remain in the denominator when the system abstains, returns an incorrect value, or supplies no scorable answer. Presentation and arithmetic correctness remain distinct.

The offline rescorer loads saved transcripts without the runtime or reader. Across the same 1,368 saved turns it found seven eligible finite requests, all fixed fixtures with exact public answers. The installed input-only pool audit found four eligible WildChat requests among 33,893 turns and none among 160 WildBench turns. This narrow grammar does not judge general mathematical reasoning or open-ended conversation. Existing check denominators and `measuredTurns` are unchanged. [Contracts and offline commands](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/README.md#exact-arithmetic-evidence) · [Reproducible eligibility receipt](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/data/arithmetic-eligibility.json)

## Earlier iterations

The quoted-data ownership iteration passes **442 tests** and **1,526 intermediate cases** but regresses on a new frozen panel: live delivery **7/20 → 5/20**, typed delivery **3/8 → 1/8**, with **10/10** and **6/6** controls safe. All retained deliveries have independently checked literal-source authority. The older quoted-count case recovers, but both new losses occur before an executable tool. The mixed **1,368-turn** replay retains all public replies and statuses and its **46 complete paths**. [Measured ownership transfer and limits](literal-ownership.md) · [Frozen evidence and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/literal-owner-transfer)

The action-argument iteration adds one SOP role interpreter shared by arithmetic and literal text counting. The independent 27-turn panel improves exact delivery **4/18 → 7/18**, with **9/9** controls safe. Arithmetic rises **1/10 → 4/10**; count stays **3/8**, with one gain and one lost quoted-payload case. The independent typed panel improves **4/8 → 6/8**, retaining **5/5** safe controls. The loss and unsupported structures remain explicit. [Mechanism, validation attempts and limitations](action-application.md) · [Frozen inputs, receipts and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/action-role-transfer)

That release passed **423 tests** and **1,522 intermediate cases**. Twelve new isolated cases covered seven stage boundaries, including a new SOP declaration and reversed input map without JavaScript changes. All 138 previous supplied-text/effect verdicts were retained. The **1,368-turn** broad replay preserved all public replies and statuses, with **46 complete paths**. This supported the local role mechanism and preservation; it did not show improved general conversation performance.

The operator-ownership iteration separates neutral parsing, source/tree validation and SOP arithmetic compilation. On 26 independently frozen live turns, exact positive delivery rises **12/16 → 13/16**, with **8/10** standalone answers retained and eligible verified formatting **4/5 → 5/5**. The one formatting pair without a working baseline remains separate at 0/1. All **10/10** negative controls are safe. The typed panel retains its six delivered positives and four safe negatives. [Architecture, bounds and corrections](expression-circuits.md) · [Frozen evidence](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/operator-ownership-transfer)

That release passed **402 tests** and **1,510 intermediate cases** across eleven named stages. Earlier answer/surface panels each gained one verified division answer; all 138 supplied-text/effect cases retained their verdicts. The broad **1,368-turn** replay preserved all public replies and statuses, with 46 complete paths. This was an authored arithmetic gain with no observed broad delivery gain.



The surface-role iteration passes **386 tests** and **1,504 intermediate cases**. On 23 independently frozen authored turns, all seven standalone requests remain correct, verified formatted delivery rises **3/7 → 4/7**, and all nine negative controls remain safe. The new delivery is factual retrieval with an exact projected owner and complete source-backed label. The previous answer panel rises **0/4 → 1/4** among working paired baselines; its two unproven base pairs remain separate, and its 13 typed cases are unchanged. [Mechanism, attempts and remaining limits](surface-roles.md) · [Frozen evidence and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/surface-role-transfer)

The final **1,368-turn** broad replay retains **46 complete paths** and every previous public reply/status. An initial long-document budget regression was corrected with demand-driven label construction, preserving the 128-firing budget and its exact previous outcome. All 138 earlier supplied-text cases retain their delivery/control identities. These authored retrieval gains do not establish a broad conversation-quality gain.



The answer-obligation iteration has **1,495 passing intermediate cases**, including 12 new cases across interpretation, planning, effect verification and reply selection. Native and consumer audits separately mutate carried text, kinds, owners, profiles and result references. The independent live panel retains **5/8** standalone deliveries and reaches **0/4** formatted deliveries among pairs whose standalone requests work. Its two other formatted requests remain separately unproven; all **10/10** negatives are safe. The typed panel moves from **1/5 to 2/5** formatted deliveries, gaining two retrieval answers and losing one legacy unaligned raw-text arithmetic recovery. [Mechanism, attempted approaches and limitations](answer-obligations.md) · [Frozen evidence and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/answer-obligation-transfer)

The paired broad replay preserves all prior successful replies across **1,368 turns**. Structurally complete paths rise from 45 to **46**, solely because a formerly unsupported typo request now reports ambiguous evidence. This is not an additional correct answer. All 138 older development replay turns preserve their pass identities; the live and typed effect-target panels also retain their previous verified effects and negative controls. No unrestricted dialogue-quality gain is claimed.


The ownership panel improves exact delivery from **5/10 to 7/10** on identical reader outputs, retaining all eight negative controls. Incorrect local source claims fall from four to zero in live replay and three to zero in independently supplied typed circuits. This measures actual target binding separately from safe nonexecution. All eight older development panels retain their delivery passes and controls. [Target schema and remaining scope limits](supplied-text.md#resolve-the-effect-target-before-authorizing-it) · [Frozen live and typed ownership evidence](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/effect-target-transfer)

The preceding frozen supplied-text panel verifies **7/10** positive deliveries, up from 4/10, with **7/7** negative controls. Admission-only refresh yields 5/10; the full program on fixed reader outputs yields 6/10. Independent typed stages, method capability checks and the new physical span-map verifier distinguish request coverage from actual effect. This is a small authored study. The broad 1,368-turn replay remains unchanged, with 45 structurally complete paths. [Current contract and open scope errors](supplied-text.md#required-effects-from-request-to-verified-result) · [Gold and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/effect-scope-transfer)

Start with the smallest boundary for which you know the expected result. A completed scheduler wave tells you what executed. A test of the bound role, returned value or evidence tells you whether it satisfied the request.

The supplied-text iteration reports 1,326 isolated stage cases, a blind 22-turn panel and a paired replay of 1,368 turn executions. The held-out delivery score stayed at 1/14 reader-scorable positives. The report traces which requests lost their source, failed to form a goal or reached a tool that made no change. [Stage-by-stage results and chat verification](supplied-text.md)

The subsequent ordered reshape operation raised that panel to 3/14 verified positives. On a new independent structural panel it delivered 1/8, while its tool alone delivered 7/8 with known typed inputs. Both end-to-end and isolated checks require exact source payload and output provenance. [Reshape stage contracts and transfer](reshape.md)

Occurrence-bound source selectors then raised a new independent panel from 1/11 to 4/11 positive deliveries on identical syntax, with all four controls preserved. On the earlier structural panel, identical-reader delivery rose from 1/8 to 6/8. Selective refresh raised it to 7/8, with an upstream model change limiting attribution of the last gain. The previous source-role panel reached 6/10 scored positives. Broad replay retained its prior public replies. [Frozen selector comparisons and reader provenance](supplied-text.md#what-transferred)

Source-relative interpretation at `a7c1f4b` raised a further independent panel from 1/10 to 4/10 verified positives, with four controls preserved. Six requests reached a tool, and five received a linked public effect. An irrelevant sourced extract and an unchanged edit failed the original answer criteria. New BrainVSS recordings also retain checkpoint fingerprints per parse. [Relative-source proofs, chosen attachment policy and checkpoint provenance](supplied-text.md#source-relatives-and-task-attachments)

Nominal-operation interpretation at `08be69b` adds give/provide requests that name a summary or counted bullet list. Its new independent panel improved from 0/9 to 3/9 verified positives and retained six controls. The three deliveries were summaries, and none of the three held-out bullet forms passed. All gains required the newly admitted source header; replay of the original reads stayed at zero. [Nominal-request roles, audit fixes and selective-refresh efficiency](supplied-text.md#nominal-operation-requests)

Quantity and output-descriptor composition at `ef0f671` raised another independent panel from 3/10 to 4/10 verified positives. The original tool solved all six isolated bullet cases, while the full candidate solved one. Summaries remained 3/4, and six controls passed. The older nominal panel rose from 3/9 to 7/9 after refresh, with fixed-reader delivery at 4/9. [Quantity proofs, stage boundaries and remaining transfer losses](supplied-text.md#quantity-and-output-descriptor-roles)

Output-role composition now shares a frame-keyed coverage checker across verbal and nominal reshape requests. All 1,426 intermediate cases pass. On a new independently frozen 16-turn panel, verified positives remain 2/10 and controls 6/6. Exact sources rise from four to five, while the isolated tool solves all eight list cases. A blanket coordination guard stops three exact-source positives before role composition. All 1,368 broad replay outputs remain unchanged, with 45 structurally complete paths. [Mechanism, failed transfer and diagnostic limits](supplied-text.md#composing-roles-and-exposing-residual-constraints) · [Frozen evaluation and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/output-role-transfer)

Local authority at `8ab2de3` retains pending coordination without authorizing incomplete execution. The following nominal relation-composition iteration improves a new frozen panel from 4/8 to 5/8 verified positive replies, with all six negative controls. Four closed positives remain correct and one of four additional compatible requests now delivers. Both nominal orders reach correct goals under independent typed syntax; one lacks source admission in the live snapshot. Joined-clause requests remain unresolved. The earlier output-role panel rises from 2/10 to 3/10. All 1,457 intermediate cases pass and broad replay remains unchanged at 45 structurally complete paths out of 1,368 turns. [Mechanism and scope](supplied-text.md#projecting-and-composing-nominal-constraints) · [Independent live and typed measurements](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/local-authority-transfer)

## Current context and delivery measurements

The two-turn factual reference panel has 13 authored cases, including six positive antecedents. Five of the six bound the expected entity and four also produced the verified property value. With the same scorer and recorded syntax, explicit current-turn bindings verified in **0 → 5** cases. The earlier runtime already passed the five antecedent checks and the four answer checks. The new metric verifies the turn, input span, site, license, candidate set, decision and numbered context together. On the separate 18-case general discourse panel both versions scored zero verified factual bindings. [Capital trace](semantic-stage.md#how-its-reaches-a-capital-lookup) · [Factual panel and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/discourse-reference)

| Independent measurement | At `92b059e` | This iteration |
| --- | ---: | ---: |
| Verified glosses on 100 seeded WordNet noun exceptions, live BrainVSS and installed knowledge | 2 | 10 |
| Intended bounded topic in a plan on 69 WildChat turns, controlled evidence | 7/18 | 10/18 |
| Verified bounded deliveries on the same controlled records | 6/18 | 9/18 |
| Intended bounded topic in a plan, installed knowledge | 7/18 | 11/18 |
| Installed replies with independently verified source, lookup and realization | 1/18 | 3/18 |
| Installed strict answer score on the same bounded cases | 0/18 | 0/18 |
| Complete single-paragraph deliveries on a further disjoint panel of 24 turns, controlled evidence | 0/1 | 1/1 |
| Complete bounded qualified lookups on that same panel | 0/3 | 0/3 |
| Turns completing required stages across 437 conversations | 43/1,021 | 43/1,021 |

Through the semantic and artifact context changes, all four mixed replay cohorts retained the same public replies and outcomes. The subsequent identity check changed one fixed reply, described below. Of the 978 incomplete turns, 967 first stopped at grounding and 11 at refinement. Of those 967, 801 already had at least one semantic-stage output and 166 had none. The preceding semantic stage published a nominal phrase on 576 of those 967 turns, a pronoun or deictic mention and its resolution state on 528, a grammatical reference site on 105, and a tentative nominal phrase on 33. The categories overlap. None of those 967 published a reference candidate or committed reference. These counts locate a boundary. Determining whether a given request actually requires a reference or a different operation requires independent annotation. By reader status, 948 of the 967 were reported OK, 11 as no-match and eight as reader errors. A completed path can include a source miss. Each row above has its own denominator and oracle. Controlled records isolate the effect of compilation from installed knowledge coverage. The noun experiment uses labels from WordNet's exception list and graph evidence from ConceptNet. The broad replay uses saved syntax and includes two 1% samples from the 20,000-conversation WildChat pool. [Lexical benchmark](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/lexical-forms) · [Original information requests](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/information-transfer) · [Disjoint qualified requests](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/qualified-information-transfer)

A blind, optional Luna check gave the definition of *pronouns* 0/3 before the change and 3/3 afterwards. A source-backed band description scored 1/3. Rebuilding its source removed a truncated tail, but the new reply still scored 1/3 for lack of detail. Only that changed reply was rejudged. A database citation, a frozen content marker and public usefulness measure different properties. [Recorded rubric, selection and hashes](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/information-transfer/optional-quality-audit.json)

### Fresh 1% WildChat replay

Seed `witnessed-context-03` selected 200 of the 20,000 English conversations, covering 347 turns. Compared with the two earlier WildChat samples, 194 conversations and 337 turns were new. The same saved BrainVSS syntax drove both the baseline at `92b059e` with its earlier SQLite pack and the current runtime with the rebuilt pack. All 347 public replies and outcome codes agreed across versions and between the live candidate and its replay.

| Observation | Turns |
| --- | ---: |
| BrainVSS reported an analysis / no match / reader error | 342 / 2 / 3 |
| First empty stage at grounding / refinement | 343 / 2 |
| Produced semantic wires before the empty grounding stage | 282 of 343 |
| Completed every required stage | 2 of 347 |
| Public outcome `unsupported` / `missing` / `document_unavailable` | 343 / 2 / 2 |
| Repeated a previous reply within the same conversation | 144 |

Both complete paths ended in a source miss. The automatic abstention signal fired on all 347 replies. No turn had a scored content or format check, so this sample supplies no graded correctness percentage. It does show zero found results and how often an available syntax circuit fails to become an executable request. Among the 282 nonempty semantic outputs before grounding stopped, 197 included a mention and its resolution state, 172 a nominal phrase, 54 a reference site and 12 a tentative nominal phrase. Types can co-occur.

A separate 24-conversation editorial panel tests this boundary with exact source spans. It measures request nomination, correct binding of the source and transformation, and actual refinement to a tool step as separate outcomes. [Refactoring plan](https://github.com/ml-circuits-research/sop-to-action/blob/main/refactory_plan.md)

The live run took 34 minutes 12 seconds on this machine. Replaying the saved syntax through the current runtime took 21 seconds, including execution and reporting. The baseline replay ran concurrently and took 22 seconds. The recorded parse digest was `6fd80ef2917b2652f34fef4e3f853ca5a6852b4a95bb7151ac71401000628104`. Run these commands from the repository root with the installed SQLite pack and BrainVSS reader:

```sh
npm run eval -- --pool wildchat-1m --percent 1 --sample-seed witnessed-context-03 --record-syntax build/fresh.syntax.json --report build/fresh.live.json
npm run eval -- --replay-syntax build/fresh.syntax.json --report build/fresh.replay.json
```

### Identity checks before removing a definite article

With a frozen set of 48 Wikidata label pairs, compiled into 96 description requests, the new rule delivered the indexed bare-title description for all 12 title-cased requests whose two labels uniquely identified the same entity. The baseline delivered none of those 12. Under lowercase wording the baseline delivered a bare-title description on all 12 different-identity pairs and all 12 ambiguous pairs. The new rule suppressed all 24 substitutions. On 12 lowercase requests where the graph has no bare identity, the established grammatical fallback still delivered the bare-title record. Entity identity is unverified on those requests. Controlled syntax verified 96/96 graph observations and the fixed BrainVSS replay verified 94/96. A source title alone cannot certify the cross-source identity of an encyclopedia record. [Selection, independent checker and receipts](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/article-identity)

On the 1,021-turn mixed replay, one public reply changed. “What is the telephone?” previously delivered a useful definition and now reports a literal miss. The pack has no full-label Wikidata identity and at least three for *telephone*. The conservative title policy withholds the substitution. Ordinary indefinite noun requests continue to use WordNet. The fixed marker for *telephone* passed on the new miss and failed on the longer definition. The runner now exposes `passedChecksByOutcome` beside raw check totals, including when rescoring saved reports. The 11 passing `fixed_expects` checks in this replay came from ten found results and one missing result. A matched word on a miss earns no evidence of a delivered definition.

## Context witnesses on independent requests

The figures in this section describe the earlier release at `92b059e`.

The nominal-information panel freezes 69 original English WildChat turns and their BrainVSS outputs. The sample covers five wording families and excludes two previously used random seeds. It is a diagnostic sample. The broader paired replay below measures how much the change affects ordinary traffic. Both runs are deterministic and use no LLM judge. [Panel, annotations and replay commands](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/information-transfer)

| Measurement | Before the semantic and nominal grounding changes | After |
| --- | ---: | ---: |
| Bounded requests with the intended target in the plan | 5/18 | 7/18 |
| Bounded requests delivered with controlled source evidence | 4/18 | 6/18 |
| Bounded requests delivered with the installed portable pack, under the same strict scorer | 0/18 | 0/18 |
| Controlled ambiguity responses supported by two possible meanings | 0/2 | 1/2 |
| Extended requests with the correct complete target in the plan | 0/23 | 0/23 |
| Adjacent-task controls incorrectly routed to a lookup | 1/23 | 1/23 |

For example, “What does egodystonic mean?” now binds the term from the subject constituent. Removing or crossing the evidence for the subject prevents the semantic license. Supplying an independently annotated definition allows the reply to be verified. The installed pack lacks that definition. The marker-based installed-pack score is conservative and can miss paraphrases. Its zero also includes one found result which did not meet the delivery criteria. The 23 extended cases lack full-delivery gold. Baseline runtime `de3fad5` and the candidate used identical recorded parses on all 69 cases.

On the separate 13-case factual discourse panel, the stricter oracle verified five semantic bindings. Four continued to a verified factual answer. It requires the state, the candidate set evaluated for the same mention, the source focus and the selected candidate to agree. Deleting the state or substituting an unrelated candidate now removes semantic credit. On the local-antecedent wording panel, three of five positive cases and all five empty controls had the expected candidate set. These local candidates do not authorize an action.

Across the fixed pool, WildBench sample and two WildChat seeds, the paired replay covered 437 conversations and 1,021 turns. The observable replies and outcomes were unchanged. Forty-three turns traversed every required stage. That structural count includes explicit misses. Among the other 978 turns, 967 first stopped at grounding and eleven at refinement. On a separate sample of 30 natural revision requests, none of the original prefixes produced a verified artifact for revision. More precise semantic contracts improve diagnostic confidence. Broad delivery remains open.

## Choose the measurement

| Input you have | What to run | What it measures |
| --- | --- | --- |
| A typed input circuit and a known expected fragment | Stage corpus | A single production stage with controlled context, source evidence and expected references. |
| An English conversation | Live dialogue evaluation | The complete reader, compiler, index, renderer and deterministic reply checks. |
| Frozen reader outputs | Syntax replay | The current downstream system on exactly the same admitted syntax. |
| A saved transcript | Rescore | New checks applied to the original replies and recorded outcomes. |

## Isolate an intermediate circuit

```sh
npm run eval:circuits
npm run eval:circuits:smoke
npm run eval:circuits -- --stage plan_refinement
npm run eval:circuits -- --case tool_execution/duplicate-value-distinct-sources/harbor
```

Each Markdown fixture supplies separate SOP Context, Request and Result blocks. The runner loads the production stage and opens a fresh controlled store for the case. A fixture may name specific defaults in `withoutDefaults` to isolate a policy intervention. Method-preference cases keep the goal and eligible methods fixed while removing, reversing or contradicting the installed preference. Variant checks compare output cardinality, typed fields, reference topology and declared absences. A constraints case instead checks required and forbidden subgraphs. Generated output IDs may differ. A failure returns its case ID and a nonzero exit status. Smoke mode selects the first case per stage and family. Add `--timing` for separate phase costs and warm-transform latency summaries. `npm run eval:stages` runs the original 1,546 case IDs in their historical order using the same phase-local Markdown files. The consolidated adapter reproduced the full prior JSON report byte for byte. [Markdown case and strategy API](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/README.md) · [Markdown runner](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/evaluation/run.mjs)

The [generated layer inventory](layer-coverage.md) lists the declarations exercised by its executable fixture snapshot. The [Markdown verification table](#library-refactor-verification) gives the separate Markdown suite counts. The fixtures check behavior including swapped roles, a competing eligible method, equal values from distinct sources, truncated retrieval, and missing template data. A new wording should enter as an independent reader or dialogue case. A newly observed circuit shape should enter the relevant boundary family with an expected result specified independently of the rule under test.

The pair tests add 168 parameterized cases across 21 families covering grounding, refinement, lowering, independent reads, ordered joins and realization. Four additional whole-turn checks verify the provenance of each branch, a one-sided value change, missing facts and scope boundaries. [Paired comparison tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/pair-trace.test.mjs)

A live check with BrainVSS and the portable SQLite pack returned both sourced descriptions for Saturn/Jupiter (in both orders), gold/copper, Lisbon/Madrid and jazz/blues. Mars paired with an absent label gave one sourced value and an incomplete answer. An explicit mass criterion produced no goal. Turn 2 of WildChat case `wildchat-9970a2c58acc543d7e1b867ddb504ec6-1795534` asks for a GDP comparison. It also produced no goal. This is an open requirement for property grounding, comparable values and qualification by place and time. Replaying the existing 16-turn WildBench snapshot after this change still produced 16 unsupported outcomes. These spot checks establish the current boundary of the feature.

### Explicit categorical criteria

Fifteen additional boundary fixtures use typed graph edges and labels. They cover criterion admission, scoped method selection, the graph invocation, retrieved edge IDs, and the delivery of SAME, DIFFERENT and INCOMPLETE. A whole-turn test changes one graph edge while keeping the question fixed, and separately changes a display label while preserving the object IRI. Only the change in identity should alter equality. [Whole-turn graph test](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/graph-criterion-trace.test.mjs)

Eight live BrainVSS turns were checked against the rebuilt portable index. Three produced a complete categorical answer, three an incomplete answer, and two an unsupported reply. Every resulting circuit passed schema validation. These targeted probes measure the scoped graph method.

| Request operands and criterion | Observed result |
| --- | --- |
| Eiffel Tower and Mount Fuji by country | DIFFERENT, France and Japan, two source edges. |
| Courboin and Cheveuges by country | SAME, both France, two source edges. |
| Ada Lovelace and Douglas Adams by birthplace | DIFFERENT, London and Cambridge, two source edges. |
| Paris and Rome by country | Both names ambiguous before traversal. |
| Faversham and Felixstowe by country | First operand ambiguous, second resolved to United Kingdom. |
| Isaac Newton and Ada Lovelace by birthplace | Two objects on the first operand, London on the second. |
| Buckingham Palace and Tower of London by country | No goal. The chosen syntax attaches “of London” to the coordination. The current rule cannot ground the second operand. |
| Saturn and Jupiter by mass | No declared numeric comparison method. |

The same frozen WildBench sample still produced 16 unsupported turns out of 16. Its turns do not establish open-ended progress for this extension.

### Connect a stage test to an actual benchmark turn

Run `node --test test/benchmark-trace.test.mjs` to follow “What is Guernica?”, the first turn of the fixed museum conversation. The test starts with its captured BrainVSS syntax, checks all twelve stage outcomes and follows the goal, invocation, result and reply references. Under controlled evidence the reply satisfies both benchmark requirements, “Picasso” and “painting”. Remove the description while keeping a same-label year record and the same plan produces a missing result without evidence. This experiment measures propagation of a changed fact. Running the original question live with the installed portable pack produced one BrainVSS candidate, a goal for label `Guernica` and relation `description`, and a `missing` lookup result. The end-to-end benchmark therefore misses its two expected terms on this installation. The controlled intervention localizes that difference to the available lookup evidence. [Benchmark turn](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/cases/museum-label-research/chat.md) · [Executable check](https://github.com/ml-circuits-research/sop-to-action/blob/main/test/benchmark-trace.test.mjs)

## Computational tasks on the conversation benchmark

The comparator regrades both reports under the same current criteria. It rejects mismatched pools, sample seeds, conversations or user turns.

```sh
npm run eval:compare -- build/eval/before.json build/eval/after.json
```

At runtime revisions `eebbadf` and `ee20915`, the same 340 fixed turns (27 conversations, seed `goal-fixed-1`) were recorded live and replayed with frozen BrainVSS syntax. Eight replies changed. Four math turns delivered the expected numeric values and four instruction-following turns performed the requested literal transformation. The before/after assertion counts were 17/26 passed, 238/230 failed and 19/18 unscored. All previously passing assertions stayed green. There were 140 measured turns in each run.

On the ten-conversation development panel (16 turns, seed `stage-review-v1`), the old replies were unsupported on all 16. The new replies solved the three turns in one sequence conversation. The independent evaluator checks both ordered difference lists, the extrapolated value, and whether the answer states a continuation assumption. The final value was 639045332641981 under a constant second difference. All four checks passed. The remaining 13 turns have no scored semantic success. The panel was used in development. An optional Luna review against the original checklists gave that conversation 4/4 and the other nine 0/4. The deterministic runner does not invoke a judge.

The larger stage corpus checks exact arithmetic, sequence and text-transform contracts separately, including negative controls. The conversation panel still exposes gaps in composition, proof, research and tutoring. [Sequence evaluator](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/sequence-checks.mjs) · [Paired comparison tool](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/compare.mjs)

## Live conversations

Run the production conversation engine on a seeded sample of the checked-in WildChat pool. BrainVSS and SQLite are the defaults.

```sh
npm run eval -- --percent 1 --sample-seed experiment-1
npm run eval -- --pool wildbench-100 --report build/eval/wildbench.json
npm run eval -- --pool fixed --report build/eval/fixed.json
```

WildChat defaults to 1%. Fixed cases and WildBench default to the full pool. `--percent` accepts values greater than zero and up to 100. Each case starts a fresh session. The runner generates a fresh sample seed when omitted and records it for replay. Set `--nlu` to select another installed reader. The command prints a summary. `--report PATH` also saves the selected IDs, input turns, replies and per-turn observations. For comparisons, hold the engine configuration, pool and sample seed constant.

The summary counts turn outcomes, NLU statuses and candidates, stage activations and outputs, available error IDs, machine-check verdicts and reply signals. Missing evidence yields an unscored verdict. Check coverage is the number of turns with at least one scored check.

The [fixed cases](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/cases) are scripted multi-turn regressions. The runner reads each `chat.md` and grades supported text checks in its `expected.md`. Source-shard and finding-kind assertions describe a retired evidence format and are reported as unscored. Judge hints remain available for manual review. Independent input fixtures in the diagnostics, intent, mining and rule-induction directories, and the realistic dialogue module, remain available for offline analysis. The conversation runner executes only its three named pools.

See the [external corpus notes](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/README.md) for source attribution, sampling and observable checks.

The external evaluator recognizes a narrow set of English summary directives with a separately supplied passage. When sentence boundaries are clear, it reports whole-source sentence membership, source order, and repetition from the delivered text. Ordinary summaries can paraphrase, so these observations carry no extraction verdict unless the directive explicitly requests an extractive or verbatim result. Order and uniqueness affect that verdict only when requested, and an explicit exact or maximum sentence count receives a separate verdict. Ambiguous boundaries stay unscored. The checker treats instructions inside the passage as data and does not grade salience without a reference. [Source-summary checker](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/source-summary-checks.mjs)

## Reuse a syntax snapshot

```sh
npm run eval -- --pool fixed --nlu brainvss --sample-seed regression-1 --record-syntax build/eval/fixed-syntax.json --report build/eval/fixed-live.json
npm run eval -- --replay-syntax build/eval/fixed-syntax.json --report build/eval/fixed-replay.json
```

Recording runs the live reader and saves the selected SOP, NLU status and candidate count for each turn. Replay takes its pool, percentage, sample seed and reader from the snapshot unless supplied explicitly. It checks the current pool manifest and the ordered selected case IDs and turn texts before running. An explicit conflicting option is an error.

Replay skips reader initialization and freezes the NLU output. The current wire program, knowledge index and evaluation checks still execute. Use a live run to measure changes to the reader or its input normalization. The report labels record and replay runs.

For a change limited to source-envelope admission, refresh the affected reader entries in a separate snapshot before replay.

```sh
node eval/external/refresh-envelope.mjs build/eval/old-syntax.json build/eval/refreshed-syntax.json
npm run eval -- --replay-syntax build/eval/refreshed-syntax.json --report build/eval/refreshed-replay.json
```

The refresh verifies the corpus and ordered turns against the original snapshot. It reruns the same named reader for entries with previous source-envelope metadata or whose current boundary policy treats them as bounded or quarantined. It copies the old parse for ordinary turns. The refreshed snapshot records the prior parse digest and the counts of reused and refreshed turns. Reader model changes and ordinary input-normalization changes need a full new recording. Keep the original snapshot for a same-syntax comparison. [Selective refresh tool](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/refresh-envelope.mjs)

Use `npm run eval:rescore -- REPORT.json` to recompute reply checks and signals on saved turns after updating the evaluation criteria. This preserves the original reader, stage and tool outcomes. An abstention counts a delivered missing, unavailable or unsupported result, or a recognizable textual abstention. An ambiguous result is reported separately.

The repository includes a [BrainVSS syntax snapshot](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/snapshots/wildbench-10.brainvss.json) for ten independently authored WildBench conversations (16 turns, seed `stage-review-v1`). Try `npm run eval -- --replay-syntax eval/snapshots/wildbench-10.brainvss.json` after changing a rule. In one local measurement, recording took 140.15 seconds and replay took 0.18 seconds. Every delivered reply, stage outcome and candidate count matched. All 16 requests were unsupported in this baseline. Use rotating live samples to measure coverage beyond these saved graphs.

## Measured conversation baseline

[Baseline metrics](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/baseline.json) cover 830 live BrainVSS turns on the source-oriented index before the portable graph expansion. The fixed cases produced 5 found, 11 missing and 324 unsupported outcomes. WildBench produced 160 unsupported outcomes. The 1% WildChat sample produced 1 found, 1 missing and 328 unsupported outcomes. Neither external sample triggered a scorable text check. Structural completion is observable on those turns, while their general answer quality remains unscored. The [domain audit](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/knowledge/domain-audit.md) measures a separate capability of the portable index using entity identity and sourced graph paths.

| Baseline pool | Sample conversations | Turns with a plan / turns | Found | Turns with any scored check |
| --- | ---: | ---: | ---: | ---: |
| Fixed | 27 of 27 | 16 / 340 | 5 | 140 |
| WildBench | 100 of 100 | 0 / 160 | 0 | 0 |
| WildChat | 200 of 20,000 | 2 / 330 | 1 | 0 |

The fixed checks yielded 17 passes, 238 failures and 19 unscored assertions. Counts of assertions and counts of turns have different denominators. This measurement identifies syntax-to-goal coverage as the first large drop. It takes a reference syntax or plan to distinguish a reader error from a missing translation rule. The portable graph has its own sourced domain probes. Its coverage measures the store independently of whether the chat compiler can ask the right question.

For open-ended quality, reserve a small separately reported sample for occasional human or Luna review. Record the transcript, selection seed, rubric and reviewer with the score. The deterministic runner works offline with an installed reader and database and requires no judge. An external conversation whose only evidence is a well-formed reply remains unscored for semantic correctness.

A live production spot check after adding relation-scoped lookup selection sampled one WildBench conversation with `--percent 1 --sample-seed circuit-boundaries-v1`. BrainVSS reported OK for both turns. Both delivered unsupported replies and neither had a scored check. Replaying the checked-in ten-conversation snapshot at the same revision still produced 16 unsupported replies. These runs establish reproducibility at the current lookup boundary. A larger live run is needed to estimate a change in conversational coverage.

## Transfer on a reserved WildChat sample

The 1% stratified sample with seed `general-transfer-01` contains 200 of the 20,000 English conversations and 332 user turns. We recorded BrainVSS once with runtime `eebbadf`, then replayed its syntax with runtime `e44210e`. Development used a separate pool of examples. All 332 responses and outcomes were unchanged. Of the 332 turns, 330 returned an unsupported reply and two completed a lookup with missing evidence. BrainVSS reported 329 OK turns and three reader errors. Zero turns had a graded semantic check. The eight changed fixed-suite replies and the three changed WildBench development replies therefore establish no improvement on this transfer sample.

| Corpus category | User turns | Turns with a nonempty syntax → plan output | Turns with a nonempty output at every stage |
| --- | ---: | ---: | ---: |
| Writing | 30 | 0 | 0 |
| Factual question | 37 | 1 | 1 |
| Other | 38 | 0 | 0 |
| Creative writing | 36 | 0 | 0 |
| Practical advice | 35 | 0 | 0 |
| Text revision | 26 | 0 | 0 |
| Software | 31 | 0 | 0 |
| Language | 35 | 1 | 1 |
| Arithmetic and logic | 28 | 0 | 0 |
| Conversation | 36 | 0 | 0 |

Live, rescored and paired reports include `stageProgress` for the sample and each corpus category. For each stage, `through` counts turns that reached a nonempty output without an earlier required empty boundary, interruption or missing observation. The declared advisory stages can be empty on a completed request. Their nonempty, empty, interrupted and unobserved counts appear separately under `advisory` for traces that record them. The current pipeline treats the four source and semantics stages, effect verification and session export as advisory, with a conditional effect-evidence requirement for a successful reshape. `firstStop` records where required progress ended. A fallback reply can still render after an empty planning stage. It does not add structural coverage. A populated circuit still needs role, reference and semantic assertions. Reader status and stage observations remain separate. Rescoring preserves the recorded stage order or infers it from stored traces when the order is absent. Historical six-stage reports gain no semantic-stage observation.

Use the structural profile to distinguish absent grammar from empty grounding. It verifies the snapshot checksum, reader and ordered turn identity against the saved report and prints only aggregates.

```sh
node eval/diagnostics/syntax-coverage.mjs build/eval/wildchat-report.json build/eval/wildchat-syntax.json
```

In the reserved sample, 327 turns had a successful parse and empty grounding, two produced a grounding output, and three had reader errors. The largest successfully parsed group with no grounding had one imperative clause, a relation, and no coordination (29 turns). The next group combined imperative, declarative and nonfinite clauses with a relation and coordination (26 turns). A shared shape identifies a place to examine role bindings. It does not establish that the requests ask for the same operation.

The optional practice-question checks apply to recognized affirmative numeric multiple-choice requests. They distinguish item count and choice structure from correctness. For supported decimal and factor questions, the evaluator recomputes the key and checks whether the displayed working contains a relevant, valid equation. Ambiguous or unsupported explanations stay unscored. These checks run inside the deterministic evaluator and never authorize a chat capability. [Checker and limits](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/practice-checks.mjs)

### First-stage artifact goals

At runtime `452777c`, replay of the fixed sample produces a nonempty grounding for 25 of 340 turns. Of those, 24 also produce a refined plan. The remaining turn is “Write a story about Nero.” The new goal records the story and its topic. The installed planner has no story-construction method, so the final reply still reports unsupported. Before the artifact change, this turn stopped at grounding. The 200-conversation WildChat replay remained at two grounded turns and zero answered requests. The WildBench development replay remained at three answered sequence turns. Adding a rule that fires in the intermediate corpus earned no additional end-to-end benchmark credit here.

The deterministic practice rubric adds twelve failed checks for one unsupported WildBench request. Both sides of a paired comparison use the same current checker. The four sequence checks still move from failed to passed. The exercise failures reflect a newly measured requirement, with no change to the delivered exercise response.

After separating method eligibility from preference resolution, the same frozen 688 user turns (340 fixed, 16 WildBench and 332 WildChat) produced identical replies and outcomes to the immediately preceding artifact-goal revision. The four controlled policy interventions exercise the changed decision semantics directly. This refactor adds an inspectable method choice while preserving measured conversation behavior.

## Factual grounding and sourced descriptions

The independent description suite fixed 19 positive requests and 13 nearby negative controls before recording BrainVSS. Replay uses controlled source records and inspects the grounded label, plan, invocation, provenance and delivered response. At revision `423ec8d` two of 19 positives passed. With explicit description frames and article-aware lookup, ten of 19 passed. All thirteen negative controls passed in both runs. A missing or ambiguous result can be correct when the controlled store warrants it. These are authored transfer tests for the factual path. [Frozen corpus, runner and checks](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/description-transfer)

On the previous fixed 340-turn conversation sample, the combined runtime and portable-pack change moved from 13 found, 11 missing and 316 unsupported to 19 found, six missing, four ambiguous and 311 unsupported. Twelve replies changed. The same 140 turns had a scored assertion. The lexical check counts moved from 26 passes and 230 failures to 25 passes and 231 failures, with 18 unscored in both. A concrete weakness of that measure surfaced on the telephone definition. The earlier missing reply mentioned “telephone” and passed. The sourced description contained the term but exceeded the scorer's sentence limit and failed. Both the lexical result and the sourced outcome remain visible. The ten-conversation WildBench panel and the reserved 200-conversation WildChat sample had no changed replies in this iteration.

Portable-pack probes use independent source evidence. “What is a quasar?” found one indexed noun-kind gloss. “What is a moon?” produced competing lexical senses. A bare Wikipedia title for Earth's Moon would give the wrong type of answer to this question. “What is the capital of Portugal?” and “What is the country of Mount Fuji?” returned unique graph objects with source edges. The controlled stage tests additionally change the property vocabulary and predicate without changing interpreter code. [Capital trace](architecture.md#from-a-capital-question-to-controlled-english)

## Factual conversation continuity

An independent suite predeclared 42 turns across 12 sessions and recorded BrainVSS syntax once. Against `0c40dd1`, positive continuations rose from 0/7 to 7/7. Five of these seven require a sourced fact, one requires an honest missing result, and one requires ambiguity. Explicit requests stayed at 17/18. All 17 negative controls passed both versions. No turns were unscored by the reader. Checks follow the selected subject and relation into the lookup, its evidence and the delivered message, and verify that unsuccessful or nonfactual responses clear context. The earlier explicit lookup that is still missing is included in the denominator. [Frozen conversation corpus and runner](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/context-transfer)

## Extractive summaries of supplied passages

An aggregate-only audit excluded both reserved WildChat samples and examined the remaining 33,228 development turns. The heuristic counted 339 leading summary directives. Of these, 29 also had a recognized delimiter and a supplied passage with at least 48 characters and two sentence-ending marks. Three had a standalone directive line and 26 used an inline colon. These signals measure a small subset of writing and revision demand. [Development audit and criteria](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/extractive-transfer)

The independent transfer suite predeclared 21 prompts with source passages, main-fact choices, distractors and nearby controls. Both baseline rows use runtime `7e83eca`. The first uses the old reader's full-turn capture. The second uses the candidate's frozen source-envelope capture, which isolates the program change from the reader change. The same oracle scores all three rows. [Frozen snapshots, prompts and oracle](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/extractive-transfer)

| Runtime and reader input | Separate-line summaries | Inline-colon summaries | Contrast controls | Reader unscored |
| --- | ---: | ---: | ---: | ---: |
| Baseline with original BrainVSS capture | 0/8 | 0/3 | 10/10 | 2 |
| Baseline with frozen source-envelope capture | 0/8 | 0/3 | 10/10 | 0 |
| Extractive candidate with the same source-envelope capture | 1/8 | 1/3 | 10/10 | 0 |

The candidate returned whole source sentences in source order, without duplicates, and met the sentence budget on all 11 positive cases. Only two selected the required main facts and omitted the authored distractors. The final run also omitted the quote containing the embedded instruction. These tests measure verifiable extraction, and the salience result limits the case for general summary quality.

The candidate originally scored 9/10 controls after the exact-underfill fix. The remaining control requested more distinct sentences than the source contained. The candidate returned `extract_short` with an explanation and no extract. The evaluator now recognizes that status only for a single infeasible exact sentence count, and still requires an empty extract. Rescoring the same outputs raised the candidate control score to 10/10. Both baselines stayed at 10/10.

## Second reserved WildChat sample

The seed `conversation-transfer-02` selected 200 conversations and 333 user turns with zero conversation IDs in common with `general-transfer-01`. The baseline used live BrainVSS at `0c40dd1`. The candidate at `22bb6f6` reused 325 unchanged syntax records and ran BrainVSS admission again on eight affected prompts. Both used the same portable SQLite pack. Both delivered 332 unsupported responses and one missing lookup. Zero replies changed and zero turns had a scored semantic check.

| Observation | Baseline | Candidate |
| --- | ---: | ---: |
| Reader OK / no match / error | 328 / 0 / 5 | 320 / 8 / 5 |
| Nonempty syntax-to-plan output | 2 | 2 |
| Nonempty outputs through realization | 1 | 1 |
| Sourced answers delivered | 0 | 0 |

The eight newly opaque turns had summary openings without an admitted passage boundary. A strict admission rule visibly reduced reader coverage. The same inputs previously yielded no supported answers. Among the 333 turns, 331 first stopped at grounding and one more at refinement. This sample provides evidence of a planning coverage gap, with little opportunity to measure retrieval quality or summary sentence ranking.

On the fixed 340-turn panel, one new reply answered “And Jupiter?” through factual context transfer. Found outcomes rose from 19 to 20, and unsupported outcomes fell from 311 to 310. The 140 turns with scored assertions and their 25 passes, 231 failures, and 18 unscored assertions were unchanged. The earlier 332-turn reserved sample and the 16-turn WildBench development panel retained all their previous replies.

## Retrieving candidate capabilities

An offline experiment paired a frozen SOP catalog of seven operation descriptions with 49 independently authored English requests. Of the 35 single-operation requests, seven lack a required argument or ask for an unsupported parameter. The remaining 14 cases are unknown, negated, mentioned, ambiguous or compound. Gold IDs and score cutoffs were fixed before ranking. [Panel, per-method scores and gates](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/capability-retrieval)

| Method | Correct first / 35 | Correct in first three / 35 | Selected one candidate on controls / 14 | Warm p95 on seven entries |
| --- | ---: | ---: | ---: | ---: |
| SQLite FTS5 / BM25 | 24 | 31 | 12 | 0.15 ms |
| Local int8 MiniLM | 24 | 33 | 1 | 3.23 ms |
| Lexical and dense hybrid | 27 | 33 | 4 | 3.38 ms |

Times include query encoding for the dense methods on a single ARM64 CPU thread. Cold model/tokenizer initialization took 65 ms. Two runs reproduced all 1,029 scores. The dense-only cutoff rejected 43/49 inputs, so its low control acceptance came with low coverage. These classifiers produce a shortlist and leave binding, execution, and semantic success unmeasured. The production chat continues to use SOP rules. [Model revision, dependencies, timings and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/retrieval)

## Directed property requests

A 22-case independently authored panel froze the expected roles, evidence and outcomes before recording real BrainVSS syntax. Replaying the same snapshot through the normal chat entry point on a controlled graph gave the following results. [Frozen inputs, graph, checker and replay](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/property-request-transfer)

| Evidence and delivered reply | Baseline 417d5c2 | Directed request frames |
| --- | ---: | ---: |
| Direct object | 0/5 | 4/5 |
| Recipient and object | 0/5 | 5/5 |
| Modal request to the assistant | 0/4 | 4/4 |
| Negative controls without an incorrect lookup | 8/8 | 8/8 |

The candidate delivered eleven sourced values, one correct missing result, and one correct ambiguity. All reader inputs were scorable. One positive used “Provide” and did not form a goal. The 32-case description panel remained at 10/19 positive and 13/13 negative matches. Frozen replays of the 340 fixed turns, the 16 WildBench development turns and both reserved WildChat samples (332 and 333 turns) produced no changed replies. The capability ranker was never used to obtain these property results.

### Candidate evidence on real conversation data

A blind audit of 45 English WildBench development turns found no independently scorable operation labels using the existing deterministic checkers. A separate replay examined 333 reserved WildChat turns and verified the baseline tool receipts. BM25 proposed an above-threshold candidate on 155 turns, dense retrieval on two, and hybrid on 21. None of those candidates coincided with the baseline's single fired lookup, which had returned no evidence. In this replay an unexecuted suggestion contributes zero answer credit.

The offline projection can represent every observed candidate as a closed, schema-validated SOP wire referencing its catalog declaration. The wire records the request ID, rank, score, retrieval method, model identity and catalog digest. It can be inspected without storing prompt text in the candidate. All 1,029 frozen panel rankings survived this projection. [Shadow replay and SOP evidence format](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/retrieval)

### Does a shortlist preserve a verified answer?

A second checker froze expected roles for the 28 executable prompts on the 49-case panel before reading their BrainVSS and SQLite traces. Runtime `03b279a` grounded and executed 15 with verified role bindings. Twelve returned a found result and three were missing or incomplete. Seven delivered independently checkable correct answers. The contents of the other five found replies remained unscored. One of the 21 other requests started two speculative lookups using an unresolved comparison operand.

Applying the hybrid top-three list after execution would retain all 15 verified bindings and the wrong comparison. Applying the frozen score and margin gate would keep five bindings and only four of the seven verified correct answers. This is an offline intersection of candidates and actual executions. It shows the cost of giving the current retrieval gate a veto. [Panel, semantic checks and shadow replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/capability-retrieval/shadow.md)

## Binding unresolved references

The 49-case panel exposed a comparison that launched two lookups using an unresolved demonstrative. Once that observation informed the fix, this became a development case for reference binding. SOP rules now mark a context-dependent nominal and require a usable comparison operand or property owner before committing a lookup. Replaying all 49 cases eliminated both erroneous calls on that comparison and preserved the 15 verified bindings, 12 found results and seven independently correct answers.

A separate suite froze 17 turns in 15 sessions before examining the new rules. The first guard changed correct abstentions from 1/9 to 8/9, and speculative lookup firings from 13 to one. Two earlier speculative replies found unrelated indexed titles. The guard eliminated both. Correct sourced controls stayed at 7/8, including the title “Her” and a named subject following a factual turn. A question about the title “This Is Us” remained unsupported. The remaining speculative lookup was a possessive construction requesting the capital of an unspecified owner. [Corpus, controlled graph and runner](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/unresolved-transfer)

The remaining possessive case informed a second change. The shared marker now covers personal possessive determiners and the single-entity copular path checks its chosen nominal. On the original 17-turn set, all 9 unresolved inputs now abstain before a lookup and the same 7/8 positive controls return sourced replies. A further nine-turn cohort was fixed independently for this possessive construction. Relative to `03b279a`, correct abstentions rose from 2/4 to 4/4 and the two speculative calls disappeared. Three of five explicit controls produced sourced answers in both versions. Two complex explicit names or genitives remain unsupported. Both cohorts retained all their scored positive controls. None of the final changes altered any reply on the 340 fixed turns, 16 WildBench development turns or 665 combined reserved WildChat turns.

## Short fiction

The [short fiction evaluation](evaluation/fiction.md) reports the authored transfer, the independent 64-conversation WildChat story sample, and the four broad frozen regressions. It distinguishes grounded goals, verified plans, delivered stories, and observable prose quality.

## Source-backed output with a sentence count

The exact sentence bound now applies to a factual-description method in the same pipeline as the fictional event method. For factual delivery the independent checker opens the same pinned SQLite pack, verifies the selected record and its lookup, checks exact source offsets and ordered text, and counts sentences independently using ICU.

| Panel | Exact requests | Baseline verified deliveries | Candidate verified deliveries | Candidate grounded bounds |
| --- | ---: | ---: | ---: | ---: |
| Original factual panel | 12 | 0 | 2 | 8 |
| Fresh article and title panel | 6 | 0 | 5 | 6 |

The first candidate delivered zero on the original panel. After that panel exposed a title-resolution problem, it became regression evidence. The correction reuses literal-title-first selection with a source-backed alternative after an exact miss. The second panel was frozen before that change was verified. Its sixth request correctly reported missing evidence. Across the two panels no runtime errors or false activations occurred on the fourteen controls. Both the pinned 15-turn natural bounded-writing sample and the 1,021 mixed replays retained their earlier outcomes. An exact source copy can still be stylistically poor, outdated or irrelevant to the requested aspect. These checks grade evidence fidelity, binding and length. [Fixtures, scoring rules and replays](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/factual-output)

## Supplied-passage wording edits

The authored checker separates exact contraction expansion, a source-preserving change, and satisfaction of independent register and content criteria. The candidate delivered 5 of 9 exact expansions. On six register requests it made three verified partial edits. One of the six also met the independent criteria. None of the three concision requests succeeded in that release. The later protected-span method delivered a verified change on one. [Subsequent stage and chat measurements](supplied-text.md) There were zero false edit activations on 13 controls. These denominators refer to distinct scoring questions.

The topic-independent natural sample contains 23 WildChat conversations from outside the two reserved seeds. All 23 selected requests remained unsupported in both versions. Fourteen first failed to bind a passage and the other nine failed to form an editing goal. The four broader replay panels retained the same replies on all 1,021 turns. The current improvement applies to bounded requests in the authored panel. [Fixtures, oracle and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/register-edit)

### Transfer after separating layout and style arguments

Using `45fb294` as the baseline, the 23 development turns went from 9 to 17 independently verified passage boundaries. Two now formed and executed a partial register plan. One returned a changed passage, and the other found no supported change. On a disjoint sample of 33 natural requests, source binding rose from 9 to 10. One plan executed and found no change. Neither version delivered a changed passage on that sample. The independent literal check found that both numbers in the changed development reply were preserved. Semantic quality on the natural rows remains ungraded.

On the authored suite exact expansions rose from 5/9 to 6/9. Verified partial register edits rose from 3/6 to 4/6, while the independent check for requested wording and content remained at 1/6. No control falsely activated. The 1,021 mixed benchmark replies and dispositions were unchanged. [Selection, checks and paired replays](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/register-edit)

### Literal preservation in saved replies

For a recognized, source-bound register or contraction request, the standard dialogue evaluator compares the frequency of numeric literals, HTTP(S) URLs, ordinary email addresses, simple placeholders and single-backtick code spans in the source and reply. It reports how many occurrences disappeared or appeared. The saved indicator contains counts, so rescoring requires no model or knowledge database. A directive copied inside the passage cannot trigger a separate answer-format check.

Literal drift is diagnostic. Writing “ten” in place of “10” can preserve meaning. A pass or failure is assigned only to an explicit instruction to keep a named class unchanged when the source contains such literals and a reply was available to measure. A copied passage can preserve every literal and still fail the requested rewrite. Recognition covers simple leading directives and common literal forms. Identical counts can miss changed relationships between words and values. [Output-only checker](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/edit-preservation.mjs)

## Numeric answers with a separate format instruction

All six percentage questions in the fixed conversation benchmark now return the correct numeric value in the requested bare format. Previously one succeeded and five returned unsupported. These five changes yielded ten additional fixed-format and gold-answer passes, plus five independently checked numeric results that previously lacked a gradable answer. No other reply changed across the 1,021 mixed turns.

A separately frozen panel tested eleven numeric-only percentage requests across different phrasings, three ordinary arithmetic controls and eight requests with different or additional obligations. Both versions delivered four of eleven correct bare results, all three ordinary answers and all eight expected abstentions. The wording screen found no eligible natural bare-percentage requests in 33,228 nonreserved WildChat turns and 160 WildBench turns. Broader transfer remains open. [Frozen prompts, replay and exact verdicts](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/percentage-reply)

## Source-grounded claim comparison

A frozen panel checks the original text, both statement clauses, their subject and predicate references, the three field comparisons, the decision and the citations in the reply. One of nine core requests gained a verified answer. All ten scope controls still abstained. None of two layout variants or the additional predicate-shape variant earned semantic credit. All eight missed core requests stopped before producing a claim pair. Five used bare names, two had an unsupported question parse and one repeated the identical statement. Abstention on the controls contributes zero semantic answers. [Panel, oracle and replay](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/claim-opposition)

## Locating the first loss on natural dialogue

The two reserved WildChat replays contain 665 turns. BrainVSS returned an accepted syntax proposal on 646, reported errors on eight and found no match on eleven. Of the 646 accepted turns, 642 produced no output at the syntax-to-plan boundary. Four produced planning output. In those historical six-stage replays, three of those four completed all stages, all with a missing retrieval result on these runs. The first empty stage locates a failure but cannot distinguish a malformed proposal from an absent semantic rule or an unavailable capability. Comparing a live turn with independently supplied syntax or a verified goal can isolate those causes.

## Discourse references before planning

The reference oracle checks the referring text span, its antecedent and, for a factual request, the selected lookup, source edge, value and visible reply. Six new factual dialogues have a positive binding target. The new stage bound five correctly. Four of those six also returned the independently expected sourced value. The previous runtime returned zero verified bindings or joint deliveries on these cases. On an independent broader panel of 18 authored dialogues, the initial semantic-stage runtime identified seven exact mentions and delivered zero verified bindings. After artifact revision, a separate source-and-target check verifies one of the two prior-artifact targets in this same panel. The title request remains unresolved. A mention, a candidate and a correct answer measure different things.

The same-turn evaluation separately checks the complete set of antecedent occurrences and their grammatical roles. Across two disjoint panels using frozen BrainVSS output, five of nine positive inputs recovered their full expected sets. One of three deliberately shuffled syntax graphs recovered its full set. All seven empty controls stayed empty. The original 12-case panel informed development and is reported separately. Across all 31 local cases, the new candidates triggered zero reference commitments or audited actions. Two repeated-word cases lost one expected occurrence each. Two shuffled graphs failed earlier, during lexical alignment. These observations distinguish missing source evidence from a later failure to choose an antecedent.

On 1,021 mixed benchmark turns the extra stage changed no replies or dispositions. Empty output in this advisory stage permits the existing plan path to run. Historical six-stage reports retain their recorded stage order. [Frozen dialogues and source-linked evaluator](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/discourse-reference)

## Revising a previous reply

The WildChat audit compares each original conversation prefix with the same follow-up after a verified story. All 30 original prefixes lacked a usable previous answer on both runtimes. In the candidate replay, all 30 producer requests had an accepted BrainVSS proposal and the first empty required stage was `syntax_to_plan` in all 30. This identifies where to inspect the producer. It does not by itself establish that the syntax retained every obligation. Twelve follow-ups now identified a missing artifact and zero produced a revision. When the previous turn supplied a story, 10 of 24 shortening requests selected that story and nine produced a strictly shorter extract verified against the original text. Two of six expansion requests selected the story and identified the missing expansion method. Baseline `07cad07` returned no revisions in either configuration. A valid extract demonstrates the requested reduction and source fidelity. It can still omit essential information. [Selection, controls and replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/artifact-revision/NATURAL.md)

Across 1,021 mixed turns, one reply changed: “make it larger” identified the Bibil story and explained the unavailable expansion method. None of the existing scored checks changed verdict. A typed revision refusal still counts as an abstention, independently of its CNL wording. The authored panel also checks interrupted turns, older drafts and references across an intervening factual reply. [Authored cases and results](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/artifact-revision/README.md)

## Grounding the first draft

The frozen document panel checks goal type, exact role evidence, whether all requested content reached the reply and whether unsupported constraints prevented execution. Across 26 prompts, 21 asked for a document and five checked that no draft should run. The compiler identified the expected format on 18 of 21 requests. It bound 22 of 51 scored roles. In the initial document iteration, zero of the 17 writing requests with an expected delivery met the independent delivery and utility checks. All four unresolved-requirement cases and five negative controls avoided an incorrect execution. A separate development probe verified literal formatting and composition of one simple request. [Frozen panels, denominators and replay](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/document-production)

In the 30 WildChat prefixes used to investigate revision, three producers now reach a document goal and stop at refinement. The other 27 still stop at syntax-to-plan. None delivers a first draft. In a disjoint sample of 11 original requests for a communicative act, eight now form document goals. Nine had a nonfinite intent predicate in the reader syntax. Only four attached one directly to the clause or nominal of a recognized goal, and zero grounded a complete act. On the mixed sample of 1,021 turns, six replies changed from generic unsupported to document unavailable. All existing check verdicts remained the same. [Natural act audit](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/document-production/ACT-TRANSFER.md)

The next iteration replaced six fixed marker phrases with an ordered lexical grammar. After the four previous supplied-body examples had informed development, all four admitted an isolated body and three delivered it with exact fidelity. A separate six-case transfer panel verified body admission on two of three positive cases and exact delivery on one. Both malformed quotations were kept opaque. The admitted, undelivered case used a beneficiary phrase whose recipient role remained unresolved. The remaining missed body had a period in the recipient title in the directive. The 13 original-composition requests still had zero verified deliveries. None of the 33,893 user turns in the pinned WildChat pool matched the explicit document-body envelope, so these improvements measure source formatting, not general writing quality. [Paired results](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/document-production)

A separate frozen 20-prompt panel measured qualified objects at attachment, lexical alignment, semantic grounding, action grounding, and execution. Of 12 qualified requests, the reader produced nine exact attachments and spans in both runs. Exact semantic evidence rose from 0/12 to 9/12. Complete action chains and verified rendering with artifact delivery both rose from 0/12 to 6/12. One of two bare-object drafts and the exact supplied-body control delivered in both runs. All five unsupported controls remained blocked. With hand-authored syntax, five selected positive misses all reached verified delivery, up from zero at baseline. The natural misses identify attachment and lexical errors, an unsupported participial attachment, and an indirect request construction. [Qualified object panel and replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/qualified-objects/README.md)

Replaying the original 26 prompts after adding the register policy and constituent evidence changed one authored email. Verified delivery and visible utility each rose from 3/17 to 4/17, including original composition from 0/13 to 1/13. Grounded obligations rose from 0/19 to 1/19. Format recognition remained 18/21 and all five inactive controls stayed inactive. Across 1,021 mixed external turns in 437 conversations, replaying identical reader circuits produced zero changed replies, outcomes or check verdicts. The authored panel measures a narrow capability. Transfer to ordinary conversation remains open.

The semantic schema now requires the grammatical governor, occupied role, and assembly policy of a nominal phrase. An independent check recovered those three witnesses on all nine exact live phrases and on all five positive controlled phrases. Draft delivery stayed 6/12 on live qualified requests. Wrong-governor and wrong-role stage fixtures supply valid wire types and still block the act. Ambiguous purpose and prepositional object edges block the document even with intact wording. The factual reference replay retained five verified bindings out of six positive controls and four verified property answers. [Semantic context contract](semantic-stage.md#required-evidence-and-unresolved-inputs)

### Preserving document obligations across revisions

The frozen evaluation follows an actual draft through reference selection, extraction and re-export. On nine scored revisions, verified selection of the preceding document rose from 1/9 to 6/9 with frozen BrainVSS and from 2/9 to 9/9 with controlled syntax. Complete useful reductions rose from 0/9 to 2/9 in both conditions. Each mode retained the request and its complete object in three cases. On the separate four supplied-body pronoun requests, all four bound their source and one revision met the full set of obligations. One exact-one request still lost an essential condition. The evaluator scores impossible strict reductions separately. [Panel, controls and causal comparisons](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/revision-obligations/README.md)

Thirty real WildChat follow-ups were also replayed with original prefixes and, separately, with a single controlled addressed draft substituted for the preceding context. Under substitution, nine of 24 shortening follow-ups yielded a verified reduction in both versions. All nine retained their request and object. Preservation of the addressed header rose from 0/9 to 9/9, with a source and re-export witness for each protected range. In the original conversations, the preceding responses still yielded zero eligible artifacts. [Natural transfer and substitution protocol](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/artifact-revision/NATURAL.md)

A separate offline probe asked whether standalone grammatical readings of supplied prose identify all content required for a revision. BrainVSS produced aligned readings for all 52 source sentences. SOP rules recovered the exact required sentence set in 8/13 actionable passages and stayed quiet in 3/3 no-action controls. Two of seven single-sentence proposals dropped a separate exception or exclusion. These rules remain an experiment. [Frozen passage panel and deterministic replay](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/passage-obligations/README.md)

## Calibrating optional circuit reviewers

We ran two independent blind reviews on the same 12 pairs. Each candidate came from executing a stage and had already passed its symbolic checks. Each reviewer saw the request, its context and the two candidates. The independent key recorded a preferred candidate in eight pairs, equivalence in two, and insufficient evidence in two. We kept the key and the other reviewer's answers out of each review session.

| Reviewer | Controlled render pairs | Identical-output control | Reference and alternate SOP method pairs |
| --- | ---: | ---: | ---: |
| Luna (gpt-6-luna) | 8/8 | 1/1 | 3/3 |
| Sol (gpt-6.2-sol) | 8/8 | 1/1 | 3/3 |

These observations support using Luna on similar rendering comparisons. The three method comparisons cover a small planning problem. Reliability on intermediate graphs with several competing bindings, dependencies and historical constraints still needs calibration. For these cases use an optional Sol review and retain the circuit, rationale and uncertainty. Run the symbolic suite before sending a batch for review. A repeated answer by the engine or agreement between reviewers alone cannot establish an independent fact about the graph.

Reproduce the packet with `node libs/evaluation/calibration/prepare.mjs` and score the archived reviews with `node libs/evaluation/calibration/score.mjs`. Both commands run locally. The scores are bound to the reviewed packet digest. [Packet, archived judgments and scorer](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/evaluation/calibration)

Compare alternative stage strategies on the same ordered fixtures with separate caches. The first planning comparison preserves the verdict, criterion and actual circuit digest for both arms. Its 217-case baseline supports keeping the reference catalog as the default. [Paired strategy comparison](https://github.com/ml-circuits-research/sop-to-action/tree/main/libs/planning/eval/strategy-comparison)
