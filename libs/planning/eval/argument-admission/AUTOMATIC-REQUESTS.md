# Derive read-only argument requests

Use `requestPlanningArguments(turn.semantics.wires)` from [the planning library](../../src/index.mjs). Its SOP rule matches a current reference role and its scoped semantic demand against the [installed read-only consumer](../../../../knowledge/stages/planning-arguments/consumers.sop). Each matching demand and read-only use produces one pending `plan.argument_request`, which the library sends through the existing [argument admission check](../../src/argument-admission.md). The returned circuit includes the request, its admission status, and the original semantic evidence. Its `demand` reference identifies the exact demand and its repeated `consumer` references identify every matching declaration. Overlapping declarations contribute to the same request. The returned circuit retains the declarations referenced by the requests. A supported assumption can give a read-only consumer a provisional input. Missing or tied evidence leaves the argument pending with its alternative candidates.

An explicit `consumers` option replaces the default catalog. A `plan.read_only_argument_consumer` requires one `use=read_only_lookup` atom. Its optional `predicate` string restricts it to one exact predicate IRI. Omitting the predicate accepts any predicate already licensed by the semantic demand. Use unique declaration IDs outside the installed `argument.` policy namespace. An empty catalog produces no request. A role without a demand also yields no request. This API produces planning data and runs no lookup, tool, or action.

The [automatic request tests](../../test/argument-requests.test.mjs) exercise the installed consumer, replacement and empty catalogs, two separate roles in one semantic turn, unknown properties, and unknown store evidence.

Use `explainPlanningArguments(turn.semantics.wires, { consumers })` to also
retain `plan.argument_gap` records for unmatched scoped demands. Each gap
names its demand, role, scope, predicate, and use and links the catalog
declarations considered for that use. Requests with a matching consumer keep
the same admission records as the ordinary entry, including pending reasons
when semantic evidence is insufficient.
