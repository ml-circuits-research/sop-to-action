# Generalizing the public wire interpreter

This report follows the [architecture decision](circuit-execution.md) and the [first release](circuit-execution-iteration-1.md). It describes the public wire engine. The regression and external evaluations exercise it through the same session API as the interactive chat.

## From an ordered instruction to a linked plan

For an ordered request, SOP syntax rules relate neighboring clauses. They establish the operation for each clause and bind the material it can read. A path can end when it covers the entire instruction. A cursor in the planning world carries the current operation, the input artifact and the already compiled step references. Each iteration produces a step with a fresh output address. The last result address becomes the answer target. The tool interpreter already accepts independent invocations with explicit dependencies. Adding an operation to a chain does not require an extra host-language dispatch branch.

For example, proofreading an inventory, extracting sentences with quantities and outlining the result uses three distinct artifact addresses. Swapping the second step's input changes the material available to the third. Mixed alternatives, conflicting orders and unsupported source bindings must stay unresolved. The execution budget bounds a long chain. [Syntax rules](../../knowledge/rules/wire/requests.sop) · [Planning rules](../../knowledge/rules/wire/plan.sop) · [Composition controls](../../test/wire-composition.test.mjs)

## From a result to a reply

The reply interpreter is now a SOP graph program. Its rules select the bound artifact, write the finding and move, publish the reply at its reserved address and carry the evidence into the reply trace. A frozen-stage intervention changes only this rule world and obtains a different published text from the same inputs. For text transformations, the bound service declares the order of proofreading operations, output kind and behavior on empty extraction. JavaScript implements the underlying text algorithms and the generic graph instructions. [Reply program](../../knowledge/rules/wire/reply.sop) · [Service declarations](../../knowledge/rules/wire/services.sop) · [Intervention test](../../test/wire-chat.test.mjs)

## From a question to a source record

One projection declares eight local culture shards and their byte-level SHA-256 pins. The lookup returns a typed result, retains the original record and shard for every match and distinguishes conflicting values from a missing match. The manifest contains 317 culture descriptions. The compact debug view identifies all eight source revisions. The full view preserves the snapshot. [Projection](../../knowledge/rules/wire/factual/projection.sop) · [Lookup and intervention tests](../../test/wire-facts.test.mjs)

The coverage diagnostic independently reads the pinned source declarations, asks a catalog question through a fresh public session and checks delivery, evidence and execution order separately. It can evaluate the whole projection or take a reproducible sample across the eight shards. Broad chat evaluation remains necessary because a source-derived definition question tests a narrow task. [Coverage diagnostic](../../eval/diagnostics/README.md)

## Independent conversational controls

Two English conversations were added to the fixed evaluation at `5cc2669` before integrating the runtime changes. The museum and inventory cases together rose from 4/16 checks to 16/16 at `ccd6189` with spaCy and seed 101. The museum checks verify selected facts. The inventory checks verify source quantities, removal of unrelated material, the resulting artifact kind, a follow-up and a new input. The invented museum object currently has a qualitative judge hint and contributes no automatic check to these counts. [Museum case](../../eval/cases/museum-label-research/expected.md) · [Inventory case](../../eval/cases/workshop-edit-sequence/expected.md)
