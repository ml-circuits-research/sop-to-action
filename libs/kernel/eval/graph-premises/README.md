# Local graph premise diagnostics

`inspectGraphPremises(wires, parsedRules, outputType, options)` enumerates matching emit templates in one supplied graph stratum. Each alternative reports the selected `when` witness IDs, their actual bindings, typed missing selector patterns and unknown variables, collection membership and cardinality, and negative guard status. An optional `anchor` restricts each path to an existing witness ID. The optional `earlier` snapshot supplies the stage-start facts that the graph engine would read for collections and negative guards. When supplying a separate stage-start snapshot, retain the same wire objects for facts that were not replaced.

The search reuses the graph engine's matcher and collection inventory. It explores jointly consistent choices and drops compatible supersets of missing selector positions. Competing rule origins and different actual witnesses remain visible. An address already occupied by an incompatible fact is a conflict. A missing premise of the requested type is marked potentially circular. A condition that needs an unavailable variable or collection filter is deferred. A negative guard reports its actual blocking witness or defers when the branch lacks a binding. Adding a hypothetical premise may change the applicability of a guard, so a clear guard describes only the supplied snapshot.

One invocation searches one rule body at a time. It does not follow producers recursively, execute rule firings, materialize assumptions, or make source calls. Effects and updates are reported as unsupported. Selective indexing, a visited-state inventory scoped to target and rule, the check budget and a cooperative time deadline constrain exploration. The hard check budget includes fact inspection, matcher visits and compatibility comparisons. Initial snapshot indexing scales with circuit size, and individual regular-expression matches cannot be interrupted by the cooperative deadline. A cut-off produces `budget_exhausted` and `complete=false`. Any returned alternatives in that state are partial findings and can still be dominated by an unvisited branch.

A test fixture shows how a grounded missing selector can become a typed query question. The fixture copies only its existing owner and key bindings. A separate SOP source policy chooses the lookup source and can suppress the request. The fixture creates a question wire without calling a source. An open variable, failed guard, conflicting address, or cyclic typed premise supplies no lookup authority. This is a diagnostic prototype and does not register a production stage or source adapter.

```sh
node --test libs/kernel/test/graph-*.test.mjs
node libs/kernel/eval/graph-premises/measure.mjs
npm run review:sop
```

In a local 30-run median check, an anchored join with 2,000 off-key records took about 3 ms and completed after 2,008 checks. Three unanchored ambiguous selectors took about 2 ms to reach their configured limit of 1,000 checks and returned `budget_exhausted`. These are fixture measurements, not corpus latency estimates.
