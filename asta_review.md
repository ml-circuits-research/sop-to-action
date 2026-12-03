# Current implementation limitations

This file records observed limitations, not a backlog. The only future implementation plan is [refactory_plan.md](refactory_plan.md).

| Area | Observed state | Evidence |
| --- | --- | --- |
| Ordinary conversation | The live CLI returned unsupported for greetings and basic conversational repair. The reader did preserve the greeting as discourse; there was no supported dialogue plan. | User-reported CLI reproduction and the independently repeated reader capture. |
| Broad dialogue coverage | The 1,368-turn replay retains 46 complete paths. A complete path is not automatically a correct response. | [Evaluation](docs/evaluation.md) |
| General inference | The runtime has a generic graph rewriting kernel, but no integrated general abductive completion controller or recursive cross-capability planner. | [Current transformation contracts](docs/circuit-transformations.md) |
| Session memory | The runtime replaces the carried frame with the current turn's exported wires. A turn with no export can lose prior context. Persistent entity/task history and preference revision are not general runtime facilities. | [Session implementation](src/runtime/program.mjs) |
| NLU alternatives | The adapter preserves candidate metadata but selects the first valid proposal for normal execution. Contextual comparison of alternatives is not integrated. Upstream attachment errors remain visible as downstream grounding failures. | [Reader](src/nlu/reader.mjs) |
| Source presentation | The independent presentation panel delivers 17/22 live and 10/13 typed positives. Five live positives have verified source tapes but no complete supported form. All 13 scope controls remain safe. | [Presentation evidence](eval/fixtures/source-presentation-transfer/README.md) |
| Native-invalid formatted input | A blank formatted probe stops before native execution because its presentation form is unsupported; exact native-invalid credit is 0/1 in each arm. | [Presentation evidence](eval/fixtures/source-presentation-transfer/README.md) |
| Nested literals | The earlier source panel has one control mismatch per arm: the configured scanner copies a balanced outer literal while the frozen oracle expects abstention. No inner command executes. | [Source-region evidence](eval/fixtures/source-region-transfer/README.md) |
| Effect ownership and constraints | The latest effect-target panel misses three of ten positives. Source-relative ownership, qualified possessives, detached predicates, and some compound constraints remain unsupported. | [Target evidence](eval/fixtures/effect-target-transfer/README.md) |
| Supplied text | Source fidelity and sentence budgets are independently checked, but selection can omit required facts or retain incidental content. Correct source copying does not establish relevance. | [Supplied-text measurements](docs/supplied-text.md) |
| Knowledge and grounding | An installed fact does not guarantee a supported request or relation binding. Missing records, ambiguous identities, and wrong requested predicates are distinct observed failures. | [Knowledge](docs/knowledge.md), [retrieval and dialogue evaluation](docs/evaluation.md) |
| Creative generation | The bounded declared-world story mechanism is installed. The measured external sample still delivered none of 64 natural story requests. | [Fiction evaluation](docs/evaluation/fiction.md) |
| CNL selection | Multiple simultaneously eligible templates can produce more than one render activation and fail the single-reply condition. General response arbitration and contextual style selection are absent. | [Template behavior](docs/architecture.md#template-selection-and-composition) |
| Evaluation coverage | Open-ended requests often lack a deterministic correctness oracle. Structural progress, observed constraints, exact results, and subjective quality have different denominators. | [Evaluation](docs/evaluation.md), [external evaluator](eval/external/README.md) |

Completed implementation and experiment results remain in the linked guides and fixture reports. Unfinished local deferred-series and source-scanner changes are not an integrated production feature.
