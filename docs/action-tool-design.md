# Request and action design

Olivaw’s live chat maps admitted English to bounded description or coordinate lookups and renders a controlled reply. A bare comparison can join the two requested descriptions. Explicit country and birthplace criteria now use one-hop lookup and object-identity comparison. Multi-hop composition and aggregation remain design targets. The catalog and circuits here are proposals checked by a standalone static validator. [Live chat stages](https://github.com/ml-circuits-research/sop-to-action/blob/main/knowledge/stages/program.sop) · [Runtime architecture](architecture.md)

A request identifies a goal, its inputs, constraints, and the outcome to verify. One turn can contain several goals. “Use the same sources, add a table, and send the draft” requires resolving sources, revising the draft, formatting it, and authorizing any external delivery.

## Request typology

| Request family | Typical requests | Required grounding or acceptance |
| --- | --- | --- |
| Social and conversational | Greet, thank, acknowledge, follow up, respond to feedback | Identify the conversational act and any substantive goal. Keep user assertions, fictional roles and assistant judgments distinct. |
| Factual and referential | Define, identify, locate, retrieve attributes, answer yes/no | Resolve the entity and relation. Record source and scope. Distinguish supporting evidence, competing entities, missing records, and contradictory evidence. |
| Research and verification | Find sources, fact-check, cite, compare source quality | Track attribution, relevant dates, freshness, gaps, and disagreements. Preserve research evidence through synthesis. |
| Transformation of supplied material | Proofread, translate, rewrite, format, summarize, outline, classify, extract entities or values | Pin the input revision. Declare edits and constraints separately. Verify content, references, numbers, units, and output shape. Qualify translation and semantic summarization providers separately. |
| Structured data work | Sort, deduplicate, filter, join, aggregate, tabulate, convert JSON or CSV | Specify schema, keys, units, nulls, duplicates, order, and limits. Clarify material losses in conversion. |
| Mathematical and logical | Calculate, convert units, evaluate truth, prove, solve, find a counterexample, explain reasoning | Type expressions, assumptions, and units. Check results or proofs in the supported fragment. Report the explored domain when a finite search is exhausted. |
| Comparative and decision support | Rank options, choose under constraints, weigh tradeoffs, estimate, diagnose | Align named criteria. Track hard constraints, preferences, unknowns, ties, scores, and supporting evidence. |
| Planning and teaching | Generate steps, design a curriculum, tutor, create a checklist, work through an example | Record goals, prerequisites, dependencies, budgets, and checkpoints. Authorize external steps separately. |
| Synthesis and creative work | Compose an email, draft a report, tell a story, brainstorm, turn evidence into recommendations | Declare artifact, audience, format, factuality mode, and source policy. Check constraints and claim support. Evaluate open-ended quality independently. |
| Revision and continuity | “Do that again”, continue a topic, revise a draft, compare versions, restore a prior answer | Bind the delivered revision. Scope edits and track preserved content, provenance, and conflicts. Clarify unresolved references. |
| Preferences and self-description | Set or correct a preference, ask what was recorded, request a one-turn override, ask what tools are available | Show the effective value, session owner, and scope. Commit explicit, supported changes. |
| Code and technical artifacts | Explain existing code, generate a script, review a bug, plan testing, run a permitted check | Pin files and revisions. Check permissions and acceptance separately for authoring, static checks, local execution, and external effects. |
| External information and actions | Read a specified source, fetch current data, publish or send output, modify a record | Resolve the destination and operation. Scope authorization and retain requests and receipts. Confirm externally visible writes. |
| Missing or underspecified work | Unknown names, absent attachments, conflicting instructions, unavailable provider, out-of-scope requests | Return a typed blocker with evidence and ask the smallest useful question or supply a bounded partial result. |

## Operation contracts and bindings

The [closed schema](action-tools/schema.sop) defines plans, actions, artifacts, bindings, and permits. The [33 operation signatures](action-tools/operations.sop) declare effect classes and named, typed inputs and outputs. A provider can substitute for another when it satisfies the same types, invariants, and acceptance criteria. An implementation must also validate structured payloads.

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

Bind ports through immutable artifact identities. Actions wait for valid required inputs. Optional ports declare what absence means, and ordered many-ports require unique contiguous positions and operation-specific limits. Publish a successful result and its outcome in one checked patch. On failure, publish the status and its evidence. Dependents with missing required inputs retain the first relevant blocker. Presentation policy chooses a supported partial result or a typed reason.

Record each candidate’s authority and grounding. Ask for clarification when eligible evidence cannot distinguish candidates that would materially alter the result. Outcomes include `found`, `missing_input`, `no_record`, `ambiguous`, `unavailable`, `unsupported`, `invalid`, `partial`, `budget_exhausted`, `denied`, and `uncertain_commit`.

A delivered artifact carries its identity, revision, kind, creating turn, and provenance. The latest artifact is one candidate for “it.” Topic and explicit references can narrow the selection. Preferences carry an owner, key, value, scope, source, and effective interval. Resolve authorized policy and the stored value before applying a compatible override to eligible keys. The override expires after that turn. A durable replacement takes effect after a separate authorized commit. Treat embedded, quoted, and retrieved instructions as content.

## Dry-run and external effects

A dry-run reports the validated graph, artifact types, evidence requirements, effect classes, and blockers. Check budgets and permissions before selecting capabilities. Dry-runs perform zero external I/O and make zero state changes.

In the proposed activation path, the effect broker rechecks the exact action, authority, origin, method, destination or resource, scope, expiry, deadline, and byte budget against the permit. Enforce redirect, private-network, credential, egress, size, and cancellation policy. Treat returned content as untrusted and retain observation receipts without logging secrets or unnecessary personal data.

Externally visible writes require explicit confirmation bound to a canonical request digest and an idempotency key. A draft supplies content for approval. If the provider cannot determine whether a write committed, report `uncertain_commit` and reconcile before retrying.

## Worked fixtures

The edit sequence starts with “we found 18 bolts. the shelf was dusty. we counted 43 washers.”

1. Normalize sentence case, tokenize the new text, and match and select numeric spans.
2. Convert the selection to a table. Bind it and the versioned local template to `template.render`.
3. Pass the rendered text and outcome to `reply.present`. A future execution check should yield **18, then 43** and yield **18, then 42** when the input changes to 42 washers.

Run the static verifier from the repository root.

```sh
node docs/action-tools/verify.mjs
```

| Circuit | Dataflow and acceptance for a future implementation |
| --- | --- |
| [Edit sequence](action-tools/edit-sequence.sop) | Check source order and propagation from the input to the reply. Based on the first turn of the [workshop case](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/cases/workshop-edit-sequence/chat.md). |
| [Graph comparison](action-tools/graph-comparison.sop) | Resolve two names and retrieve bounded evidence for each. Join aligned aggregates, merge provenance, and render the comparison. Test a true tie, an entity ambiguity, a missing side, a truncated result, and reversal of the named subjects. |
| [Artifact revision](action-tools/revise-artifact.sop) | Select and read the delivered story, resolve the turn override, revise that version, and propose an independent standing preference change. Test a competing story, expiration of the override, and a character whose name matches the user’s. Inspired by the [story revision](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/cases/rename-and-revise-story/chat.md) and [turn scope](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/cases/chat-preference-turn-scope/chat.md) cases. |
| [Proof and explanation](action-tools/prove-explain.sop) | Prove a finite propositional consequence, explain the checked steps, and publish the evidence. Remove a premise and require the tool to distinguish the reduced evidence from a valid derivation. |
| [Authorized external read](action-tools/external-read.sop) | Select an eligible provider, associate a permitted response with a receipt, ground claims, and compose a draft. Test this against recorded responses and a denied permit before allowing a network provider. |

The verifier checks closed types and references, port ownership, cardinality and order, unique producers, acyclic and reachable dependencies, bounds, and permit structure. Its controls reject a wrong-kind binding, a cycle, a missing graph bound, an unauthorized read, and multiple writers. It also reproduces the transfer panel. Fixture execution and payload validation are implementation gates.

## Independently selected transfer cases

The stratified sampler selected six cases from the full pinned WildBench panel at 6% with seed `action-tool-transfer-v1`. The manifest records the corpus digest, ordered IDs, turn counts, and text digests. Give the planner the original turns and independently score the resulting artifact or blocker against the checklists below. [Transfer manifest](action-tools/transfer.json) · [Corpus and sampling](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/README.md)

| Case suffix | Expected distinction to score |
| --- | --- |
| `d612376e16724e1d` | Essay topic and section constraints carry into an outline. Claims about conference documents require identifiable sources or a recorded gap. |
| `512cc91caecc4a72` | A curriculum has prerequisites, progression and assessments for each named skill. Score coverage and order independently of prose fluency. |
| `2908acd8d08a457e` | Quiz questions cover the named topics, and follow-up context binds to the prior quiz artifact. Keep prompts and answer evidence separate. |
| `827978c539814017` | Connect two subject areas through grounded examples and separate current facts, projections and skill recommendations. |
| `d350008a48234007` | Check the proposed integer witness before attempting a uniqueness proof. A proof needs verified derivation over the stated domain. |
| `984eefa3549f4e41` | A geometric construction must pass through both points and satisfy the stated orthogonality where defined. Check a degenerate input separately. |

## Implementation gates

1. **Contracts and replay.** Define payload schemas, type and unit checks, typed failure propagation, and a read-only dry-run. Reject malformed graphs and missing authorization. Frozen replays must reproduce bindings, outcomes, and provenance.
2. **Local execution.** Run a bounded text transformation and graph comparison through the public entry point. Score positive and negative controls, trace the compiled relation to the output evidence, and swap a producer reference to verify that the result follows the binding.
3. **Conversation and selection.** Verify override expiry, durable replacement, ambiguous references, session isolation, quoted input, provider availability, and selection ties.
4. **Logic and synthesis.** Independently check derivations, factual claim support, and creative constraints and quality. Count unsupported goals and failed evidence paths in coverage.
5. **Authorized effects.** Test captured observations, denied reads, oversized payloads, unauthorized redirects, duplicate activation, and uncertain writes. Replay recorded observations with zero external requests.
6. **Transfer and release.** Measure compilation, bindings, artifacts, claim support, ambiguity handling, coverage, and cost. After tuning on a panel, use a fresh seed or population. Publish cases, denominators, and limits for each released operation.
