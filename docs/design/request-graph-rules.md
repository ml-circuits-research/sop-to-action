# Executable SOP stages and request graph rules

The wave executor runs wires whose types have registered semantics. Every executable wire declares `input=$id` for each fact its semantics reads. An optional `output=$id` reserves an output address. A consumer that names a reserved output waits for its producer. A consumer that names an executable wire waits for its completion and receives the wire itself. Executable types are registered by the host with synchronous functions that accept immutable copies of the declared inputs and the invocation wire.

Each wave runs the ready frontier of the dependency graph, ordered by wire ID. All invocations in a wave read the same snapshot. They return a patch containing `add`, `retract`, and `rewrite`. The scheduler checks those patches together, then publishes them for the next wave. Duplicate output reservations and simultaneous writes to the same wire raise a conflict before the wave publishes. A rewrite or removal must name a declared input or output. An invocation that needs to run again gets a new wire ID. Each accepted firing publishes an `exec.receipt` alongside its patch. A reloaded SOP circuit uses those receipts to skip completed activations.

`executeWaves` reports quiescence, unresolved prerequisites, cycles, or the configured wave or firing limit. Its trace records inputs and patches for each firing. `replayWaves` applies that trace to the initial wires without executing the semantics again. The functions live in [wave-executor.mjs](../../src/core/wave-executor.mjs).

## Stage declarations and environment observations

A `wire.stage` declaration names the input schema, output schema, rule world, interface, and optional entry and environment policy types. The stage runner supplies the entry with explicit references. The registry validates declarations against the stage schema before loading them. A stage without an entry operates on executable wires already in its input. Stage programs declare one root and explicit `after` edges. Loading sorts the dependency graph and rejects unknown edges, cycles, and edges without compatible schema names and types. The caller registers the interpreter for the stage's interface and is responsible for loading the rule world it declares. Pass named schema validators to validate the selected stage input and output. Reference checks can resolve targets from the whole stage snapshot. A wave can write only declared output or internal types and consume only declared types. Required evidence is checked against the actual stage handoff, with conditional declarations for requests that require a plan, artifact, or reply. The stage API is in [wire-stages.mjs](../../src/core/wire-stages.mjs).

When execution is blocked by a missing input and a stage has an applicable policy interpreter, the environment records the missing address and blocked node in a `wire.diagnostic` wire. It schedules the declared policy type in a separate observation wave. The policy receives the diagnostics and any explicitly declared policy inputs. A separate policy rule world can be declared when these rules live outside the stage rule world. An SOP rule can match an eligible diagnostic and emit an executable alternate producer. The trace retains the original blockage and the rule that authorized the alternate producer. Unmatched diagnostics remain blocked. The environment bounds these attempts and leaves cycles and conflicting patches visible.

## Matching graph rules

A graph rule world is an executable stage program interpreted by the generic graph-matching primitive. Rules join wires by type and slot. Each `when`, `unless`, and `emit` value is an SOP node declaration without the leading ID.

```sop
@r.read graph.rule stage=0 when="source.request id=?request target=?item" emit="query.target ref.source=?request item=?item"
@r.lookup graph.rule stage=1 when="query.target id=?query item=?item" when="catalog.fact item=?item value=?value" consume=?query emit="query.answer text=?value"
```

Variables beginning with `?` bind and join values. The virtual `id` slot binds a wire's identity. Ordinary slots test any of their values. The `first.`, `last.`, and `count.` selectors inspect ordered, repeated slots. `different.` compares with a literal or with an already bound variable. `matches.` applies a declared Unicode regex to one slot.

Stages run in ascending order. Positive conditions see facts derived within a stage. Negative `unless` conditions see the closed input snapshot for that stage. Each eligible rule gets one firing per round. `consume` removes a bound matched fact. `emit` creates facts with deterministic derived IDs. A template can name its new ID with `as=?id` and use `ref.slot=?id` in another template of the same firing. The graph trace includes matched wire IDs, consumed wires, emitted wires, and the rule ID. The generic implementation lives in [graph-rules.mjs](../../src/core/graph-rules.mjs).

[Request graph rules](../../knowledge/rules/intent/request-graph.sop) derive recovery requests from clause forms, role references, explicit task cues, and the immediately prior task. A compatible subordinate task with an unresolved reporting predicate can trigger clarification. The rules avoid guessing how the predicate was spelled. The reader still needs to produce the relevant clause structure. Supported operations are declared in the rule world. A summary-then-outline request emits a pipeline request that selects a declared plan template. The second step reads the first step's artifact reference.

The existing chat strategies still consume the derived task requests through their intent and plan layers. The standalone executor and its replay tests run without those strategies.

## Pinned factual lookup

The public chat translates a factual request into a plan, then into a bound query and publication. The default projection lists eight local culture shards. Each pin identifies the source bytes by SHA-256. A successful lookup retains the original wire ID, shard, revision and value. Missing and conflicting matches have explicit outcomes. Operators can supply different trusted pins and source bytes through `factContext`. The small standalone factual program also exercises the query and template semantics in isolation. [Public stages](../../knowledge/rules/wire/stages.sop) · [Source projection](../../knowledge/rules/wire/factual/projection.sop) · [Standalone stages](../../knowledge/rules/wire/factual/stages.sop)

A user can set a factual format with `I prefer detailed answers.` A matching SOP rule produces a scoped state change. On the next factual question, the query publication joins the effective format to its CNL template. A turn override takes precedence over a stored preference, which in turn takes precedence over the supplied default. The selected evidence and rule appear in the trace. [Scope rules](../../knowledge/rules/wire/state-requests.sop) · [Invocation](../../knowledge/rules/wire/factual/public-invoke.sop) · [Session controls](../../test/wire-session-state.test.mjs)

## A typed result that stops dependent transforms

Consider a request to extract dated sentences and outline the result. If the extraction finds no items, its standalone CNL message is a valid account of the search. An outline of that message would introduce an item the user did not ask for. The native tool wave can become ready before a later graph stage sees the first result. A policy in the reply writer alone cannot prevent the mistaken invocation.

The extracting service declares its empty-result continuation in SOP. A produced artifact carries that disposition. Before executing the next bound operation, its interpreter checks the bound input and can emit a closed `wire.transform_skipped` outcome linked to the originating absence. Further steps propagate the reference. The reply rules can speak the original explanation and the trace records the incomplete task. Identical words supplied directly by the user are ordinary editable text. This distinction depends on the producing wire and its declared policy. It is independent of the diagnostic's wording. [Services](../../knowledge/rules/wire/services.sop) · [Result schema](../../schemas/w.s2a.wire.schema.sop) · [Continuation tests](../../test/wire-continuation.test.mjs)
