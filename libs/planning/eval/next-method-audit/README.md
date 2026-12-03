# A4 next-method audit

The frozen 1,838-turn panel contains 1,992 A3 obligations and 1,729 A4 missing-method diagnostics. Method availability is the sole recorded blocker for 1,262 obligations. The largest prospective new family with typed inputs is advisory information-acquisition preparation for 280 questions with a single matrix demand. The largest action family that can reuse the current method declaration schema is rewrite preparation, with 20 conservative structural candidates.

| Panel | Turns | Obligations | Method gaps | Sole method gaps | Sole-gap questions with one matrix demand |
|---|---:|---:|---:|---:|---:|
| Official | 480 | 698 | 618 | 443 | 87 |
| Natural | 1,358 | 1,294 | 1,111 | 819 | 193 |
| Total | 1,838 | 1,992 | 1,729 | 1,262 | 280 |

## Audit premise and implemented preparation

The 280-question sole-gap cohort identified the opportunity for a preparatory request anchored to `sem.information_demand`. The implemented rule requires the demand to belong to the same goal and clause as an admitted interrogative obligation and to be the unique matrix demand. It preserves demand kind, port, owner and lexical witness as references, along with every blocker and owned response constraint. A4 specifies what information is sought while target grounding, retrieval, answer verification and execution authority remain open. Its admission does not depend on a clean refinement or a missing method.

The original clean group covers 123 value, 51 selection, 47 manner, 28 quantity, 12 reason, 12 person, four place and three degree demands. The installed rule covers all declared demand kinds through the same SOP slots. The existing `plan.native_method_declaration.frame` slot requires a `sem.command_frame`; the information preparation therefore has its own typed schema and SOP admission rule rather than an unrelated action-method catalog row.

## Typed action methods

| Action effect frame | All method gaps | Sole method gaps | Existing or prospective preparation |
|---|---:|---:|---|
| `command.create` | 261 | 232 | Existing catalog and preparation rules already produce 201 advisory seeds |
| `command.rewrite` | 36 | 27 | 20 clean unmarked imperatives with a supported theme and no owned response constraint, plus one with a constraint |
| `command.translate` | 10 | 10 | Six clean unmarked imperatives with supported theme and target-language roles |
| `command.retrieve` | 7 | 7 | Five clean unmarked imperatives with a supported theme |
| `command.convert` | 2 | 0 | Both carry an additional A4 blocker |

The existing action declaration schema can express a rewrite-input preparation for a `command.rewrite` event with a required theme bound as a nominal mention. The preparation may retain the requested input reference and identify the missing source payload. Rewriting requires admitted source material beyond the theme mention. The measured candidates are an upper bound until the real method and its guards run.

Of 1,064 action gaps, 748 carry no typed effect candidate, including 517 sole gaps. Those gaps require semantic effect evidence before they can be assigned to a specific method family. Of 665 question gaps, 270 carry no information demand, including 189 sole gaps. Demand absence supplies no evidence for polar intent. The audit found no method gap with a captured-record directive candidate.

## Reproduction

Run `node libs/planning/eval/next-method-audit/run.mjs` from the repository root. The runner takes `--pack-directory` for a separate directory containing the SQLite pack named in [the receipt](receipt.json). It checks that each linked gap references an actual missing-method blocker. It runs the unchanged A2–A4 producers and the existing advisory preparation projection, then counts schema values and typed reference shapes. It reads no utterance text or observed verb values when assigning families. Set-valued effect and question shapes count one row per gap. Role shapes count each referenced event separately. The `sole` column excludes gaps with any other A4 blocker. The preparation counts come from emitted advisory seeds and the candidate counts measure structural matches. No new method, execution behavior, or SOP policy is installed by this audit.

## Advisory projection result

The implemented A4 rule uses only the admitted interrogative obligation and its unique same-goal, same-clause matrix demand as licensing evidence. It carries every original blocker and owned constraint with the preparation. The earlier sole-gap group remains a measurement cohort. It is not an admission gate. The production rule transfers the demand kind and port from the semantic wire, so it applies to all installed kinds without a per-kind A4 policy.

Run `node libs/planning/eval/next-method-audit/run.mjs --verify-preparation` to reproduce [the projection receipt](information-preparation-receipt.json). On the same panel, A4 added 412 preparations across 395 turns. Of these, 394 belonged to obligations with a method gap. The remaining 18 include 16 already refined obligations. There were 116 preparations with at least one blocker other than a missing method. All old audit tallies were identical. On each affected turn, removing only the new advisory wires left A5 status, invocation arguments, destinations, dispositions, and capability gaps identical.

The fixture controls exercise all 11 installed information demand kinds, including frequency and possessor outside the frozen preparation panel. They cover missing, nested and competing demands, an owned response constraint, a conditional blocker, an already refined read, and a preparation forged to cite a sibling goal's demand.
