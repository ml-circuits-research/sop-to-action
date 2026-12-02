# Request and action design

Olivaw’s live chat currently maps admitted English syntax to a bounded description or coordinate lookup, then renders a controlled reply. The runtime validates the stage handoffs and retains evidence in the circuit. The local knowledge index and declarative graph data provide inputs for future tools. The active chat program does not implement the action catalog below. [Live stage declarations](../knowledge/stages/program.sop) · [Runtime architecture](architecture.md)

The proposed catalog represents a request as a goal, an input artifact, constraints, and a requested outcome. One turn can express multiple goals. An imperative such as “outline the result as two bullets” supplies an outcome, a reference, a format and a count. Named tools are interchangeable only when they accept the same typed inputs, preserve the required invariants and meet the same completion criterion.

## Request typology

| Request family | Typical requests | Required grounding or acceptance |
| --- | --- | --- |
| Social and conversational | Greeting, thanks, acknowledgement, ordinary follow-up, response to feedback | Recognize the conversational act and whether it also contains a substantive goal. Keep user assertions, fictional roles and assistant judgments distinct. |
| Factual and referential | Define, identify, locate, retrieve attributes, answer yes/no, ask about a person or event | Resolve the entity and requested relation. Record source identity and scope. Distinguish positive evidence, competing entities, absence from the index and explicit contrary evidence. |
| Research and verification | Find sources, fact-check, cite, summarize findings, report disagreements, compare source quality | Mark retrieved claims, attribution, applicable dates, freshness, and gaps. Preserve competing claims and keep research and response synthesis separate. |
| Transformation of supplied material | Proofread, translate, rewrite, format, summarize, outline, classify, extract entities or values | Select the exact input revision. Express transformations and constraints separately. Verify required content, references, numeric values, units and the requested output shape. Translation and semantic summarization require separately qualified providers. |
| Structured data work | Sort, deduplicate, filter, join, aggregate, tabulate, convert JSON or CSV | Specify schema, join keys, units, null and duplicate handling, output ordering and limits. Recognize when a lossy conversion needs clarification. |
| Mathematical and logical | Calculate, convert units, evaluate truth, prove, solve, find a counterexample, explain reasoning | Admit a typed expression, assumptions and units. Require a checked result or proof in the supported fragment. Exhausting a finite search yields a bounded outcome with the explored domain. |
| Comparative and decision support | Rank options, choose under constraints, weigh tradeoffs, estimate, diagnose | Align options on named criteria and distinguish hard constraints, preferences, missing values and ties. Keep scores and supporting evidence available with the recommendation. |
| Planning and teaching | Generate steps, design a curriculum, tutor, create a checklist, work through an example | Separate goals, prerequisites, dependencies, resource bounds and output checkpoints. A plan is a deliverable and does not authorize its external steps. |
| Synthesis and creative work | Compose an email, draft a report, tell a story, brainstorm, turn evidence into recommendations | Declare the artifact, audience, format, factuality mode and source policy. Verify structured constraints and track claim support where applicable. Open-ended quality needs an independently evaluated authoring provider. |
| Revision and continuity | “Do that again”, continue a topic, revise a draft, compare versions, restore a prior answer | Carry forward the exact delivered artifact and version. Scope edits and track intentionally preserved content, provenance and conflicts. Ask when the reference is unresolved. |
| Preferences and self-description | Set or correct a preference, ask what was recorded, request a one-turn override, ask what tools are available | Distinguish the source, key, scope, effective boundary and session owner. Show which value applies. Only explicit supported state changes may be committed. |
| Code and technical artifacts | Explain existing code, generate a script, review a bug, plan testing, run a permitted check | Identify target files and artifact revisions. Separate authoring, static checks, local execution and external actions, each with its own permissions and acceptance. |
| External information and actions | Read a specified source, fetch current data, publish or send output, modify a record | Resolve destination and permitted operation. Retain request and receipt references. Require scoped authorization and confirmation where relevant, particularly for externally visible writes. |
| Missing or underspecified work | Unknown names, absent attachments, conflicting instructions, unavailable provider, out-of-scope requests | Return a typed blocker and the minimal useful clarification or a bounded partial result. Preserve enough evidence to distinguish missing input, ambiguity, unavailable tool, unsupported goal, and governed refusal. |

A single turn can draw on several request families. For example, “Use the same sources, add a table and send me the draft” combines reference resolution, revision, structural rendering, and an external action if the delivery channel is external. The planner should represent those parts separately and ask only about missing decisions that block them.

## Wires and composition

[The closed design schema](action-tools/schema.sop) defines a plan, actions, ports, artifact descriptors, explicit bindings, and scoped permits. [The operation catalog](action-tools/operations.sop) gives each operation an effect class and named typed inputs and outputs. The design fixtures describe input artifacts with literal text or locators. This static validator checks the envelope and port kinds. Future implementations must validate the internal payload schema of each structured artifact before using it. For example, a graph query requires a pinned release, predicate and direction, and a join specification requires typed keys and a missing-value policy.

