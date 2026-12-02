# Olivaw circuit execution and migration plan

This is the architecture decision for the refactor. It governs the default conversational runtime, its interpreters and its evaluation. The initial comparison point is runtime commit `59fa968`, with published evaluation evidence at `3735521`. Existing ensemble scores describe that implementation. The [first iteration report](circuit-execution-iteration-1.md) records the published default engine and its transfer results. Record each verified change of runtime below or in a linked iteration report, with its code revision, tests and limitations.

## Execution contract

**The circuit is the complete decision state.** A turn begins with the syntax circuits admitted from the formalizer, user input as data, and eligible persisted state with provenance. A wire type may have registered executable semantics. An execution receives the wire and its declared circuit inputs, and returns a patch. An observable change in dialogue, knowledge, plan, preferences, tool output, or realization must have a producing execution or an identified external observation. A replay uses the initial circuit, versioned programs, observations and the execution log.

The host admits input, loads versioned SOP worlds, schedules work, validates patches, performs declared external effects, persists committed state and displays the emitted answer. Domain nouns, proper names, lexical cues, utterance interpretations, task-specific priorities and alternate phrasings belong in knowledge, compilation rules, preference rules or realization data. English strings in user data and upstream facts retain their provenance. The general semantics of a numeric comparison, dependency check, graph join or text transformation may be implemented in code. A function which reads a user sentence or a hidden session variable to choose the user's goal is implementing compilation policy. Registering that function as an operation leaves the policy hidden.

### Dependency order and rewrites

1. Identify executable wires by registered type. Explicit data dependencies determine readiness. References used for provenance, selection alternatives or vocabulary do not automatically become scheduling edges.
2. Execute a ready topological frontier against one immutable circuit revision. A firing records its executable wire ID, semantic version, bound input IDs, applied translation or policy rule, and proposed additions, replacements and retractions. Independent pure firings may commute.
3. Validate the frontier and commit its changes as a revision. Newly generated work becomes eligible in the next revision. Two calls to the same capability on different inputs are separate executions. Retrying the same completed activation must preserve its result.
4. End when the required result is present or the environment determines why it cannot progress. Record a missing external input, dependency cycle, incompatible writes, unavailable provider and exhausted budget distinctly. Rescheduling identical work without any state change consumes the progress budget.
5. The environment can detect a blockage, add a diagnostic fact and enable a repair or optimization. The policy that authorizes the repair, its evidence, cost or preference, and the resulting scheduled rewrite belong to the circuit. Examples include choosing another eligible provider, requesting one missing argument, or sharing a pure computation over identical inputs. Side effects require their own effect identity and observed result. A retry after an ambiguous remote outcome must represent that uncertainty.

A stable tie-break among independent ready wires permits reproducible runs. When alternative rewrites compete for the same fact or resource, use explicit policy or record an unresolved conflict. An elapsed time limit and a maximum revision count bound bad programs. A timeout, fallback or clarification remains distinguishable from successful completion.

## Interpreters and knowledge

An interpreter declares its accepted input schema, allowed output schema, entry circuit, rule worlds, executable wire types and completion condition. A translation is itself an executable circuit. Several interpreters can share one scheduler and patch format. The following are logical boundaries. Additional intermediate schemas can be introduced when they represent a reusable distinction.

| Interpreter | Consumes | Produces | Authority |
|---|---|---|---|
| Syntax admission and grounding | The upstream syntax graph, retained alternatives where available, and explicit discourse references | Source-linked clauses, entities, roles, candidate referents and uncertainty | Syntax comes from `soplang-nlu`. Local rules describe how to interpret those wires. Report formalization defects upstream. |
| Knowledge and request compilation | Grounded roles, eligible world facts, goals, prior outcomes and effective preferences | A task or set of tasks with bound arguments, constraints and required outputs | Prefer published `sop-knowledge-worlds` schemas where applicable. Declare and document local extensions and import provenance. |
| Planning and refinement | Tasks, constraints, available capabilities and resource observations | A dependency graph of subgoals, alternative providers and tool invocations with typed inputs and outputs | Plan schemas, translation rules and refinement methods are project-owned SOP knowledge. |
| Tool execution | A ready invocation, validated arguments and concrete artifact references | Facts, artifacts, effect observations or typed failure | Code may implement a general capability. All strategy implementations use the same tool contract. |
| Realization and memory | Delivered findings, evidence, unresolved requests and style constraints | A controlled natural language (CNL) reply and an explicit next-turn state delta | Realization rules select evidence and fill typed English forms. Memory distinguishes asserted facts, fiction, delivery and uncertainty. |

