---
title: Surface roles and exact lexical projections
---

# Surface roles and exact lexical projections

A parser can attach a relation to one syntax node while the original word order supports a different local owner. A fused field can also contain both a factual argument and a later instruction. These are separate problems. Olivaw records a tentative surface relation and an exact occurrence projection without modifying the original syntax. Complete task coverage and an installed method still determine whether either witness can authorize execution.

## Two linked contracts

| Evidence | Mandatory links | What it establishes |
| --- | --- | --- |
| `sem.surface_relation` | Original edge, parser owner, proposed surface owner, target, original owner/marker/target occurrences, SOP policy and projected component path | A declared local surface reading with its original alternative retained. |
| `tool.surface_occurrence_result` | Original turn, syntax owner, lexical field occurrence, request-region query, native receipt and exact nonzero character interval | An unchanged source substring inside the verified content region. |
| `ground.nominal_projection` | Reconstructed answer scope, original nominal and dependents, exact field slice and permitted delimiter gap | A complete projected head for this request. |
| `plan.goal.surface_occurrence` | The actual projected occurrence used to construct the lookup label | The knowledge query can be traced to its source text. |

The policy names allowed actions and markers through SOP value classes. A written relation keeps its existing owner. A projected relation additionally needs a unique rooted connection through original argument ports, relations or coordination. Competing paths remain unresolved. Original edge and node references stay available to the request-coverage checks.

Planning independently reconstructs the surface tuple. Equality covers the original edge and owner, proposed owner, spans, policy, root and path inventory. A public witness is insufficient on its own. Additional clauses or qualifiers remain obligations even when a local reading is plausible.

## Geometry does not choose an entity

The native projection tool recomputes or rechecks the request region from its complete input inventory. It checks the canonical token positions against the original syntax field, retains whole tokens and returns exact UTF-16 offsets and text. It contains no task-language or entity-name grammar.

For a field crossing a trailing instruction boundary, the only supported cut is that field's verified final token. The content ends at the preceding complete token. The discarded gap must contain exactly one delimiter admitted by the SOP region policy, surrounded only by whitespace. Ambiguous additional punctuation, an empty stem, a quote crossing or a different owner fails.

The planner checks the original field start, canonical `penultimate_end`, exact source slice and exact delimiter gap. Checking only substring equality would allow a shorter but real prefix to replace a complete name. Label construction is demand-driven: a grounded lookup requests its nominal label before either raw or projected text is materialized. Unrelated nominals do not create these helper facts. The raw label path is blocked for a nominal requiring projection. An invalid projection cannot silently fall back to the fused original label. Original dependents are retained in source order and must be accounted for completely.

`matches_slice` is a general graph predicate for literal source equality; it does not establish ownership or completeness. [Interpreter contract](circuit-transformations.md#exact-source-region-predicates)

## A factual component example

The independent component fixture defines a small test world where the capital of `Vélis-Nord` is `Alba`. The original request is `What is the capital of Vélis-Nord? Answer in one word.`. Its supplied syntax has a fused head `Vélis-Nord? Answer`, while the `in` edge starts at the question clause. The original `of` edge still targets that same entity nominal.

| Step | Verified observation |
| --- | --- |
| Surface relation | Parser owner = question clause; proposed owner = fused entity nominal; original `in` edge and target `word` remain identified. |
| Content boundary | The final aligned token is `Answer`; the verified content region ends at its start. |
| Lexical projection | Exact source text `Vélis-Nord`, with the original nominal and `of` relationship retained. |
| Lookup plan | Capital lookup with label `Vélis-Nord` and a reference to that exact occurrence. |
| Delivery | Source-backed result `Alba`, followed by the existing one-word projection verifier. |

The fixture also indexes distractors under `Vélis`, a different same-length name and the entire fused head. Forging a real shorter slice, another owner or a longer label must not retrieve those facts. The same projection rules apply after renaming the entity and changing its value; they contain neither label nor answer text. [Independent consumer tests](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/planning/test/surface-occurrence-authority.test.mjs)

## Independent component checks

The native tests cover nonzero Unicode offsets, direct and crossing occurrences, quotes, custom SOP delimiters, ambiguous punctuation, empty stems, wrong owners, changed bytes and extra inputs. The consumer tests also place distractor facts under shortened and fused labels. Same-ID substitution and coordinated changes to both a projected endpoint and its claimed canonical metadata must not issue a lookup for those distractors.

A separate literal arithmetic control uses the same projected relation mechanism and returns its exact value. An additional nonfinite clause remains unresolved. A captured division parse can obtain a local relation and content region while still failing to form a goal: it has no installed proof that the nonfinite predicate is an arithmetic operator. Rooted component membership alone cannot authorize this interpretation.

The request-scope experiment measures local relation evidence, lexical projection, goal formation, native result, answer verification and the actual reply separately. The fresh conversation panel is frozen before candidate review. No component pass is counted as a successful conversation.

## Attempts and limits

- A whole-field equality requirement could not separate a trailing instruction from a fused factual head. Exact occurrence projection supplies a source-linked value instead of renaming the syntax node.
- An initial substring-only consumer allowed a real shorter prefix under coordinated metadata changes. The exact permitted delimiter gap now closes that omission.
- A local projected owner is useful evidence but does not discharge unrelated clauses. The inline division example remains blocked rather than treating every connected predicate as executable arithmetic.
- Broad replay exposed a long document whose 18 unnecessary raw-label firings pushed 118 existing firings beyond the configured 128 limit. Labels now require a source-bound lookup demand. The same turn completes in 118 firings with zero label facts, preserving the original budget.
- Surface adjacency is one declared interpretation policy. It does not prove unrestricted English intent, resolve arbitrary attachments or choose between equally eligible owners.


## Frozen conversation measurement

The independent panel has 23 authored English turns: seven working standalone requests, their seven compatible formatted variants and nine negative controls. Exact formatted delivery with linked verification rises from 3/7 to 4/7. The gain is a capital lookup whose original edge, projected owner and complete name all reach the public result. All seven standalone requests and all nine negative controls retain their verdicts. The other missing formatted requests remain visible by their first failed boundary.

On the previous 24-turn panel, eligible formatted delivery rises from 0/4 to 1/4, with all five successful standalone requests and ten controls retained. Its two formatted requests without a working standalone baseline remain unproven. A composite capital now produces an explicit format mismatch; missing and ambiguous values produce their own statuses. The previous 13 typed cases keep the same delivery identities. These authored panels show a retrieval gain; they do not establish a new conversational arithmetic or text gain.

In one local snapshot replay, the new 23-turn panel has p50 90.2 ms and p95 179.8 ms per turn, versus baseline 77.4 and 116.4 ms. Timings exclude startup, live reader capture and scoring; concurrent machine work limits conclusions about the difference. No LLM judge runs during these checks.


The final program passes 386 tests and 1,504 intermediate cases. All 81 semantic fixtures preserve their expected observations under address renaming, wire listing reversal and both changes. The two path fields are set inventories with canonical ID serialization; the bijection re-sorts only these sets, retaining exact membership and cardinality. Ordered syntax fields retain their original order.

The final broad replay preserves all 1,368 public responses and statuses, with 46 complete stage paths. All 138 earlier supplied-text cases retain their verdicts and admission geometry. These results bound the observed change to the authored transfer panels. [Frozen report and replay commands](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/surface-role-transfer)
