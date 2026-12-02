# Generalizing the public wire interpreter

This report follows the [architecture decision](circuit-execution.md) and the [first release](circuit-execution-iteration-1.md). It describes the public wire engine. The regression and external evaluations exercise it through the same session API as the interactive chat.

## From an ordered instruction to a linked plan

For an ordered request, SOP syntax rules relate neighboring clauses. They establish the operation for each clause and bind the material it can read. A path can end when it covers the entire instruction. A cursor in the planning world carries the current operation, the input artifact and the already compiled step references. Each iteration produces a step with a fresh output address. The last result address becomes the answer target. The tool interpreter already accepts independent invocations with explicit dependencies. Adding an operation to a chain does not require an extra host-language dispatch branch.

For example, proofreading an inventory, extracting sentences with quantities and outlining the result uses three distinct artifact addresses. Swapping the second step's input changes the material available to the third. Mixed alternatives, conflicting orders and unsupported source bindings must stay unresolved. The execution budget bounds a long chain. [Syntax rules](../../knowledge/rules/wire/requests.sop) · [Planning rules](../../knowledge/rules/wire/plan.sop) · [Composition controls](../../test/wire-composition.test.mjs)

## From a result to a reply

The reply interpreter is now a SOP graph program. Its rules select the bound artifact, write the finding and move, publish the reply at its reserved address and carry the evidence into the reply trace. A frozen-stage intervention changes only this rule world and obtains a different published text from the same inputs. For text transformations, the bound service declares the order of proofreading operations, output kind and behavior on empty extraction. JavaScript implements the underlying text algorithms and the generic graph instructions. [Reply program](../../knowledge/rules/wire/reply.sop) · [Service declarations](../../knowledge/rules/wire/services.sop) · [Intervention test](../../test/wire-chat.test.mjs)

## From a question to a source record

One projection declares eight local culture shards and their byte-level SHA-256 pins. The lookup returns a typed result, retains the original record and shard for every match and distinguishes conflicting values from a missing match. The manifest contains 317 culture descriptions. The compact debug view identifies all eight source revisions. The full view preserves the snapshot. [Projection](../../knowledge/rules/wire/factual/projection.sop) · [Lookup and intervention tests](../../test/wire-facts.test.mjs)

A compound subject is assembled from ordered nominal dependents and its head. A prepositional continuation requires a supported relation. When the reader splits a name across roles, a reconstruction may be compared with the entire submitted question. This guards against answering a different question by silently dropping a modifier. A reusable factual result can subsequently feed the general outline tool. A miss or conflicting fact leaves the earlier delivered artifact available.

The coverage diagnostic independently reads the pinned source declarations, asks a catalog question through a fresh public session and checks delivery, evidence and execution order separately. It can evaluate the whole projection or take a reproducible sample across the eight shards. Broad chat evaluation remains necessary because a source-derived definition question tests a narrow task. [Coverage diagnostic](../../eval/diagnostics/README.md)

## Independent conversational controls

Two English conversations were added to the fixed evaluation at `5cc2669` before integrating the runtime changes. The museum and inventory cases together rose from 4/16 checks to 16/16 at `ccd6189` with spaCy and seed 101. The museum checks verify selected facts. The inventory checks verify source quantities, removal of unrelated material, the resulting artifact kind, a follow-up and a new input. The invented museum object currently has a qualitative judge hint and contributes no automatic check to these counts. [Museum case](../../eval/cases/museum-label-research/expected.md) · [Inventory case](../../eval/cases/workshop-edit-sequence/expected.md)


## Session state and environment

Session assertions carry a key, value, scope and source. The latest committed value for each key is admitted on the following turn. A turn-local instruction takes precedence over the session value, which in turn takes precedence over the supplied default. SOP rules interpret the English role patterns and choose the effective value. The host persists authorized deltas and distinguishes an isolated session from a stateless replay. A state query plans and executes a projection against a specific evidence wire and field. Its finding records the producing evidence. Switching that field in a frozen invocation changes its answer. A simple acknowledgment has a separate discourse move. The implemented vocabulary includes a user's name and the concise/detailed factual response format. It does not yet describe arbitrary editing preferences, user relationships or world facts learned in conversation. [State interpretation](../../knowledge/rules/wire/state-requests.sop) · [Session controls](../../test/wire-session-state.test.mjs)

