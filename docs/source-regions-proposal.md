---
title: Source regions before semantic interpretation
---

# Source regions before semantic interpretation

The source-first implementation establishes quote boundaries before semantic rules propose action and presentation roles. The earlier quoted-data experiment required an interior nominal before it could recognize a literal. That experiment exposed failures in admission even when the downstream tools could perform the requested transformation. [Earlier quoted-data evaluation](literal-ownership.md)

## Physical source evidence

`source_analysis` runs before `syntax_to_semantics` in the twelve-stage runtime. It reads the unchanged turn, original syntax, lexical occurrences and the SOP delimiter policy. The native scanner handles paired delimiters, nesting, escaping, whitespace and resource bounds. Operation vocabulary and role assignments are defined in SOP.

| Evidence | Contract |
| --- | --- |
| Scan result | Full original text, policy, status and ordered inventories. |
| Literal region | Original turn, query and policy. The body and enclosing delimiters have separate UTF-16 intervals. Literal identity comes from the turn and enclosing interval. |
| Command tape | Ordered outside words and punctuation, with one opaque item per top-level quoted region. |
| Occurrence snapshot | Exact original lexical occurrence and its owner-field inventory, classified as outside, within one literal, crossing a boundary or unverified. |

The installed policy recognizes straight and curly double quotes. It treats a nested quote as part of its containing literal and preserves the original body bytes. Nested quotes do not create additional command positions. Mismatched or unsupported delimiters leave the source-form interpretation unresolved. When a supplied-passage envelope is present, this scanner excludes the turn from the quoted-action method. The passage retains its own source contract.

An interior word such as “Reply” cannot govern an answer-format instruction. If a reader field crosses a delimiter, a candidate outside instruction needs an independently attested outside token at its proposed boundary. The original syntax and any unverified placements remain available as context.

## Declared source forms

The installed forms cover affirmative quoted repetition, reversal and counting. Declarations specify ordered slots for the governing verb, literal roles, relation markers, a declared wrapper, and applicable polite words and punctuation. Repeat and Reverse share a one-argument form. Count's two-argument forms use the same matcher with an explicit source and search-term mapping.

The matcher advances one source position for each required slot. A complete interpretation accounts for the entire outside tape and every opaque operand used by the form. An extra operation or unrecognized option leaves a typed residual. Complete interpretations that agree on the operation and exact ordered literal intervals share one goal with their provenance. Conflicting complete interpretations leave no goal.

A reader may return a nominal, a coordination, a fragment or an empty parse for the same quoted payload. A complete source form can still emit a `plan.text_goal` linked to `sem.source_application` and `ground.source_tape_seal`. It needs no invented `syntax.clause`. The syntax-backed method remains available when its own evidence closes. A separate formatter suffix remains outside the source-only forms. Existing independently grounded syntax-backed formatting remains available.

## Independent checks and limits

For a nominated source application, `expression_analysis` repeats the physical scan against the same original input inventory. `expression_validation` checks the separately scoped scans, exact turn text, tape order, literal intervals and lexical tuples. Planning reconstructs the declared form and compares the current raw turn, tape, syntax inventory and original occurrence fields against the seals before forming a tool goal. A receipt identifies which operation ran. Content equality comes from the source and tuple checks. [Wire contracts](wire-reference.md#source-regions-and-literal-forms)

The scanner bounds a turn at 16,000 UTF-16 code units, 64 top-level literal regions and 512 outside tape atoms. It separately bounds original syntax owners and lexical occurrences at 512 each. The installed delimiter policy allows nesting to depth eight. The declared budgets are 1,024 graph firings in `expression_validation` and 2,048 in `syntax_to_plan`.

An earlier stage replay of Repeat with 500 aligned nominal heads took about 113 seconds to return the exact 3,999 UTF-16 code units. The unreleased optimized matcher returned the same body in 3.097 seconds under the current declared budgets. Validation took 0.518 seconds and planning took 0.923 seconds.

In a separate paired N500 replay using identical SOP, the matcher at `04df649` took 125.44 seconds and the optimized matcher took 3.01 seconds. Validation fell from 60.74 seconds to 0.596 seconds with 513 firings. Planning fell from 62.94 seconds to 0.905 seconds with 1,535 firings. The paired runs matched the full circuit, stage firings and witnesses, turn metadata and reply exactly. Seven mixed differential cases also matched exactly. The shared SOP digest was `31da20efbb80f618294ee508afdb9ff2473246aa55f88b6fbf00b32f7c14fd77`. These checks measure matcher behavior on the replayed inputs. Scaling to larger or structurally different circuits remains open. [Stress replay runner](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/source-region-transfer/stress.mjs)

## Frozen transfer results

The current candidate was compared with `99cc180` on identical saved reader outputs and independent typed inputs. Exact positive delivery rose from 5/19 to 15/19 on the live-captured panel and from 2/10 to 8/10 on the typed panel. All 15 live unformatted positives delivered. The four live and two typed formatter variants still failed before source-form authority. [Frozen panel and reproduction](https://github.com/ml-circuits-research/sop-to-action/tree/main/eval/fixtures/source-region-transfer)

Controls against the original gold moved from 9/9 to 8/9 live and from 4/4 to 3/4 typed. The candidate repeated the exact outer payload in the balanced nested-quote control in each stratum. No inner command ran. The oracle expected abstention, so these results remain control failures under the frozen rubric.

On the earlier literal-ownership panel, a development replay with provenance-aware checks and the original answer gold rose from 5/20 to 16/20 live and from 1/8 to 7/8 typed. No previously correct tool delivery was lost under that check. The earlier regression and its original oracle remain part of the record. These panels measure bounded quoted actions. Broad dialogue performance requires separate evaluation. [Earlier literal-ownership results](literal-ownership.md)

The matcher comparison is reproducible with the [stress runner](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/source-region-transfer/stress.mjs). The [saved receipts](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/fixtures/source-region-transfer/stress-results.json) distinguish the large paired comparison from the fresh short comparisons and exact 3,999-unit run.
