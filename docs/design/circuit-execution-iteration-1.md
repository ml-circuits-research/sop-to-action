# First circuit execution iteration

This implementation report accompanies the [architecture contract and migration plan](circuit-execution.md). It distinguishes a supported operation, a successful circuit execution and a satisfactory answer. These have separate acceptance evidence.

## What runs

The `wire` engine admits the user input and formalizer output, then runs named schema interpreters. SOP stage declarations supply their dependencies, contract names, input/output types, rule worlds and executable entries. Declaration order can change without changing dependency order. An executable wire supplies explicit input references and declares its output addresses. The semantics registered for its type return a patch. The scheduler checks and publishes a wave before enabling new work. Completion receipts survive SOP serialization. A changed program fingerprint is detectable on re-execution. Applying recorded patches and rerunning the original programs are distinct checks. [Scheduler](../../src/core/wave-executor.mjs) · [Stage contracts](../../src/core/wire-stages.mjs) · [Stage programs](../../knowledge/rules/wire/stages.sop)

The graph matcher is a general executable primitive. It joins typed wires using variables, applies guards, and emits wires and references described by SOP rules. Its internal rule firings record witnesses and effects. Executable tool dependencies use the topological scheduler. Translation and tool selection are visible separately from the native semantic implementations. A native implementation may compute over its input data, including a pinned text-rule snapshot. Registering a capability alone gives the interpreter no authority to invoke it. [Rule semantics](../../src/core/graph-rules.mjs) · [Request rules](../../knowledge/rules/wire/requests.sop) · [Plan compilation](../../knowledge/rules/wire/plan.sop) · [Tool compilation](../../knowledge/rules/wire/invoke.sop)

### Three paths to inspect in chat

| Input or intervention | What to inspect |
|---|---|
| `Proofread this: i cannot reach the station.` then `Make it more casual.` | The new turn has a typed prior artifact. The rewrite step consumes its reference. `/debug short` lists the stages and `/debug` shows actual changes. |
| `Summarize this, then outline it: Nine swifts arrived. A storm passed. Two swifts stayed.` | Two plan steps bind different services. The outline step consumes the summary output address. The same pair-compilation rule also binds two invocations of the same service. |
| `What is Petra?` then `What is Atlantis?` | The first reply carries the original local fact wire. The second reports a missing match in this world. The world projection, revision digest, lookup keys and CNL forms are explicit. |

The factual slice currently uses the project's local geography-landmarks culture shard. This is a source of 36 descriptions. It does not establish coverage of the published knowledge-world catalog. A profile format wire can change which SOP CNL form is selected. Acquiring all standing preferences from free-form dialogue and carrying them across every tool remains a later migration gate. [Fact source](../../knowledge/knowledge/culture/geography-landmarks.sop) · [Projection and CNL forms](../../knowledge/rules/wire/factual/projection.sop)

### Knowledge inventory and import ownership

At release `11a166c`, the 69 SOP files under `knowledge/knowledge/` contain 10,399 declarations with distinct IDs. They include 4,322 practical question/answer records, 3,233 passage-dependent records, 2,134 request examples, 352 word or alias wires, 317 culture records and 41 sense or bridge declarations. The full local `knowledge/` tree contains 11,135 declarations in 112 files, including rules, preferences and tool declarations. The published sibling catalog counted separately has 431,576 declarations across 1,359 files. These totals measure stored wires. The verified factual path in this release projects 36 records from one local shard. [Read-only inventory tool](../../tools/wire-inventory.mjs)

Syntax wires come from `soplang-nlu`. Practical QA, culture and request examples use closed schemas maintained in this repository. Following the published knowledge world's shard-header convention does not transfer schema ownership. The practical importer mechanically selects, normalizes, separates passage-dependent examples and validates generated wires against the local schema. Its upstream URLs follow mutable branches. The culture importer also reads changing upstream records. For repeatable expansion, pin source revisions or bytes, record license and row identity, validate and deduplicate before publishing, and exercise a held-out retrieval control. This process can run without a coding-agent subscription. [Practical importer](../../src/ingest/import-chat-knowledge.mjs) · [Culture importer](../../src/ingest/import-culture.mjs) · [Shard header](../../src/ingest/skw-header.mjs) · [Request example schema](../../schemas/w.s2a.requests.schema.sop)

### Architectural controls

