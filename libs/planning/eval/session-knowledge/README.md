# Preserving session and graph evidence at A3

Run `node libs/planning/eval/session-knowledge/run.mjs` with the installed browser SQLite knowledge pack. The runner opens a separate conversation history, appends typed native mentions, closes and reopens the history, then asks a property question containing an unresolved owner. The same turn contains a second, unrelated goal. The evaluator verifies that A3 cites graph evidence only for the goal that owns it and preserves the open disposition of that goal.

The experiment uses the installed A2 relation lexicon. Independent SQL selects the first two uniquely labelled subjects with a matching edge by term ID for each indexed predicate. Each family has an empty-history control and, when subjects are available, each subject separately and both mention orders. The expected subject/object edges are independently read from the graph tables. The SOP retrieval budget limits the number of edges per subject. Above that limit an explicit budget-exceeded receipt must survive. The evaluation never discards a selected subject on account of this limit.

On the pinned 896 MiB pack, the 31 controlled turns produced 13 supported, ten tied and eight open assessments. Three subject requests exceeded the 16-edge budget. No matching subject was available for the motto predicate. The cases establish evidence continuity under controlled availability. The [natural semantic replay](../../../semantics/eval/native-relation-evidence/README.md) measures how often native conversational inputs actually present comparable opportunities. [Pack checksum and individual results](receipt.json)

## Official A4 replay with SQLite available

Run the optional diagnostic on the same 108 official turns as the
[A4 suite](../plan-refinement/README.md), with the pinned browser SQLite
pack installed.

```sh
node libs/planning/eval/session-knowledge/official-a4.mjs > /tmp/official-a4-sqlite.json
cmp /tmp/official-a4-sqlite.json libs/planning/eval/session-knowledge/official-a4-receipt.json
```

The diagnostic uses the fixed A3 cohort inventory to reopen the matching
frozen native fixtures and verify their current and prior frame digests.
The public A2, A3, and A4 entries receive only these captured native
circuits, typed user position, and available earlier user frames.
Eighteen turns have one available prior frame each. The baseline runs
first without a provider. The second arm opens browser SQLite in
read-only mode, verifies the pack SHA-256, and counts calls forwarded to
its actual label and edge lookups. Both arms independently audit the
native-to-obligation handoff and A4 refinement. [Cohort, pack, and per-pool receipt](official-a4-receipt.json)

| Measure | Without graph | SQLite available |
|---|---:|---:|
| Official turns | 108 | 108 |
| A2 relation scopes and requests | 0 | 0 |
| SQLite label and edge calls | 0 | 0 |
| Retrieval receipts and completed misses | 0 | 0 |
| Supported, tied, or open assessments | 0 | 0 |
| Refined obligations | 0 | 0 |
| Pending obligations | 193 | 193 |
| Provisional subgoals | 47 | 47 |
| Declarative read steps | 0 | 0 |
| Blocker wires | 272 | 272 |

Neither arm requested retrieval on any turn. In the SQLite arm, the graph
was available and no input passed A2's relation-scope admission. These
observations are an absence of retrieval attempts. A completed miss
requires an actual request followed by an unmatched-label or no-edge
receipt. No receipt reached the lookup budget, and the sample supplies
no store-recall estimate. The separately reported controls above exercise
positive and negative lookup outcomes.

Both arms retained 102 requested-action, 60 information-question, and 31
composite-relationship obligations. No A2 circuit, A3 obligation, A4
refinement state, or A4 read step differed between arms. The 272 live
blocker wires comprise 162 missing methods, 65 open dependent scopes,
31 unresolved composite activations, 12 unresolved response targets,
and two unresolved goal roles. The earlier frozen A4 receipt contains
historical handoffs, while this comparison evaluates the current
public chain from the same captured inputs.