An interrupted program emits a typed observation containing its stage, pending work and diagnostics. A separate, bounded environment program can publish a visible CNL response while preserving the original status and prior delivered artifact. A 101-operation chain reached the 100-wave tool budget and reported the limit in chat. Missing prerequisites, cycles, conflicting writes and unmet evidence requirements have distinct reporting rules. Unknown implementations and invalid configurations still surface as errors. [Environment programs](../../knowledge/rules/wire/environment.sop) · [Interruption controls](../../test/wire-environment.test.mjs)

Wire-only execution loads its pinned source material without opening the historical catalog. Explicit catalog access and selecting a legacy engine still initialize it. The cold-start test supplies an unusable SQLite path and obtains an attributed public fact through both readers. [Isolation tests](../../test/storage-and-strategies.test.mjs)

## Release measurements

Runtime `90233b6` passed 348 tests, including all optional integration suites. The fixed and external results were published at `1c23eba`. Each WildChat comparison uses the same manifest, case IDs, user messages, spelling mode and per-conversation seeds on both versions. The new transfer seed was drawn before testing the final release. No Luna rating was commissioned for this release.

| Population | Observable result |
|---|---|
| All eight pinned shards, 314 distinct lookup keys | Correct answer, source and execution order on 308/314 HMM and 307/314 spaCy questions. The remaining cases had missing or unsupported outcomes. All 628 executions were scored. Before compound grounding the corresponding pass counts were 265 and 147, including two unscored HMM executions in that earlier run. |
| Historical 25 local conversations | 20/168 checks passed, compared with 18/168 on the first wire release. |
| Current 27 local conversations, 340 turns | 36/184 checks passed. A delivered finding occurred on 13/340 turns. A session acknowledgment may be appropriate and has its own role. |
| Previously published WildChat sample, 200 conversations | One delivered task result in 347 turns on both wire versions. The current naturalness proxy is 3.09/10. |
| Fresh WildChat sample, 200 conversations | One delivered task result in 341 turns on both versions. The current proxy is 3.09/10. Only one turn had a locally scored requirement. |
| Independent WildBench panel, 100 conversations | Zero delivered task results in 160 turns. The local checker could not score a source requirement. |

[Complete source-key audit](../../eval/diagnostics/world-coverage.observed.json) · [Fixed reports](https://github.com/ml-circuits-research/sop-to-action/blob/1c23eba/eval/wire/last-run.md) · [Repeated sample](../../eval/external/comparison/wire-generality/wildchat-1m.last-run.md) · [Fresh sample](https://github.com/ml-circuits-research/sop-to-action/blob/1c23eba/eval/external/wire/wildchat-1m.last-run.md) · [Earlier engine on the fresh sample](../../eval/external/comparison/wire-first-iteration/wildchat-1m.last-run.md) · [WildBench](https://github.com/ml-circuits-research/sop-to-action/blob/1c23eba/eval/external/wire/wildbench-100.last-run.md)

The reader intervention probe compares original syntax and a minimally corrected nominal in the same public chat. On the four prompts, all eight replays retrieved the intended catalog evidence. Coordinated titles can admit more than one linguistic analysis. The abbreviation example also permits a separate lookup-normalization intervention. A corrected answer alone cannot establish sole responsibility for the original failure. [Reader observations](../../eval/diagnostics/nominal-differential.observed.json) · [Reproduce the diagnostic](../../eval/diagnostics/README.md)

With both readers, the public chat answers `Hello! My name is Bibi! Who am I?` with `Bibi`, commits the correction to Bibil, then answers `Who am I?` with `Bibil`. The original saved case also contains unusual capitalization and the elliptical `No bibi?`. The full case scores 5/25. Story creation, lengthening a story, broad request interpretation and grounded clarification remain open. [Saved case](../../eval/cases/rename-and-revise-story/chat.md) · [Run with original wording](https://github.com/ml-circuits-research/sop-to-action/blob/1c23eba/eval/wire/last-run.md)
