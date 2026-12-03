---
title: Refactoring plan
---

# Refactoring plan

Native A2 through A7 now run independently on saved typed inputs. A4 has a scoped relation-read method and provisional composite decomposition. General action planning and broad completion remain open. Clarification remains the last response to an unresolved interpretation, after using local context, session memory, knowledge, and reasonable explicit assumptions.

The target is a system whose behavior improves through SOP knowledge, methods, rules, and preferences across task families. Extracting the current vertical handlers into folders would not achieve that target. Each library must implement a reusable transformation over typed partial circuits and demonstrate transfer beyond its development examples.

## A1–A7 circuit boundaries

Use these identifiers in experiment reports and fixtures. The six boundaries owned here are A2 through A7. After A2, five independently testable responsibilities remain. Two belong to the planning library. Indexing, conversation history, evidence retrieval and the shared rewrite kernel can serve several boundaries.

| ID | Owner | Input → output | Question for the stage evaluation |
| --- | --- | --- | --- |
| A1 | External BrainVSS in `soplang-nlu` | Utterance → native syntax SOP | What syntax did the formaliser actually supply? Freeze its reading and record an empty result. |
| A2 | `libs/semantics` | Current syntax and typed prior frames → semantic goal groups and evidence | Which requests, participants, open questions and constraints can this circuit support? Preserve uncertainty and cite the owning wires. |
| A3 | `libs/planning` | Semantic groups → planning goals | Did every relevant goal and constraint survive, with its owner and dependencies? |
| A4 | `libs/planning` | Goals → refined plan or explicit unmet conditions | Are the selected method's preconditions supported and its substeps ordered consistently? |
| A5 | `libs/lowering` | Refined plan → tool invocation circuit | Does every call have a declared operation, compatible input bindings and an identifiable result destination? |
| A6 | `libs/execution` | Ready invocations → observed results and effect evidence | Can a consumer distinguish success, failure and an unverified effect for each invocation? |
| A7 | `libs/realization` | Results and outstanding obligations → composed CNL response | Do the selected templates preserve the results, their scope, and the uncertainty owed to the user? |

Each stage publishes the fullest circuit supported by its own input, context, knowledge, rules and preferences. A2 may identify a goal and gather evidence even when A4 has no method for it. A3 preserves that goal even when A5 has no operation. A4 can retain a supported preparation or partial decomposition while execution remains pending. A later stage's current capabilities do not determine which earlier evidence is admitted. The stage that encounters a limit adds a typed, source-linked gap describing the missing method, argument, rule coverage, preference decision or primitive as precisely as its evidence allows. A gap cannot assert the identity of a rule or tool that the circuit does not establish. New rules, preferences, wire types and tool signatures should close these gaps without changing the earlier stage's valid interpretation.

### Search backward from a blocked rewrite

For a desired output type, inspect only installed SOP rules that can emit that type. Match their premises against the current circuit and retain the exact satisfied witnesses and variable bindings. A missing premise becomes a typed, hypothetical question. Only a fully bound lookup key can be sent to a declared source. A partially bound pattern remains a diagnostic until another rule or context supplies the missing key. A failed lookup records no-match, source-unavailable or budget-exhausted separately. An imported candidate must pass its source-specific validation, the target schema, scope and provenance checks before rerunning the blocked rewrite. A proposal from an LLM can enter at this candidate boundary under the same checks.

The controller needs SOP-declared budgets for rule candidates, partial matches, source calls, circuit growth and elapsed CPU time. It records visited combinations of desired type, rule, bound premises and source version to stop cycles. It revisits only dependent questions after a fact or rule changes. The trace should say which verified premise would allow which rule to advance, which other premises would still be missing, and whether the bounded search was complete. A single missing method does not prove that one new tool would finish the user's task. Missing schema or rule families can be reported from coverage audits, while the precise design of a new schema or rule remains a proposal until independently validated.