The knowledge store therefore includes several kinds of material: raw facts, schemas, translation programs, capability signatures, alternatives, problem-solving rules, preferences and CNL forms. Each has its own provenance. Retrieval publishes selected source wire IDs. Importers should use pinned sources, mechanical transformations and schema validation, with no dependency on coding-agent or language-model subscriptions. English is the language for chat, knowledge and eval data. Existing bilingual documentation is supported. Work in neighboring repositories remains read-only without separate authorization.

Preference resolution must specify scope and precedence. Preserve unrelated preferences when one changes. A newer standing instruction may replace the old value for a key, and a turn instruction may override it for one reply. Quoted payloads remain data. A protected name or fictional character retains its original role. Tool outputs, stored user facts and invented content cannot silently exchange roles.

## One worked contract

Consider an English request to extract the dated sentences from supplied text and present the extracted material as bullets. Admission supplies the syntax and original payload. A translation binds two requests and the instruction that the second operates on the result of the first. Refinement resolves providers by capability. The extraction step produces artifact A. The formatting step consumes the explicit reference to A and produces artifact B. The realizer cites B in the answer. A separately stored, more recent text remains available in the circuit for other tasks.

Use this intervention to establish causation. Keep the wording, selected providers, world version and preferences constant, insert a plausible competing artifact, and switch only the formatting input from A to the competitor. The answer must change accordingly. Remove A entirely and the exact dependency must block or invoke a documented repair. Vary the entities and reverse the tool order in a different task. Verify that an unavailable reference never triggers an invisible history lookup.

This contract extends to asking for a longer explanation, correcting a name, recalling a prior request, applying a rule taught in chat, or querying a knowledge world. Each requires its own appropriate evidence and available capability. A generic artifact reference establishes dataflow. It does not by itself implement storytelling, factual verification or solving arbitrary problems. A concise CNL account of what was done, what evidence was used, or what input is missing is acceptable.

## Starting evidence and migration boundary

In the comparison runtime, the schema already declares step inputs and outputs. Policy resolution produces explicit constraint wires, and the planner attaches those wires to steps. That is a useful local precedent. The extraction, summary and rewrite tools also have concrete executable implementations. [Blackboard schema](../../schemas/w.s2a.blackboard.schema.sop) · [Planning rules](../../knowledge/rules/plan/refinement.sop)