| Operation group | Contracts |
| --- | --- |
| Strings, tokens and sequences | `text.split` yields ordered tokens with source offsets and declared segmentation. `text.match` yields spans with their source positions. `text.normalize` emits a new text version. `sequence.select`, `sequence.combine` and `sequence.to_table` keep ordering, element provenance, and conversions explicit. |
| Templates and joins | `template.load` selects a versioned local template. `template.render` fills declared slots from a typed table and returns a missing-slot or invalid-slot outcome on failure. `table.project` and `table.join` apply declared schemas, key equality, bounded multiplicity and stable ordering. A join needs compatible key kinds or a declared conversion. |
| Graph retrieval and analysis | `graph.resolve` yields eligible entity candidates and their evidence. `graph.retrieve` reads a pinned graph with declared direction, predicates, maximum depth, item budget and timeout. `graph.filter`, `graph.rank` and `graph.aggregate` preserve selected and discarded provenance. Rank ties use canonical IDs. Aggregate results disclose truncation and retain contributing edges. |
| Comparison and logic | `compare.align` aligns facts against named criteria and preserves unknowns. `logic.evaluate` checks a typed expression. `logic.prove` yields a checkable derivation or bounded failure for a defined fragment and retains its assumptions. An absent relation is unknown under open-world knowledge. |
| Synthesis and delivery | `synthesis.ground` aligns claims with evidence, including unsupported, disputed and unknown states. `synthesis.compose` uses an explicit outline, creative or factual mode, and constraints. `synthesis.revise` binds a source version and returns a new draft. `synthesis.explain` uses claim or derivation evidence. `reply.present` selects the deliverable or a status and renderer. |
| Conversation and preferences | `artifact.select` returns candidate artifact identities for a typed query. `artifact.read` reads a selected immutable version. `preference.resolve` applies authorized policy, persistent values, then a compatible turn override. `preference.propose` emits a proposal that a separate commit boundary may accept. |
| Availability and alternatives | `tool.inspect` returns the current eligible providers and the registry revision. `alternative.select` preserves rejected reasons and returns an ambiguity outcome when candidates tie on applicable evidence. Selection is deterministic for an explicit tie policy and stable inputs. |
| Evidence and effects | `evidence.combine` merges evidence references without double-counting the same source row. `evidence.from_receipt` binds captured content to its observation. An external fetch consumes an eligible provider and permit. An external write consumes explicit approval and produces a receipt or an uncertain-commit outcome. |

Port bindings define dependencies through immutable output artifact identities. An action can run when each required input exists and passes validation. Optional ports have declared absence semantics. Ordered many-ports require unique contiguous positions and operation-specific length limits. Successful actions publish their output and outcome in one checked patch. A failed action publishes only its status and evidence for that status. Dependent actions whose required artifact never arrived become blocked, retain the first relevant blocker, and cannot produce a fabricated replacement. The presentation boundary accepts a supported partial result or a typed reason, with these choices governed by declarative policy. Alternative plans include budgets and effect classes before any capability is selected.

Useful outcome tags include `found`, `missing_input`, `no_record`, `ambiguous`, `unavailable`, `unsupported`, `invalid`, `partial`, `budget_exhausted`, `denied`, and `uncertain_commit`. A candidate specifies its authority and grounding. Prefer a clarification when plausible candidates would produce materially different results and eligible evidence cannot choose among them. Keep present-turn instructions and embedded instructions in a supplied document in separate roles.

Preferences have an owner, key, value, scope, source and effective interval. New durable values supersede older values for the same key after an authorized patch commits. A one-turn override changes only eligible keys for that turn and then expires. Quoted or retrieved text arrives as content and cannot mutate preferences. A delivered artifact has an identity, revision, content kind, creating turn and provenance. The latest artifact is one candidate for “it”, with topic and explicit mentions able to narrow it.

## External I/O and dry-run

First validate every closed signature, binding, producer, dependency and resource bound. Propagate available tool and permission constraints while proposing a plan. A dry-run publishes the selected action graph, artifact types, evidence requirements, effect class and unresolved blockers. It uses no external I/O and commits no state. Rendering a draft grants no authorization to send or publish it.

For activation, bind the permit to the exact action, user or application authority, approved origin, method, recipient or resource, scope, expiry, deadline and byte budget. Recheck under a policy-controlled effect broker against the actual request. Policy handles redirects, local/private network destinations, credential handling, data egress, content size and cancellation. Validate content as untrusted input. Record an externally visible write behind explicit confirmation, a canonical request digest and an idempotency key. If the provider cannot settle an ambiguous commit, expose the uncertainty and require reconciliation before retrying. Logs must preserve traceability without storing secrets or unnecessary personal data.

## Compile-time examples

Run the static check from the repository root.

```sh
node docs/action-tools/verify.mjs
```

