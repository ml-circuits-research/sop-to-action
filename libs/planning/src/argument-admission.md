# Relation-backed planning arguments

`admitPlanningArguments(wires)` accepts the full outgoing semantic circuit and an explicit request for a pending argument. Pass the actual `relation.role` address and the expected predicate. The semantic outputs remain in the returned circuit together with one `plan.argument_admission` per request.

```sop
@currency_argument plan.argument_request role=$saved_currency_role predicate="http://www.wikidata.org/prop/direct/P38" use=read_only_lookup
```

If the referenced role has one semantic assumption with an intact evidence chain, the output names the candidate and its grounded entity IRI. It retains the original alternatives and links the semantic result and its supporting proofs.

```sop
@admission plan.argument_admission request=$currency_argument role=$saved_currency_role scope=$saved_currency_scope candidate=$sweden candidate=$portugal evidence=$saved_currency_result status=admitted reason=verified_assumption authority=provisional selected=$sweden entity="http://www.wikidata.org/entity/Q34" proof=$krona_support
```

The SOP policy allows provisional arguments for read-only lookup. Ties, missing positive evidence, ambiguous labels, and unavailable stores remain pending. A mismatched predicate, unsupported use, or broken assumption proof is blocked. Known exclusion remains in the semantic graph and the excluded candidate address stays in the inventory. Other roles retain independent evidence and dispositions. A planning admission establishes authority only at this boundary. It creates no plan, reference commitment, fact or effect, and it performs no lookup itself.

The input request and output are schema-validated against their referenced circuits. A request produced by [automatic demand matching](../eval/argument-admission/AUTOMATIC-REQUESTS.md) carries one `demand` reference and one or more `consumer` references. Admission checks their agreement with the request before using the semantic proof. A hand-authored request may omit both fields. Caller-supplied internal argument policy and results are rejected. Supply trusted current semantic output from the semantic library, including its original candidate set, role and supporting receipts.

To inspect the catalog decision as well as evidence admission, call
`explainPlanningArguments(wires, { consumers })`. A
`plan.argument_gap` with `reason=no_compatible_consumer` identifies the
scoped semantic demand, role, predicate, and read-only use for which the
supplied or installed catalog has no match. It cites the declarations
considered for that use. When a consumer does match, its request and admission
record carry the evidence decision and reason. A term with no scoped semantic
demand produces no planning gap. This diagnostic performs no lookup.
