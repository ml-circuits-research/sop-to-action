# Rewrite, translation, and retrieval preparation

Three SOP declarations extend the existing advisory method catalog. A rewrite preparation carries a required theme mention. A translation preparation carries both a theme mention and the typed target-language mention. A retrieval preparation carries a required search-target mention. Each uses the existing `nominal_mention` binding. Source payloads and retrieval results require separate evidence. All candidates carry `authority=none`.

The existing method interpreter keeps candidates pending when roles are missing or ambiguous, scope or response constraints are unresolved, or the event is interrogative or explicitly negative. Conversion was left outside this catalog change. Both conversion obligations in the prior frozen audit lacked a supported target format and carried additional A4 blockers.

| Added method | Eligible | Pending |
|---|---:|---:|
| Rewrite input specification | 18 | 22 |
| Translation input specification | 6 | 5 |
| Retrieval target specification | 5 | 3 |
| Total | 29 | 30 |

The paired audit projects both catalogs over the same 1,838 turns and 1,992 A3 obligations. Eligible candidates increase from 201 to 230 and pending candidates from 71 to 101. Each added eligible candidate belongs to a distinct obligation whose sole ordinary A4 blocker is `method_missing`. There were six eligible additions in the official panel and 23 in the natural panel. The ordinary A4 inventory remains 1,973 pending and 19 refined obligations.

The runner checks that the expanded catalog preserves baseline candidates, bindings, blockers, and the original A3 circuit on every turn. It also verifies that every eligible addition binds same-event nominal evidence and that installed behavior matches the proposed catalog on each affected turn. The stage-local tests exercise missing and competing arguments, interrogative and negative forms, withdrawal of the declarations, and a novel result-kind value produced by the same interpreter.

Run `node libs/planning/eval/service-method-preparation/run.mjs` to reproduce the [paired receipt](receipt.json). Pass `--pack-directory` to use a separate directory containing the pinned knowledge SQLite pack. Run `node --test libs/planning/test/service-method-preparation.test.mjs` for the stage-local controls.