A counterexample was visible with two static tool circuits. Changing only `session.lastArtifact` changed the result of both rewrite and summarize. Public chat could compute a summary finding and then deliver a generic clarification. A story-revision step could show its requested length and chosen operation while its input and output references remained empty. Several operations choose discourse or produce English sentences in JavaScript. The old host also updates session preferences and conversational state after strategy execution. These are distinct gaps in compilation, execution, delivery and persistence. [Comparison text tools](https://github.com/ml-circuits-research/sop-to-action/blob/59fa968/src/rewriters/text-tools.mjs) · [Comparison host](https://github.com/ml-circuits-research/sop-to-action/blob/59fa968/src/index.mjs) · [Comparison utility and dialogue logic](https://github.com/ml-circuits-research/sop-to-action/blob/59fa968/src/rewriters/utility-solvers.mjs)

Start with one deterministic topological scheduler. Keep legacy strategies explicitly identified for behavioral comparison while capabilities migrate. Normal execution of a circuit-only mode must never delegate a difficult turn to the ensemble. Retain an additional strategy only after it demonstrates a useful general scheduling or search policy on the same graph, schemas and capabilities. A different repertoire of canned answers does not constitute an execution strategy.

## Implementation sequence and acceptance

| Stage | Deliverable | Evidence required to close |
|---|---|---|
| 0. Evaluation baseline | Ship pinned corpora, isolated sessions, a repeatable random sample and the historical regression matrix. | Verify counts and checksums, save seeds and transcripts, and disclose measured coverage. Completed for the comparison runtime. [External eval](../../eval/external/README.md) |
| 1. Reference execution | One executable-wire registry, topological frontier, checked patches, source trace and replay. Stage entry and translation rules are SOP data. | Recover the final graph from recorded revisions. Independent orderings preserve a pure result. Check missing reference, cycle, conflicting producers, non-progress and budget. |
| 2. First vertical path | Run real syntax through planning and refinement to two explicit tool invocations, a delivered artifact and CNL. Reuse a previous artifact via a typed turn-to-turn reference. | Demonstrate two distinct task families, a linked two-tool request, and the intervention above through the normal chat entry. Show the real phase, source rules and wire changes in `/debug`. |
| 3. Environment and external effects | Publish observations and execute declared recovery programs. Add at most one external effect to the proof. | A repairable missing producer and a genuinely unrepairable case yield distinct traces. Demonstrate bounded retries, effect identity, and replay using a recorded observation. |
| 4. Knowledge, context and preferences | Migrate fact retrieval, learned facts and problem-solving rules, preference replacement and scope. Add traces for upstream ambiguity and missing knowledge. | Change a world, a preference, a referent or an eligible rule independently. The corresponding graph and reply change at the documented boundary. Verify source citation and cross-session isolation. |
| 5. Migrate and retire | Inventory remaining hidden host decisions. Replace each with a general semantic primitive or a SOP translation. Measure capability and latency changes before changing the supported default. | Publish the default's own results and unsupported capabilities. Remove each legacy path when its responsibilities have a verified circuit implementation or are explicitly retired. |
| 6. New providers and schedules | Add reusable tools, problem-solving methods or alternative search policies via capability contracts. | A fresh rule or provider works on held-out requests without editing the scheduler. Run the same reference tasks on overlapping programs with the same semantics. |

Stages 1–2 and one pure recovery control are the first iteration. Search, a broad historical knowledge migration and fluent creative generation are outside its acceptance test. Report every incomplete gate explicitly. A switched default with reduced coverage must say so in chat help, documentation and eval reports.

## Evaluation without a routine LLM judge

Track three families independently. The table specifies the denominator so a low-coverage result can be interpreted.

| Question | Measures and controls |
|---|---|
| Did the runtime execute its graph? | Replay equivalence per traced turn, ready-input violations per firing, validated patches per proposed patch, attributable outputs per produced artifact, blocked transitions by cause, repairs attempted/completed, non-progress revisions and execution time. Include error and unsupported turns. |
| Did it perform and deliver the requested task? | Checks from independently specified goals, artifacts and source facts. Count answers backed by the requested artifact, unfounded add-ons, compliance with explicitly scoped instructions, context carryover after a subject change, and recovery after a bad referent. Use paired interventions: parser candidates, fact present/absent, correct/wrong artifact, suitable/unsuitable provider, latest/overridden preference. A perfect internal trace can still implement the wrong task. |
| Does the chat communicate well? | Use deterministic reply shape, fluency, topical coherence, repetition and abstention as partial observations. Compare against source checklists where applicable. Blind Luna reviews are optional for occasional semantic calibration. Sample a random control and a disagreement for a small review, retain the selection reason and show the number judged. Never extrapolate two reviews to the full corpus. |

The fast regression set contains known bugs and their controls. WildChat provides rotating 1% or 10% samples of short real user conversations. WildBench provides independent English prompts and terminal-turn criteria. Forced replay can refer to an earlier original assistant answer Olivaw never gave. Report those cases as context-dependent. Independently track answer validation coverage, the pass rate among scored requirements and the number of turns with no measurable requirement. Keep these corpora out of retrieval and runtime policy. Use paired seeds for comparisons and an unseen seed to assess transfer. [Sampling and limitations](../../eval/external/README.md) · [WildChat baseline](../../eval/external/wildchat-1m.last-run.md) · [WildBench baseline](../../eval/external/wildbench-100.last-run.md)

## Current evidence

The [follow-up implementation report](circuit-execution-generality.md) records the ordered-plan compiler, declarative reply publication, pinned source expansion and independent coverage controls.

## Technology choice

Use the existing SOP parser, serializer and schema validator as the boundary. A small in-process Node.js reference executor is the initial choice. It fits the existing tool adapters, can expose real patches in the CLI, and keeps deterministic tests and debugging local. Use SQLite for indexed observations, catalogs or persistence where needed. Query results that influence execution re-enter the circuit as attributable data.

Keep Maude as an optional independent semantic check. A hand-encoded three-step artifact fixture admits both permissible first-completion orders and reaches one terminal store. Exhaustive search on this fixture explored 15 states. The searches for a wrong-target input and a bypassed predecessor found no counterexample. This validates the fixture alone. A production Maude substrate would require a tested SOP encoding, strategy correspondence, effect handling, portable distribution and measured latency. Compare generated traces on the same programs before choosing it as a backend. [Reproducible fixture](../../test/fixtures/maude/README.md) · [Maude documentation](https://maude.cs.illinois.edu/manual.pdf)

Architecture decisions and the verified status belong here and in linked iteration evidence. Keep `asta_review.md` for reproducible open issues with closure tests. Sol agents implement scoped changes, and Luna agents provide the occasional blind review. Publish and push each completed stage separately inside `sop-to-action`.