The installed demo already has implementations for parts of these responsibilities across twelve named phases. The native A2 through A7 entries have independent suites. A3 now consumes actual A2 outputs in a [108-case continuity evaluation](libs/planning/eval/goal-continuity/README.md). A [separate SQLite panel](libs/planning/eval/session-knowledge/README.md) exercises retrieved evidence under an open planning obligation. The [A4 refinement evaluation](libs/planning/eval/plan-refinement/README.md) verifies 108 official handoffs and 14 SQLite controls. All 193 official obligations remain pending. Five of the 15 control obligations yield a declarative read backed by observed graph edges. A [paired run on the same 108 official inputs](libs/planning/eval/session-knowledge/official-a4-receipt.json) made zero database calls even with the graph available. All 102 requested actions, 60 information questions and 31 composite obligations stayed pending in both arms. The [native A5 suite](libs/lowering/eval/native-observations/README.md) lowers five verified read steps in the controls to pure local invocation descriptions. The [native A6 execution suite](libs/execution/eval/native-observations/README.md) projects eight observed values from those five descriptors. The [native A7 realization suite](libs/realization/eval/native-observations/README.md) renders the eight observed values with graph display names and retains the unresolved goals. Broad factual and action coverage, useful treatment of partial results, and fluent composition remain open. The installed phases and the logical boundaries are mapped in the [rewrite guide](docs/rewrite-phases.md#logical-boundaries-a1a7).

## Proposed bounded record lookup through A4–A6

The native record path currently queries the store in A2. A3 verifies each scoped request and its receipt. A4 refines a captured match and A5–A6 project the supplied records into candidate evidence. The advisory retrieval method can identify a target mention with `authority=none`. A bounded lookup needs an owned query key, a declared relation and a budget. The native A6 projection API has no store input, and the runtime's scalar lookup primitive uses a different input and result contract. [Record evidence](libs/semantics/src/native-record-evidence.md) · [Native lowering](libs/lowering/src/native-lowering.md) · [Runtime lookup](libs/execution/src/lookup.mjs)

1. **A2–A3.** Reuse the installed descriptive question and directive policies. An opt-in deferred mode would emit `sem.native_record_scope`, `sem.native_record_request` and an empty receipt with a new `deferred` status. A3 would replay the request rules and preserve the exact goal, topic, policy and budget references.
2. **A4–A5.** Add a proposed `plan.record_lookup_step` that cites the obligation, demand, requests and their deferred receipts. Apply SOP ownership and activation rules before refinement. A declared bounded-read signature would bind the request references to an invocation with a candidate-evidence destination under the same obligation and demand. A5 would recheck the application and its exact arguments against the SOP rules.
3. **A6.** Run the shared native record resolver over the admitted requests as a bounded batch. Reuse its query deduplication, budget and provenance checks. Emit scoped receipts and candidate records with unresolved relevance. Keep no match, unavailable source and budget exhaustion distinct.

Estimate two to three focused days for the schemas, rule and admission changes, resolver reuse and deterministic replay. The replay would check exact query arguments, multi-match and failure receipts, repeated queries, equivalent wire renaming and reordering, forged or cross-goal references, and zero calls when ownership or activation remains unresolved. The coverage audit found 47 native record receipts. Deferring this existing narrow read family changes where execution happens. Broader delivery depends on A2 admitting more valid requests with owned topic and relation evidence. Measure newly admitted goals separately from calls moved to A6. [Record continuity replay](libs/planning/eval/native-record-continuity/README.md)

## Current library acceptance order

Work on one rewrite boundary at a time. Start with `libs/semantics` and its `syntax_to_semantics` contract. Freeze BrainVSS input circuits and the context supplied to the stage. Run each candidate strategy on the same inputs. Record which requested slots it preserves, what evidence supports each binding, and which missing or conflicting bindings it leaves unresolved. Count independent families and controls. Cases with no observable evidence stay unscored for that property. Promote a strategy only on the strength of its own stage evaluation. Retest the native planning consumers after an upstream strategy change using the live A3 handoff and the independent A4 controls. Integrated conversation evaluation follows separate verification of the contributing libraries.

The semantic stage receives the formaliser’s SOP circuit. The original message is always outside its input, including for ambiguous, fragmented or apparently mistaken readings. The same boundary applies to prior messages. Accepted context consists of structured circuits, session evidence and relevant knowledge. The semantic rules may use a nominal head or a relation marker supplied in a native wire. A quoted string in such a field has a grammatical owner and is part of the formalisation. Preserve its owner and attribute every additional interpretation to its own rule and evidence. Record suspected formaliser errors in the [upstream issue log](reports-erros-formaliser.md).

At this boundary an uncertain reading is ordinary input. Measure how many supplied clauses obtain a supported interpretation, how many competing options survive, and whether every proposed participant, constraint and dependency cites the appropriate wire. Assess plausibility against the input circuit and its structured context. A surviving hypothesis alone establishes neither a preferred interpretation nor successful downstream execution.

The isolated command projection illustrates a remaining semantic obligation. The portable replay exposed 117 candidates. A blinded sample of eight gave two adequate and six partial projections. An aligned grammatical complement may supply the requested artifact, a recipient, or a constraint such as length. Interpret those roles from the utterance, lexical frames and contextual evidence. Planning can later compare the semantic goal with available methods. Evaluate joint assignments with interventions that swap participants, vary a constraint or remove evidence while preserving the governing verb. Credit a constraint as interpreted only when a wire links its scope and meaning to the relevant candidate; retaining the words makes recovery possible. [Command projection evidence](libs/semantics/eval/command-candidates/README.md)

### The first-stage unit is a turn in a conversation

The frozen dialogue replay contains 1,358 user turns. The baseline projected a goal on 214, had no licensed goal on 1,120, and received no syntax on 24. Among the 1,120 abstentions, 881 had multiple clauses and 570 had multiple clauses plus an exact verb on an unlinked imperative or interrogative. A blinded review of 12 deliberately stratified abstentions found ten current requests. The pairs include a dependent constraint, embedded questions, and completed or speaker-owned actions. Use these distinctions to test ownership of a request, its arguments and its constraints. The sample does not estimate population recall. [Abstention audit and independent review](libs/semantics/eval/unlicensed-goals/README.md)

Evaluate a conversation in order. For user turn *t*, give the semantic interpreter the saved syntax of the current utterance and the evidence available from turns before *t*. Keep the originating conversation, turn, speaker and wire identifiable. Record the new semantic circuit as the output to the next stage. Later text and reference answers must never influence an earlier circuit. Where an earlier assistant reply is available only as a historical literal, preserve that attribution and record the limit on its interpretation.

Use the full prefix for the principal evaluation. A first turn naturally has an empty history. On a follow-up, comparing a full prefix with an empty, changed or truncated prefix can test whether the particular antecedent mattered. Report actual conversations, singleton conversations, follow-up turns, applicable symbolic checks and independent plausibility judgments with separate denominators. Isolated stage cases continue to test transformations and faults that a natural sample may rarely contain.

Later stages can take the current circuit and its evidence as their unit. When planning or execution needs older context, carry the relevant witness or an explicit retrievable reference through the contract. Preserve the original conversation and turn identifiers so a failing intermediate case can be replayed in context.

### A stage explains the question it owns

Each rewrite receives the preceding circuit. It can consult indexed knowledge, conversation memory, SOP rules and preferences whenever they bear on its own open question. Its output carries the originating goal, evidence, live alternatives, constraints and any unresolved obligation. Preserve the requested meaning of an unfamiliar or infeasible task. Availability of future tools is outside the semantic evaluator's inputs.

| Stage | Question the stage answers | Evidence for an incomplete result |
| --- | --- | --- |
| Semantics | What is being requested, about whom or what, and under which stated or inferred conditions? | A source occurrence, competing interpretations, an outstanding participant or qualifier, or an uninterpreted source span. |
| Planning and refinement | Which method or sequence could establish the requested outcome? | An unmet precondition or an unsupported capability described by its desired effect and required ports. |
| Lowering | Can the chosen steps be wired into valid calls with satisfiable dependencies? | A specific unbound port, incompatible type, or unmet ordering constraint. |
| Execution | What was observed after the ready steps ran? | The invocation receipt, failed postcondition or suspended dependency. |
| Realization | What can be said faithfully about these outcomes? | The affected goal and content that remains unsupported or unresolved. |

These are acceptance contracts. The implemented read-only planning diagnostic covers the narrower case of a missing predicate consumer. A semantic goal with open roles can already be a faithful semantic result. Count partial interpretation, missing capabilities and failed execution separately. Evaluate tool-catalog changes at the planning boundary while holding the semantic goal fixed. Evaluate interpretation with independent changes to wording, memory evidence and applicable interpretive preferences.

### One operating method for the semantic library

The normal dialogue entry point should use one coherent interpretation strategy. Maintain comparison settings only where an archived experiment needs a reproducible baseline. Adding an operation, a relation declaration or a constraint should ordinarily extend the shared strategy.

The semantic handoff is an evidence-backed space of options. For every supported open role, publish its owner and the candidates licensed by the current utterance and prior circuits. A lexical or indexed semantic match can propose a candidate. A retrieved edge can support a relationship. A witnessed hard conflict can exclude an option for this role. A missing edge in an incomplete knowledge store leaves an option open. A selected assumption retains the alternatives and its justification. Planning owns commitments, subgoals and decisions about further search.

A stage resource is relevant through an explicit dependency. Admit a fact if it proposes a value for an open slot, evaluates an applicable constraint, or justifies a surviving or excluded alternative. Keep accessible catalog data and old conversation circuits addressable. Reuse a lookup within a stable snapshot, and expose uncertainty when the available data or operating budget is exhausted. A strategy must demonstrate this behavior on the normal library path before it is described as operational.

#### Selecting relevant evidence with exact indexes and BM25

Keep selection deterministic. Start with the open port, its owning goal or clause, expected type, scope and active constraints. Follow exact references, typed session members and indexed graph relations first. For an unresolved lexical match, use SQLite FTS5/BM25 to shortlist names, aliases or descriptions of eligible relation and rule families. Fetch the corresponding SOP wires and check their types, ownership and preconditions before they can influence a rewrite. Preserve the mandatory constraints and directly referenced witnesses across lexical ranking.

The existing offline benchmark measures English-to-capability retrieval. On its 35 single-operation requests BM25 placed the expected operation in the first three on 31. On 12 of the 14 controls it selected a candidate, which makes a separate applicability check essential. A semantic evidence selector has a different target. Before enabling BM25 on that path, measure retrieval of independently verified witnesses within the first *k* candidates, new valid bindings, incorrect bindings, candidates examined and p95 latency. Split by conversation and paraphrase family. Report cases where no candidate could satisfy the port. This design uses the existing symbolic evidence checks and needs no model training. [Capability retrieval experiment](docs/evaluation.md#retrieving-candidate-capabilities)

#### Relational intuition index: weak types and holographic signatures

Treat a weak or "metaphorical" type as a source-scoped, defeasible profile of relational roles, not a new `IsA` assertion. A profile may group entities that occur in similar subject or object positions, have similar outgoing predicate shapes, or participate in similar multi-edge motifs even when the ontology has no shared class. Keep direction and role in each feature: `subject/predicate/object-kind` and `object/predicate/subject-kind` are different observations. A shared topic word or embedding proximity alone establishes neither role equivalence nor a fact.

Build an optional read-only retrieval view from the existing SOP-backed graph: entity → observed role signature → nearest profiles or entities → typed lookup hypotheses. Each proposal cites its source release, supporting observations, method, score, and current goal or missing premise. The view never writes a new factual edge into the knowledge base. The stage fetches candidate source wires and tests scope, schema, constraints, and provenance before a candidate can affect rewriting. Its absence leaves the symbolic path functional.

Compare three indexes on the same frozen held-out questions: (1) sparse relation-role counts, (2) deterministic vector-symbolic binding and bundling of those roles, and (3) a small learned embedding if the first two leave a measured retrieval gap. Vector-symbolic or holographic representation can preserve compositional role structure in a fixed-width vector and shortlist analogical candidates cheaply. It is an index, not an implicit proof system. See [Kanerva's introduction to hyperdimensional computing](https://redwood.berkeley.edu/wp-content/uploads/2020/08/kanerva09-hyperdimensional.pdf) and [Plate's analogical retrieval experiment](https://proceedings.neurips.cc/paper_files/paper/1993/file/edfbe1afcf9246bb0d40eb4d8027d90f-Paper.pdf).

Evaluate Hit@k and recall of verified witnesses, precision after symbolic checking, abstention, false candidates, source leakage, hub/frequency bias, index size, build cost, and p95 lookup latency. Hide target edges and whole relation families in separate panels; split source entities before profile construction. Compare to exact graph lookup and a frequency baseline. A gain on held-out evidence retrieval is grounds to test the view in one stage; it is not evidence of improved answer quality until the full circuit chain demonstrates it. Log which retrieved candidates enabled a rule and which were rejected, so the implicit index remains explainable at its symbolic boundary.

An SOP preference may select a strict or exploratory use of this index. Strict use prioritizes which source assertions or rules to inspect; a resemblance never itself satisfies a factual premise. Exploratory use may publish an explicitly tentative analogy or suggested search question, preserving support, counterevidence and uncertainty through A2–A7. Its wording must come from SOP CNL templates and must not turn resemblance into identity. Compare both settings on useful coverage, false claims after verification, clarification frequency, response plausibility and latency before choosing any demo default. A "walks and quacks like a duck" inference is a graded hypothesis whose supporting observations are inspectable, not an asserted `IsA` edge.

#### Strict and metaphorical operating modes

Keep the requested goal separate from the evidence standard used to answer it. A strict factual answer needs a cited assertion, verified computation, or executed result. A metaphorical mode may additionally use a clearly marked fictional construction, tentative analogy, or search hypothesis when an exact answer is unavailable. It must leave the original factual obligation open. A poetic response can satisfy an open creative request, but it cannot silently satisfy a question about a real fact. Neither mode should replace an available verified answer with decorative prose.

The mode is a scoped SOP preference, not a JavaScript branch or a new truth value on `kb.edge`. Each tentative item needs a typed owner goal, origin, supporting observations or declared creative inputs, uncertainty kind, and a status that downstream stages preserve. A2 may propose relevant candidates; A3 represents the outstanding goal and competing readings; A4 builds alternative methods or bounded creative paths; A5–A6 execute only admitted steps; A7 chooses SOP CNL forms that name the epistemic status. A candidate that lacks a required owner or loses its status must stop at the boundary. A late factual witness can replace a hypothesis without rewriting historical evidence.

Extend the modes by *wire family*, with separate gates and measurements, rather than by adding phrases to one reply template:

| Situation | Strict behavior | Additional metaphorical behavior | Required boundary check |
| --- | --- | --- | --- |
| Missing factual value | Keep the question open and state the verified gap | Offer a labeled relation-based hypothesis or a concrete verification lead | No candidate becomes a factual edge or answer value without independent evidence. |
| Creative composition | Use declared inputs and executable composition methods | Permit bounded fictional scene, voice or imagery construction | Mark invented content and retain requested form, audience and length constraints. |
| Ambiguous reference or analogy | Keep alternatives with their original owners | Suggest one explicitly conditional reading or comparison | Preserve alternatives, conflicts and the unresolved original scope. |
| Contradiction or failed method | Report the witnessed conflict or failed precondition | Offer a conditional repair path or question that would discriminate alternatives | Never erase the blocker or claim the repair ran. |
| Clarification | Ask only after relevant symbolic search leaves no admissible progress | Use a tentative continuation before asking when its assumptions are visible | A clarification must cite the precise open port and attempted evidence. |

The first realization experiment covers supplied creative ingredients, supplied analogies and supplied verification destinations. It does not create those ingredients, execute a creative plan, or choose a live conversation mode. The current A2 relation hints and class profiles are advisory evidence with measured false-candidate rates; promoting them requires a typed A3–A7 path. Test every new family with data-only SOP substitutions, masked evidence, conflicting evidence, source custody, stage-local plausibility, and latency. Report grounded correctness and useful tentative coverage separately.

The current A4 creative grammar covers 41 of 201 eligible artifact preparations on the frozen 1,838-turn replay. A circuit-level audit of the 160 unsupported preparations identifies 48 plausible creative candidates: verse or song, joke or riddle, dialogue or narrative, and explicitly expressive documents. The other 112 call for functional evidence, source-dependent transformation, upstream attachment repair, or an open reading. Extend the shared grammar by typed, SOP-licensed form and qualifier families; do not classify every `post` or `script` as fiction from its head alone. [A4 candidate replay](libs/planning/eval/native-creative-planning/README.md) · [Unsupported-form audit](libs/planning/eval/native-creative-planning/unsupported-forms.md)

### Circuit size and goal continuity

Use one logical working circuit after the conversation boundary. Every stage reads the portion admitted by its schema and returns the rewritten state. The working set may grow when planning discovers another goal, interpretation, fact, method or dependency. It may shrink when a hypothesis is defeated, work is consumed or an intermediate result is no longer reachable. Shared catalogs, historical source circuits and indexed facts may reside outside the active set. Any item they supply to a decision needs a typed witness with a resolvable identity.

There is no target wire count for a correct interpretation. Distinguish active operands, the cumulative circuit, returned public wires and archived evidence when measuring size. Set operational limits on waves, firings, retrieval or memory from measured workloads. Exhaustion should leave an inspectable unresolved obligation. Silently truncating a goal, constraint or the evidence supporting a live assumption would invalidate the transition.

Semantics owns the inventory of expressed goals and the evidence for alternative readings. Planning owns their operational refinements and the inventory of executable subgoals. A request with two independent questions can yield two sibling goals; a request that uses the first answer in the second needs a dependency. Preserve each goal's source, applicable constraints and disposition through refinement, tool calls and answer composition. A finished first branch may coexist with a blocked second branch. Tests must distinguish partial completion from total success. This is a planning acceptance requirement. The existence of individual goal and plan fixtures does not establish general multi-goal coverage.

The current lookup refiner illustrates the remaining gap. Its `refine.dominates` rule already compares two methods within their owning goal, using an explicit SOP preference. Its later `refine.select` rule requires that no other goal be present. Before lifting that restriction, independently test two sibling goals, a second goal that consumes the first result, and an unsupported sibling. Each branch needs its own argument bindings and completion evidence. [Lookup refinement rules](knowledge/stages/plan-refinement/rules.sop) · [Goal-to-tool contract and acceptance interventions](docs/circuit-transformations.md#from-an-open-goal-to-tool-arguments)

### Review sequence for a rewrite strategy

1. Freeze inputs and their provenance before tuning. Keep normal requests, ambiguity, missing evidence, changed context and scope conflicts distinguishable in the report.
2. Run the candidate and reference on the same inputs. Check wire and slot schemas, reference closure, exact source spans, identity of the owning request and referent, declared polarity or direction, preservation of independent constraints, and abstention under a conflicting binding wherever those properties apply. A success requires observable evidence for each applicable property. Report missing evidence and unscored cases separately.
3. Turn recurring semantic mistakes into executable checks when a stable discriminator exists. Rerun the entire affected family and at least one independent family. Keep the held-out comparison distinct from development cases.
4. Sample varied surviving circuits into one blinded packet per review batch. Include context, request, actual output and the evidence needed to inspect it. Record a separate judgment and reason for each item. Reuse a judgment only when its input, output, strategy and rubric match. Keep the number of passing but unreviewed circuits visible.
5. Record library readiness separately from demo readiness. Review interacting boundaries individually before enabling a new combination in the demo.

## Implemented baseline and remaining cutover

The Node kernel, native semantics and execution operations, realization, knowledge providers, and session-frame export now live under `libs/`. Compatibility exports preserve existing entry points. Planning and lowering own declared SOP stages; their reference implementation is the shared Node rewriting kernel, not a newly implemented HTN planner. `libs/completion` contains retrieval and identity primitives but owns no installed completion stage. The composition adapter remains `src/runtime/program.mjs`.

Strategies share the installed input/output type signatures. A strategy can replace its owned SOP rule, context, or binding worlds, or supply a trusted scheduler whose patches must pass structural replay and schema checks. A genuine opt-in planning example chooses a different declared method for the same capital goal. The default remains the Node reference: one alternative example is insufficient evidence to select a new global default. Per-turn traces identify both the library and configured strategy; the catalog fingerprint identifies SOP assets, not the JavaScript implementation.

At library extraction there were 2,274 Markdown cases across all twelve installed boundaries, with at least 100 at each. Their Context, Request, and Result sections contain SOP circuits. Cases support multiple exact or partial-pattern variants; opt-in required/forbidden constraints can admit outputs outside the listed examples. Of these cases, 736 expect an empty public output and are controls rather than successful task coverage. Three linked benchmark scenarios also execute as real chains, carrying actual outputs rather than injecting intermediate expected results.

At extraction the comparable saved-syntax replay retained 46 complete paths out of 1,368 turns, with no public outcome or response changes after extraction. The repository suite then passed 499 tests; reusing compiled stage contexts reduced the observed local full-suite time from about 275 to 44 seconds. General abductive completion, durable revisable conversation memory, recursive cross-capability planning, and evidence-based strategy selection remain to be implemented. An all-green fixture suite does not establish those capabilities. [Installed phases](docs/rewrite-phases.md) · [Case format and runner](libs/evaluation/README.md)

The next increment installed named SQLite conversation history, indexed by session, turn and wire type. Delayed references can recover an eligible earlier focus or artifact across a neutral turn. A newer boundary excludes earlier frames. Joint binding and preference revision across events remain open.

## Decision: one repository, independently testable libraries

Develop the libraries inside `sop-to-action` first. Use explicit package boundaries and versioned contracts, without introducing multiple Git repositories while the intermediate representations are still changing. Later extraction is possible only after a package has a complete dependency manifest and an independent test command.

The external `soplang-nlu` repository retains ownership of the syntax schema and NL formalization. This plan does not authorize changes there or in any other sibling repository.

This is the sole refactoring plan. It consolidates the reviewed Carbon proposal and the library architecture design; their superseded standalone documents and old task instructions have been removed. The reviewed Carbon source had SHA-256 `d867b0d96ba1c32ca9daf05ee4045dc36f6416a03ce24ee8f9ff1d337ff175fa`. Its ticket identifiers below preserve the review decisions, not a second backlog or an implementation claim.

## Review of Carbon

| Carbon proposal | Decision and required correction |
| --- | --- |
| Preserve partial goals, holes, constraints, and residuals (`C-01`, `C-02`) | Accept. Unknown material must remain represented. A benign classification needs a rule and evidence; an unknown clause cannot become benign merely to obtain a plan. |
| Generic ordered roles instead of unary/binary handlers (`C-03`, `C-18`) | Accept and move to the foundation phase. Generic arity must be exercised beyond two operands. Source parsing and planning are separate coverage questions. |
| Shared reply arbitration (`C-04`) | Accept. Select or compose a response covering the active goals. Do not discard one requested answer because another goal produced a higher-tier candidate. One final response may contain several verified parts. |
| Persistent memory and QUD (`C-05`–`C-07`) | Accept. Use persistent events plus a revisable active view, not monotonically true active facts. Corrections, supersession, retractable assumptions, and scope changes are essential. A cache bound must not silently define the lifetime of meaning. |
| Contextual completion (`C-08`) | Accept the mechanism, replace the immediate tie-to-clarification rule. Search, compare joint hypotheses, use reasonable defaults, and consider conditional or partial answers before asking. |
| Multiple NLU candidates (`C-09`) | Accept as a bounded input capability. Evaluate candidates in isolated branches. More filled slots or fewer residuals alone do not prove a better interpretation; negation, qualifiers, and source ownership remain decisive. |
| Tolerant retrieval and ontology bridges (`C-10`, `C-11`) | Accept as candidate generation. A fuzzy hit, similar text, or nearby hypernym is not an identity proof. A source interval such as `(37–68)` needs a semantic extraction rule before either number becomes a death date. |
| Qualified partial answers (`C-12`) | Accept useful partial answers; reject automatic downgrading of semantic qualifiers. A present-day capital is not the answer to a historical-capital question. It may be a separate, explicitly scoped helpful fact, while the original question remains unresolved. |
| Blocker-driven repair (`C-13`) | Accept as explicit SOP transitions. Distinguish scheduler deadlock, missing knowledge, ambiguous binding, and method failure. Retry only where the repair changes a relevant premise; do not repeat effects without a declared execution contract. |
| Constant-time proof envelopes (`C-14`) | Do not accept the stated guarantee. Freezing a primitive's input snapshot and recording a receipt do not establish semantic correctness of all later translations. Consider dependency-aware validation caches after the trust boundary and invalidation rules are defined. |
| Targeted clarification (`C-15`) | Keep as the final option. Do not optimize for replacing unsupported replies with questions. Missing capability is not an argument the user can supply. |
| Introspection, social acts, CNL variation (`C-16`, `C-17`) | Accept as ordinary declared goals and methods. Catalog claims must reflect installed capabilities. Wording variety is secondary to relevance and fulfillment. Zero repeated strings is not a correctness criterion. |
| Failure mining and induction (`C-19`) | Accept. A mined cluster identifies an opportunity, not an automatically sound rule. Preserve untouched family holdouts and counterexamples before promotion. |

Carbon correctly identifies narrow goal families, discarded alternatives, fragile response selection, and session-state loss. Its proposed percentages for rule compression, speed, and answer improvement are targets requiring measurements. They are not guarantees derivable from the architecture.

## Common semantic contract

All stages exchange SOP circuits. The following names describe the proposed contract; their final schemas must be designed and validated before implementation.

| Concept | Required meaning |
| --- | --- |
| Goal / application | Requested operation, ordered input and output roles, initiating act, scope, and outstanding obligations. Operation and role definitions are SOP catalog references, not a permanently closed host-language enum of tasks. |
| Binding / hole | A value bound to a role, or a typed variable with constraints. Bindings retain source evidence and whether they were explicit, inferred, assumed, retrieved, or defaulted. |
| Constraint | Predicate, arguments, scope, origin, strength, and current satisfaction. Meaning, execution, and presentation constraints are distinguished independently of strength. |
| Residual | Original material that has not yet received an interpretation, including exact occurrences and possible owners. It stays available for later reasoning. |
| Hypothesis | A coherent branch of bindings and assumptions. Mutually incompatible branches do not share an active fact namespace. |
| Method / capability | Preconditions, typed ports, effects, subgoal network or primitive operation, supported observations, and declared resource costs. |
| Assumption / justification | The selected premise, its evidence and alternatives, the decision policy, and the conclusions depending on it. It can be revised. |
| Outcome / blocker | Best available result circuit, unresolved obligations, and a typed explanation of limits or failure. An empty circuit is not a complete diagnostic. |

Keep actual facts, user assertions, defeasible assumptions, and constructed fictional content distinct. This permits creative composition without presenting invented events as verified encyclopedia facts. Source fidelity is mandatory where the task requires preservation; it is not a universal prohibition on creating requested content.

Explicit current bindings take precedence within their scope. A newer applicable explicit preference supersedes an older conflicting preference. That is a rule about scoped updates, not a blanket claim that the most recent factual statement is always true.

## General completion and revision loop

1. Preserve the current interpretations, known bindings, residuals, and requirements.
2. Generate typed candidates from the current turn, active discourse, prior artifacts and entities, user facts, longer-term memory, knowledge, and declared defaults.
3. Check joint compatibility: entity identity, role type, time, units, ownership, scope, and all mandatory constraints. A set of independently attractive bindings may still be inconsistent together.
4. Rank remaining hypotheses with SOP policies using evidence quality, discourse relevance, recency where applicable, explanatory coverage, and assumption cost. During planning, method feasibility also informs method selection. Raw scores are not probabilities unless calibrated.
5. Pursue the best admissible hypothesis or a bounded set of alternatives. Record assumptions and preserve enough alternatives to revise the decision.
6. Plan and execute supported work. A failed lookup can expand retrieval or revise a binding; it must not silently change the requested relation.
7. On new evidence or preference updates, invalidate dependent assumptions and recompute affected conclusions. Unrelated turns do not erase active tasks.
8. If the exact task remains incomplete, consider an explicitly scoped partial or conditional answer. Never present an approximation as satisfying a different, unresolved requirement.
9. Ask a focused clarification only when relevant search has yielded no admissible interpretation, an essential contradiction remains unresolved, or no reasonable assumption or conditional answer can support progress.

Clarification eligibility has its own circuit evidence: the unresolved role or contradiction, attempted sources, remaining candidates, and exhausted search policy. Reaching a time or search budget does not prove that no candidate exists. A budget-limited outcome keeps the best partial state.

The same loop applies to entity interpretation, missing arguments, method selection, plan refinement, execution repair, and response construction. The stage supplies different typed operations and legality conditions, not a different ad hoc controller for each task family.

## Library boundaries and candidate strategies

Every library has one reference strategy first and at least one genuine alternative to test behind the same contract. The table names proposed strategies, not implemented packages. A legacy adapter may provide a comparison baseline but must be labeled as such.

| Proposed library | Input → output | Reference strategy | Alternative strategy |
| --- | --- | --- | --- |
| `libs/semantics` | Syntax candidates and source evidence → partial semantic hypotheses, roles, constraints, acts, residuals | Compositional SOP frame projection | Packed candidate interpretation retaining alternative role attachments |
| `libs/completion` | Partial hypotheses plus visible context → ranked jointly consistent bindings and explicit assumptions | Best-first symbolic abduction | Bounded beam abduction with retrieval-assisted ranking |
| `libs/planning` | Goals, bindings, constraints, method catalog → abstract and progressively refined plan candidates | HTN-style recursive decomposition | Backward goal-directed method synthesis with constraint propagation |
| `libs/lowering` | Selected primitive plan and capability signatures → executable tool circuit | Worklist dialect conversion with legality checks | The same contract exercised through a Maude-backed rewrite experiment |
| `libs/execution` | Legal invocation circuit → results, effects, receipts, and repair requests | Deterministic topological execution | Incremental scheduling with declared independence and effect ordering |
| `libs/realization` | Results, remaining goals, assumptions, and discourse → response act and CNL circuit, then text | SOP template composition | SOP sentence aggregation and context-sensitive equivalent-template selection |

Shared libraries are `libs/kernel`, `libs/memory`, `libs/knowledge`, and `libs/evaluation`.

- **Kernel:** typed graph operations, matching/unification, ordered collection, rewrite patches, schema validation, provenance, budgets, and dependency tracking. The existing Node kernel is the starting point. Domain decisions remain in SOP.
- **Memory:** append-only conversation events and a revisable active view; stable identity, scoped preferences, task state, artifact versions, assumptions, and dependency-based invalidation. Memory and SQLite are interchangeable storage providers under the same semantic tests.
- **Knowledge:** indexed candidate retrieval and evidence access. Exact, alias, graph-relation and lexical lookups expose their match kinds. The owning stage checks the evidence for each proposed binding.
- **Evaluation:** case loading, isolated contexts, graph assertions, replay, metamorphic transformations, sampling, scoring, timing, and strategy comparison. No per-example production dispatch or LLM judge is required.

Strategies cannot import another stage's implementation. They receive versioned circuits, catalogs, and provider interfaces. Tool implementations perform the general semantics of declared primitives. The orchestrator schedules the stages and isolates hypotheses; it contains no intent-specific branches.

Keep authored schemas under the canonical `knowledge/schema/` tree, and SOP rules, preferences, methods, and CNL under the knowledge catalog. Each library declares the exact assets it owns or depends on in a manifest. Do not create duplicate schema copies. A later distributable package must bundle its declared asset closure reproducibly.

The six principal libraries do not require reducing the runtime immediately from twelve trace stages to six. Analysis, validation, refinement, and export remain explicit subpasses where they provide an independently testable boundary.

## Strategy and execution protocol

The proposed pure transform entry point is:

```text
interpret(currentSyntax, priorMessageCircuits, resources) -> conversationCircuit
rewrite(conversationCircuit, resources, budget) -> nextCircuit
  -> outputCircuit
```

`outputCircuit` includes a typed stage outcome, candidate hypotheses, justifications, residuals, dependency reads, and relevant cost observations. All business-relevant choices are represented in SOP. A host-language wrapper may carry timings and serialization metadata but may not hide selected bindings or decisions in opaque objects.

Pure stages cannot invoke external effects. Lowering creates tool activations; execution alone performs declared effects. A repair requesting new retrieval or computation becomes a circuit transition through the same protocol.

Outcomes distinguish `progress`, `complete`, `needs_evidence`, `ambiguous`, `contradicted`, `capability_gap`, `budget_exhausted`, and `failed`. These are machine outcomes, not instructions to ask the user. Completeness is defined by the stage's actual obligations. Well-formed unsupported output passes schema validity and still fails task-coverage scoring.

Candidate NLU branches use isolated namespaces and snapshots. A cheaper executable interpretation cannot win by dropping an explicit qualifier. Equal-rank candidates trigger further reasoning or an explicit assumption policy, not an automatic question. Conditional answers can cover several plausible interpretations without merging them into one asserted world.

Equivalence saturation is an optional optimizer for proven equivalent pure circuits. Competing meanings, contradictory memories, and alternative user intentions remain distinct hypotheses. Expert iteration can later learn proposal/ranking policies from verified traces; it is not part of the initial correctness claim.

The earlier theories have concrete responsibilities in this design: DisCoCirc motivates occurrence/entity/event continuity in semantics and memory; MLIR-style legality governs lowering; HTN supplies recursive method decomposition; e-graphs optimize established equivalences; expert iteration can learn from independently verified search traces. Abductive reasoning supplies missing bindings and explicit assumptions. None of those responsibilities is fulfilled merely by naming a module after a theory. [Installed transformation contracts](docs/circuit-transformations.md)

## Independent input/context/expected-output cases

Each library owns cases with the same layout:

```text
libs/<library>/test/cases/<family>/<case-id>/
  case.json
  input.sop
  context.sop
  knowledge.sop
  policy.sop
  expected.sop
  forbidden.sop
```

`case.json` identifies the boundary, schema/catalog versions, family, split, seed, budget, and input asset hashes. It contains no executable recipes. Expected circuits are annotated independently of the strategy implementation.

`expected.sop` defines required output structure and role relationships. `forbidden.sop` defines disallowed claims, dropped obligations, premature actions, or unsupported identity merges. Preserve a single canonical input reference model when comparing alternatives. Multiple admissible outputs are represented as explicit alternatives with the same required observations, not as increasingly permissive substring checks.

Compare graphs modulo generated IDs and unordered declaration order, preserving ordered ports, value multiplicity, source geometry, hypotheses, and semantic dependency edges. Where the case has one exact answer, check it independently. Where intent is underdetermined, score the declared admissible hypothesis set, assumptions, and constraints; do not pretend to know the user's hidden intent.

### Concrete completion example

The following is a proposed fixture contract, not a claim that these new schemas are installed. It tests the completion boundary before retrieval or English realization.

`input.sop`:

```sop
@request frame.goal operation=$op.lookup
@relation frame.role goal=$request slot=$slot.relation value=$predicate.capital provenance=explicit
@subject frame.hole goal=$request slot=$slot.subject expected_kind=$kind.country required=true
```

Relevant `context.sop` and `knowledge.sop`:

```sop
@kind.country ontology.kind
@kind.city ontology.kind
@slot.subject capability.port expected_kind=$kind.country
@slot.relation capability.port
@op.lookup capability.operation input=$slot.subject input=$slot.relation output_kind=$kind.city
@predicate.capital knowledge.predicate domain=$kind.country range=$kind.city
@portugal knowledge.entity kind=$kind.country label="Portugal"
@uruguay knowledge.entity kind=$kind.country label="Uruguay"
@older memory.mention entity=$portugal turn=2
@topic memory.focus entity=$uruguay turn=8 active=true
@topic_policy inference.preference prefer=active_topic over=older_mention
```

Required `expected.sop`:

```sop
@binding frame.role goal=$request slot=$slot.subject value=$uruguay provenance=context evidence=$topic
@assumption inference.assumption binding=$binding policy=$topic_policy defeasible=true status=active
@resolution frame.hole_resolution hole=$subject binding=$binding assumption=$assumption
@outcome stage.outcome status=progress subject=$request
```

Required checks include no clarification, no invented capital value, and preservation of the explicitly requested capital predicate. Changing only the active topic must change the binding. Replacing the country topic with an incompatible artifact must remove that candidate. An explicit subject in the current input must override topic inference. Later correction must invalidate the assumption and its dependent plan.

The planner's separate case then receives the resolved request and a declared retrieval method. Its expected output is a bound retrieval plan, not an English answer. The lowering case receives that plan and checks its exact tool ports. The execution case supplies controlled capital evidence. The realization case receives that result and verifies the final CNL observation. This prevents an end-to-end answer from hiding an incorrect intermediate transformation.

### Required cross-family and counterfactual cases

| Case family | What the expected circuit must establish |
| --- | --- |
| Implicit artifact transformation | Resolve a missing source from a compatible delivered artifact and preserve the requested change and constraints. |
| Named computation | Complete typed operands across turns, retain partial bindings, and instantiate a variable-arity method. |
| Correction and preference replacement | New applicable explicit instructions defeat prior assumptions or preferences and invalidate dependent conclusions. |
| Ambiguous but reasonable interpretation | Rank coherent alternatives, record an assumption or construct a conditional answer before asking. |
| Fundamental contradiction | Keep distinct evidence, try scope/time/version resolution, and clarify only when that cannot settle an essential conflict. |
| Entirely new reference | Exhaust declared relevant sources without inventing a referent; retain the understood request and ask only for the missing information. |
| Missing capability | Preserve the goal, expose the unavailable method or primitive, and provide only genuinely supported work. Rephrasing is not presented as a remedy for a missing tool. |
| Creative composition | Construct content in the requested hypothetical/fictional scope without asserting it as retrieved fact. |
| Social and meta acts | Recognize discourse goals and inspect actual session or capability state without routing every nominal into encyclopedia lookup. |
| Meaning-changing qualifier | Preserve time, unit, relation, polarity, and criterion through all transformations. A partial answer does not receive exact-fulfillment credit. |

## Large suites with a fast development loop

Reuse the 1,546 existing intermediate cases as a migration baseline with a per-case ownership and contract mapping. Do not claim that copying the files supplies coverage of the new generic mechanisms. Retain the current independent panels and their original scoring views.

For each principal library, grow a target suite of at least 100 distinct semantic/structural seed cases and roughly 1,000–3,000 deterministic variations and interventions. These are planned targets, not current counts. Report seed families, distinct structures, and generated variations separately. Greater numbers of renamed examples do not establish broader understanding.

Required variation axes are context depth, omitted roles, competing candidates, rule and preference updates, source ownership, constraints, ontology type, arity, graph shape, Unicode, budget, and absent methods. Include novel operation declarations tested using the existing interpreter, without changing its host code.

Arity cases include zero-input acts, singleton tasks, several ordered operands, and generated larger networks within the declared resource bounds. Duplicated positions, missing required ports, and repeated equal values have separate checks. A valid eight-port planning circuit does not establish that the language interpreter can recognize an eight-part natural-language request.

Suggested run modes:

- **Smoke:** curated small circuits for every major mechanism, all critical negative controls, and a fixed seed. Target seconds, with measured limits on reference hardware.
- **Change-focused:** affected library families and its boundary consumers, preserving the same shared contracts.
- **Strategy comparison:** identical input/context/policy/knowledge snapshots and budgets, with per-case outcomes and cost differences.
- **Full library suite:** all seeds, variations, counterexamples, and metamorphic cases; no live NLU or external network required.
- **Composition:** connect gold intermediate circuits, then replace one gold boundary at a time with the tested implementation to localize losses.
- **Conversation:** stable regressions plus seeded rotating samples from the installed 20,000-conversation WildChat pool. A 1% sample means 200 conversations, not 200 individual turns. Report corpus overlap and open-loop replay limits.

Compile schemas and rule worlds once per strategy/catalog version, reuse immutable compiled artifacts, and reset mutable case state. Isolated memory fixtures avoid loading the full SQLite pack for each small test. Saved NLU circuits are fixtures; occasional separately recorded live runs measure changes in the reader.

No LLM judge is part of the fast correctness path. Rare subjective reviews may assess readability or plausibility, but they have separate denominators and cannot replace symbolic role, constraint, or result checks.

## Metrics and promotion gates

| Area | Measurements |
| --- | --- |
| Semantic coverage | Intended goals/acts and required roles preserved; residuals classified correctly; known misleading alternatives retained or rejected for the right reason. |
| Completion | Correct/admissible bindings, invented-reference rate, preserved constraints, assumption cost, useful inference without a question, and correct revision after new evidence. |
| Memory | Facts, artifacts, and open goals surviving unrelated turns; correct scoped replacement and retraction; absence of cross-session leakage. |
| Planning | Methods applicable, preconditions discharged, subgoals covered, native capabilities grounded, and new method declarations transferring without interpreter edits. |
| Lowering and execution | Ordered ports, source and effect custody, trace replay, correct result or domain failure, bounded repair, and no repeated unapproved effect. |
| Realization | Goal coverage, factual and numeric preservation, assumption visibility when relevant, constraint compliance, and relevance of partial answers. |
| Efficiency | Compile time separately from warm transform time, p50/p95, knowledge reads, search expansions, peak candidates, memory, and budget-limited cases. |
| Generality | Untouched family/domain transfer, new operation by SOP data, variable arity, and improvement on a rotating conversation sample. |

Do not promote a strategy merely because it reduces unsupported replies, asks more specific questions, changes template wording, or produces more nonempty circuits. Track correct clarification separately from unnecessary clarification and successful reasonable completion. Keep the original user goal as the denominator for partial fulfillment.

Promotion requires valid contracts, passing critical counterexamples, a demonstrated cross-family benefit, preserved prior verified behavior, and reproducible evidence. Changes to policy or gold receive a new version and paired reports; do not silently rewrite earlier negative expectations to improve a score.

## Implementation sequence

| Phase | Concrete deliverable | Exit condition |
| --- | --- | --- |
| 0. Freeze and map | Preserve the current runtime and local unfinished work. Map existing rules, schemas, primitives, and fixtures to the proposed libraries. Record Carbon decisions. | A reviewed dependency graph and explicit implemented/proposed inventory; no deletion of usable code before a replacement is validated. |
| 1. Contracts and harness | Canonical partial-circuit, hypothesis, constraint, outcome, and strategy contracts; generic ordered-role tests; shared input/context/expected runner. | Independent fixture replay through library adapters with no hidden production assumptions. |
| 2. Memory and completion | Persistent revisable context, candidate retrieval, joint compatibility, assumptions, preference replacement, and dependency-based revision. | The same completion mechanism works on factual reference, artifact transformation, and computational operands; clarification remains last. |
| 3. Semantic interpretation | Compositional grammar/lexical knowledge over NLU candidates, normalized acts and goals, preserved residuals. | Variation in wording or candidate attachment changes semantic evidence predictably; new lexical/frame data does not require a separate vertical compiler. |
| 4. Generic planning | Method signatures, recursive subgoals, precondition propagation, variable-arity decomposition, and explicit repair transitions. | New SOP method declarations compose existing primitives across at least three task families without host-language dispatch changes. |
| 5. Lowering, execution, realization | Independent legality checks, shared primitive contracts, typed failures and repair, response composition covering all active obligations. | Gold boundary tests and composed tests agree; no facts, qualifiers, or requested parts disappear between libraries. |
| 6. Knowledge/rule expansion | Mechanical imports into verified schemas, lexical and ontology bridges, frame/method generation with validation, failure clustering and candidate rule promotion. | An untouched family and a fresh conversation sample improve, with original evidence and costs preserved. |
| 7. Alternative strategies | Add one real alternative per principal library; experiment with Maude or equality saturation only where the contract and measurements justify it. | Paired strategies satisfy identical contracts and expose meaningful quality/cost differences. |
| 8. Cutover and cleanup | Make the new composition the default, remove superseded vertical handlers, update docs and package manifests. Consider repository extraction only now. | Default chat and all supported entry points use the documented library versions; legacy behavior is explicitly retained, migrated, or retired. |

A complete small contract-level path can be composed early to test interfaces. It does not establish generality until the libraries pass their own diverse suites. Greeting, arithmetic, or one narrative example is a smoke case, not an architecture acceptance test.

## Expanding knowledge and rules mechanically

Imported facts, lexical/frame associations, method definitions, and transformation rules remain separate kinds of SOP knowledge. A fact importer cannot silently turn a source description into an executable procedure. Each import records its source, license, version, field mapping, normalization, and validation report.

Compact rule templates use typed variables, ontology classes, property predicates, enumerated sets, numeric intervals, and port signatures. A shared property-query rule should bind a declared relation and subject; it should not generate a new rule for every country, city, or wording. Prefer lazy instantiation of applicable templates over materializing a Cartesian product of all facts and rules.

Mechanical expansion can populate lexical associations and instantiate reviewed templates from machine-readable records. Induction from input/context/output examples proposes candidate transformations. Promotion requires discriminating examples, counterexamples, intervention tests, and transfer to an untouched family. The stage applies symbolic constraints and evidence checks to every proposed candidate.

Measure newly covered semantic families and the need for interpreter changes, not imported row count alone. If each new operation needs another source recognizer, goal type, special lowerer, and response branch, the library contract has failed its generalization test.

Commit and push each validated documentation, extraction, or implementation phase. Publish exact revision identifiers, dataset/rule/schema hashes, known misses, and the state of the public HTML documentation. Do not merge unfinished local experiments into a claimed production stage.

## What this plan does not claim

The extracted reference libraries and fixture runner implement the baseline described above. The proposed partial-hypothesis schemas, generic abductive controller, recursive planner, and alternative engines are not implemented merely by this document. The existing Node rewriting kernel is reusable infrastructure; it is not proof of general semantic reasoning. Mass importing facts alone cannot supply missing lexical semantics, methods, or primitive capabilities.

The next behavioral milestone is the common partial-circuit contract and memory-backed general completion, measured independently of the extracted baseline. It is not another narrowly patched chatbot example.

## Feedback for fluency and plausibility

For new phase cases, author the request circuit, local context and independent constraints first. Evaluate batches stratified by family at every boundary. Record how often a strategy produces a usable circuit with the requested role bindings, source fidelity, contextual relevance and presentation constraints. Group failures by stage and shared violated requirement. Adjust an SOP rule, preference, template or reusable primitive for the family, then rerun the same batch and a separate transfer sample. Report both denominators.

The runner can export actual eligible outputs for a final subjective review. A reviewed example records the candidate, case and catalog digest and the review decision. It remains one plausible result when other strategies produce admissible variants. Maintain independent negative controls, which can reject an attractive but unsupported answer. Score end-to-end problem solving separately from these stage observations.
