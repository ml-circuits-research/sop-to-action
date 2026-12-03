# Scoped argument admission

Run from the repository root.

```sh
node --test libs/planning/eval/argument-admission/run.test.mjs
```

The gate replays authored syntax through `createDialogueSemantics` and passes its canonical circuit and an explicit `plan.argument_request` to the planning library. Each scenario runs on the portable indexed SQLite pack and the memory store. The fixtures use the same declared graph release and row provenance for both backends.

The assertions follow the planning argument back through its role, scope, candidate set, relation result, predicate demand, supported candidate, lookup receipt and attributed edge. Each assumption grants provisional read-only authority. All original options remain visible. The same evidence with an effect request is blocked, and a caller cannot supply a private admission policy. An exact predicate requested under another role is blocked. Two independently licensed roles in a single turn select opposite candidates without exchanging evidence.

Changing only the earlier topic removes support for an otherwise identical query. Adding a typed exclusion for one capital changes a tie into an admission for the other candidate. An exclusion targeting one role leaves its sibling intact. Missing support, ties and no store remain pending. The library rejects malformed requests and requests with dangling or wrongly typed references at entry. A role with valid references that fails its scope and site ownership checks receives a blocked disposition. Removing a graph edge or exchanging proof references at the planning boundary blocks the affected request while preserving the other role. Removing the scoped result entirely leaves the request pending.

The test stops at the planning library's argument disposition. It uses saved readings and typed restrictions, and leaves parser accuracy, derivation of planning requests from open-ended goals, and downstream tool execution outside its scope.