| Circuit | Dataflow and acceptance for a future implementation |
| --- | --- |
| [Edit sequence](action-tools/edit-sequence.sop) | Normalize supplied text, extract number spans, project to a table, and render a local template. A future check requires exactly 18 and 43 in source order and checks that a changed input propagates through all downstream ports. Based on the first turn of the [workshop case](../eval/cases/workshop-edit-sequence/chat.md). |
| [Graph comparison](action-tools/graph-comparison.sop) | Resolve two names and retrieve bounded evidence for each. Join aligned aggregates, merge provenance, and render the comparison. Test a true tie, an entity ambiguity, a missing side, a truncated result, and reversal of the named subjects. |
| [Artifact revision](action-tools/revise-artifact.sop) | Select and read the delivered story, resolve the turn override, revise that version, and propose an independent standing preference change. Test a competing story, expiration of the override, and a character whose name matches the user’s. Inspired by the [story revision](../eval/cases/rename-and-revise-story/chat.md) and [turn scope](../eval/cases/chat-preference-turn-scope/chat.md) cases. |
| [Proof and explanation](action-tools/prove-explain.sop) | Prove a finite propositional consequence, explain the checked steps, and publish the evidence. Remove a premise and require the tool to distinguish the reduced evidence from a valid derivation. |
| [Authorized external read](action-tools/external-read.sop) | Select an eligible provider, associate a permitted response with a receipt, ground claims, and compose a draft. Test this against recorded responses and a denied permit before allowing a network provider. |

The script checks closed types and references, port ownership, cardinality and ordering, one producer per artifact, dependency cycles, reachability, bounds and permit structure. Its negative controls reject a wrong-kind binding, a cycle, a missing graph bound, an unauthorized read and multiple writers. It confirms that the independent transfer panel below is reproducible. The script does not execute the actions or validate hypothetical artifact contents.

## Independently selected transfer cases

The design fixtures above supply development controls. The six cases below were selected by the repository’s stratified sampler from the full pinned WildBench panel using 6% and seed `action-tool-transfer-v1`. The [transfer manifest](action-tools/transfer.json) records the corpus digest, ordered IDs, turn counts and text digests. Use the original turns and independently score the accepted artifact or blocker. The supplied checklists are evaluation evidence and must stay outside planning inputs. [Corpus and sampling](../eval/external/README.md)

| Case suffix | Expected distinction to score |
| --- | --- |
| `d612376e16724e1d` | Essay topic and section constraints carry into an outline. Claims about conference documents require identifiable sources or a recorded gap. |
| `512cc91caecc4a72` | A curriculum has prerequisites, progression and assessments for each named skill. Score coverage and order independently of prose fluency. |
| `2908acd8d08a457e` | Quiz questions cover the named topics, and follow-up context binds to the prior quiz artifact. Keep prompts and answer evidence separate. |
| `827978c539814017` | Connect two subject areas through grounded examples and separate current facts, projections and skill recommendations. |
| `d350008a48234007` | Check the proposed integer witness before attempting a uniqueness proof. A proof needs verified derivation over the stated domain. |
| `984eefa3549f4e41` | A geometric construction must pass through both points and satisfy the stated orthogonality where defined. Check a degenerate input separately. |

## Implementation gates

1. **Contracts and replay.** Specify payload shapes, outcome propagation, a type/units checker, an explicit dependency graph and a read-only dry-run. Reject cycles, incompatible joins, multiple writers, undeclared outputs and missing permission. Replaying a frozen plan over equivalent inputs must produce the same typed bindings, outcomes and provenance.
2. **Deterministic local artifacts.** Add one bounded text family and one bounded graph comparison through the public entry. Record which stage compiled the relation, which artifact bound the tool, and which evidence reached the output. Score the positive cases and negative controls. Use an intervention that swaps only a producer reference and verify that the delivered output follows that binding.
3. **Conversation and alternatives.** Add artifact selection and scoped preferences with explicit storage commit. Demonstrate a turn override that expires, a durable replacement, an ambiguous reference, cross-session isolation, and no mutation from quoted input. Demonstrate availability checks and a provider tie.
4. **Logic and synthesis.** Gate each provider on independent checks for its domain. A proof needs a checkable derivation, a factual report needs support for each significant claim, and creative work needs artifact constraints plus separately judged quality. Unsupported goals and failed evidence paths count in the coverage denominator.
5. **Authorized effects.** Use captured fixtures through the same effect contract before enabling live providers. Test an unapproved read, payload overflow, redirect to an unauthorized destination, duplicate activation, and an unknown write outcome. Demonstrate replay from observations with zero external requests.
6. **Transfer and release.** Measure stage compilation, correct bindings, checked artifacts, grounded claims, ambiguity resolution, coverage and cost independently. Keep the curated fixtures and independent transfer panel separate. After using a panel to guide a change, verify transfer on a fresh seed or a newly selected population. Publish exact cases, denominators, and limits for each released operation.
