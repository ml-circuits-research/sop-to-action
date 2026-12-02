# Carry a discourse identity only across attested links

**Working theory.** An occurrence can carry a local entity identity forward when a grammatical binding and its source context agree. Tracking these links can reduce false mergers from recency or spelling alone. The experiment takes inspiration from the persistent entity wires in DisCoCirc. It implements an offline SOP graph of source occurrences and transitions.

## Frozen factual replay

```sh
node eval/fixtures/entity-continuity/run.mjs
node eval/fixtures/entity-continuity/probe.mjs
node --test eval/fixtures/entity-continuity/*.test.mjs
```

The first command replays the existing 13 authored factual discourse dialogues through the runtime using their original BrainVSS syntax and controlled records. It uses no reader service. The corpus SHA-256 is `9f57e5ae0aac82ecb18e5e5172a5929a5cb183874b82fbc03417c8d3757d2c82`, and the snapshot's parse digest is `6417cf93943353ef310dd3542ba6c2f9c1d7037fd0bc94fb83d505d10dfc32f4`. [Frozen data and interpretation](../discourse-reference/README.md#controlled-factual-transfer)

For an observed referring occurrence, the baseline takes the latest earlier exported description focus and the first matching label substring in its originating turn. It ignores its age, the mention's grammatical role, and competing salience. The candidate projects actual turn-local wires under distinct addresses. SOP checks the current lexical occurrence, its grammatical site, context, prior description focus, and the same committed one-candidate resolution. The focus must lead back to the earlier public lookup, its execution receipt, one attributed record, and the clause that governs the exact topic span. The candidate then propagates the earlier entity to the current occurrence.

The gold's referring interval identifies which observed mention to score. Antecedent annotations are used only after inference. A correct identity requires the exact gold antecedent turn, span and text. A false merger is a single commitment to a different target or to any target when the gold is ambiguous, unknown or nonreferential. A correct ambiguity requires all gold antecedents. An ambiguous or bound gold case that the system abstains on remains unresolved.

| Outcome | Latest-focus baseline | Evidence-linked propagation |
| --- | ---: | ---: |
| Correct identity among six bound cases | 6 | 5 |
| Correct ambiguity among three ambiguous cases | 0 | 0 |
| False mergers across all 13 cases | 3 | 0 |
| Correct abstention among four unknown or nonreferential controls | 2 | 4 |
| Unresolved bound or ambiguous cases | 2 | 4 |

The baseline incorrectly selects an earlier country after a topic reset, resolves a quoted request, and collapses the competition between Iceland and its capital. The candidate abstains in those cases. It also abstains on “What currency does it use?” because the production trace provides a candidate without a supported grammatical binding. The factual ambiguous cases lack a sufficient proposal set, so the observed abstentions receive zero ambiguity credit.

## Controlled identity trace

The second command uses a separate hand-authored graph. One Alex opens a ticket on turn 1. A different Alex begins an audit on turn 2. Attested continuations refer to the ticket owner on turn 3 and to their team closing it on turn 4. The resulting identity chain is `1 → 3 → 4`. The audit starts its own identity at turn 2. The two opening records share the spelling “Alex” and carry different evidence. The tests reverse and rename all graph nodes and verify the same identity partition and parent chain.

For the four controlled queries, the candidate produces two correct continuations, preserves one explicit two-way ambiguity, and abstains once without an attestation. The recency baseline selects the audit's Alex on all four. Removing the turn-3 attestation also prevents the turn-4 propagation. The links in this control are supplied as premises. It measures continuity and competition once explicit evidence exists.

## Experimental wire contracts

[Fixture-local SOP schema](schema.sop) defines and validates every experimental type against its visible inputs, including the referenced production wires. [SOP rules](rules.sop) perform the joins and propagation. Only the projection, baseline, and evaluator use JavaScript.

| Wires | Contents |
| --- | --- |
| `continuity.frame`, `continuity.result_address` | Scope and number of a turn, its public reply, and a map from a carried local result address to a turn-scoped result. |
| `continuity.body`, `continuity.topic` | Exact text interval of an aligned nominal body and its licensed governing clause. |
| `continuity.occurrence`, `continuity.origin` | A numbered occurrence linked to its source span or mention, and the public retrieval evidence for an initial occurrence. |
| `continuity.role`, `continuity.proposal`, `continuity.attestation` | Checked current grammatical site, possible earlier occurrence, and evidence licensing commitment. |
| `continuity.ambiguity`, `continuity.transition` | Competing predecessor observations, or a uniquely attested ordered hop. |
| `continuity.entity`, `continuity.member` | A local entity anchored to an origin, and its occurrence membership. A propagated member cites both its parent membership and the transition. |
| `fixture.binding` | Explicit evidence supplied only in the controlled probe. |

A source record is a provenance anchor. Separate verified openings are kept separate even when they happen to denote the same entity. A new fact about the same entity can keep its identity through an independently attested link. The current factual projection only observes complete adjacent-turn description focus chains. It depends on existing semantic bindings and measures an independent proof check over those bindings. The controlled graph demonstrates longer propagation given explicit valid links. Alias and gender inference, the discovery of additional links, and population rates remain untested.