- Bind the second transformation to a competing artifact while preserving the rest of the program. The delivered output follows the changed reference. Run the same frozen tool stage with no parser, raw utterance or session object.
- Fire two distinct activations of the same semantic capability. Check both output addresses and the result used by the realizer.
- Shuffle independent nodes in a fork/join graph. Check the terminal result and ensure a missing predecessor blocks the join. Resume from a serialized circuit and verify that completed work does not run again.
- Introduce an allowed missing-input repair and an unrepairable control. The trace records the blockage, observing environment, authorizing policy and the scheduled repair. Cycle, conflicting write and exhausted budget remain separate outcomes.
- Change a stored fact. An unchanged digest rejects the altered world. A changed and explicitly admitted revision changes the answer. An unrelated fact cannot satisfy the requested lookup. Scope the check to the supplied source.

[Scheduler and environment tests](../../test/wire-executor.test.mjs) · [Public chat and intervention tests](../../test/wire-chat.test.mjs) · [Fact tests](../../test/wire-facts.test.mjs)

## Release evidence

Runtime `f251555` passed **324 tests**, with all opt-in integration tests enabled in an isolated source checkout. A second public-entry probe used twelve additional English turns with each of the spaCy and HMM readers. Each reader produced seven tool-backed answers and five unsupported outcomes. One held-out extraction-then-outline paraphrase remained unsupported. The controls included quoted instructions, a negated request and a clock time containing a colon. These are engineering checks with known requirements. Independently sourced conversations give a much less favorable picture.

| Published suite | Delivered task results | Other outcomes | Automated answer evidence |
|---|---:|---|---|
| Fixed regression set, 25 conversations | 1/332 turns | 322 unsupported, 9 missing knowledge | 18/168 checks passed. Every pass was on a turn without a delivered task result. |
| WildChat, 200 of 20,000 conversations | 1/347 turns | 344 unsupported, 2 missing knowledge | 0/1 scored requirements passed. Two recognized list requirements were unscored. |
| WildBench, 100 independent items | 0/160 turns | 160 unsupported | No requirement could be scored by the local checker. The original 1,079 checklist items remain available separately. |

The paired WildChat engines saw the same corpus digest, ordered case IDs and chat seeds. The default wire mode used the original raw user text, and the legacy ensemble used its usual hybrid spell checker. The automatic naturalness proxies were 3.10/10 for wire and 7.71/10 for ensemble. This is an end-to-end product comparison, including their different input handling. A single blind Luna review of two wire conversations rated naturalness 2/10 and 3/10, and correctness 1/10 for both. These ratings apply to those tickets only. [Fixed results](https://github.com/ml-circuits-research/sop-to-action/blob/3f1cc2e/eval/wire/last-run.md) · [Paired external sample](https://github.com/ml-circuits-research/sop-to-action/blob/3f1cc2e/eval/external/wire/wildchat-1m.last-run.md) · [Legacy control](https://github.com/ml-circuits-research/sop-to-action/blob/3f1cc2e/eval/external/comparison/ensemble/wildchat-1m.last-run.md) · [External benchmark](https://github.com/ml-circuits-research/sop-to-action/blob/3f1cc2e/eval/external/wire/wildbench-100.last-run.md) · [Blind review evidence](../../eval/judge/wire-first-iteration.json)

`npm run eval:chat` evaluates the default engine. Use `--sample-seed ff0419964f46b060` to reproduce this release's external sample. An explicit legacy comparison has its own reports. `/eval` shows the selected engine's results. The proof measures separately cover input readiness, validated writes, replay and reply attribution. A selected unsupported reply can legitimately have a complete proof of execution.

The final CLI and offline scorer at `11a166c` passed all 327 tests with the same integration flags. Offline rescoring reproduced 18/168 for the default engine and 131/168 for the legacy ensemble. For the Petra turn, the default debug view keeps the selected fact and its provenance visible. Its longest line shrank from 10,626 to 388 characters. Use `/debug full` for the complete snapshots.

## Remaining limits

The initial language rules recognize a subset of commands and ordered two-operation requests. The scheduler executes larger dependency graphs. Compiling arbitrary free-form instructions to those graphs is a separate capability. A tool's `answered` status proves that a result reached the answer path. It does not prove that an edit improved the text. For example, a formal rewrite can deliver text unchanged when no registered rewrite matches a typographic contraction.

Typed missing-knowledge and unsupported replies are ordinary CNL outcomes. They must remain visible in the coverage denominator. The legacy ensemble also implements dialogue, stories, arithmetic, preference learning and broad retrieval that the new default has not inherited. It remains an explicitly selected comparison engine with separate scores. No successful migration is inferred from its historical tests.

The initial interpreter operates on local, pure tool semantics. The environment's bounded missing-input repair is a demonstrated operation. Network effects, recovery from an ambiguous remote commit, arbitrary optimization equivalence and unrestricted strategy search have no release claim here. The [optional Maude fixture](../../test/fixtures/maude/README.md) checks a small independent model, with no production dependency.
