---
title: Supplied editing audit
---

# Supplied editing audit

The frozen replay at `5bdc3b3` includes 1,028 external turn executions across four cohorts and 1,018 distinct case-turn IDs. The denominator covers the external pools separately from the 340 turns in authored cases. The audit found **49 attached-text editing candidates**, or **46 distinct case-turns**. These are manually verified opportunities to bind an editing source. All 49 returned `unsupported` and emitted zero plan outputs.

| Cohort | External turns | Admitted edits | Explicit colon | Verified quoted source | Isolated final-line edit directive |
| --- | ---: | ---: | ---: | ---: | ---: |
| WildBench | 16 | 0 | 0 | 0 | 0 |
| WildChat `general-transfer-01` | 332 | 9 | 5 | 1 | 4 |
| WildChat `conversation-transfer-02` | 333 | 2 | 8 | 1 | 1 |
| WildChat `witnessed-context-03` | 347 | 7 | 6 | 2 | 3 |

The audit rechecked all 24 recorded admission slices against the original turns. Eighteen requested a wording-preserving edit. Six asked for a fictional alteration, two poster adaptations, two vocabulary-generation tasks, or a video summary for which the user supplied only a title. No verified extractive-summary passage turned up in the inspected summary requests.

Among the 18 admitted editing turns, 17 emitted a `sem.supplied_directive` and grounded `ground.edit_request`. Fifteen also grounded `ground.edit_target`. Zero reached `plan.edit_goal`. Two admissions put an email salutation in the directive region (`1522434:1` and `1421580:2`). The captured body starts after the salutation, so a whole-email edit needs the original opening as a protected unit.

The 31 remaining candidates had an explicit colon, a verified single quoted source, or a separate final-line editing instruction. The current program carried no edit passage for these cases. Original lexical spans aligned an editing verb to its clause outside the selected body on 27/31 turns, including 17/19 colon, 2/4 quoted, and 8/8 final-line cases. Two quoted cases retained a source region and an outside edit word even when the reader supplied no clause verb. The source-role handoff is the first missing binding for these candidates.

Direct calls to the installed span-edit primitives tested nine local concision or register facets across six admitted turns. Only `1522434:1` changed the body, replacing `haven’t` with `have not`. The other eight trials returned `unchanged`. This measures the current local editing ceiling for those probes. The requested register, new genre, or word count still needs its own verified outcome.

The same cohort also supplies controls. At `2391111:2`, the quoted run-on sentence has mismatched delimiters. At `1521203:1`, the paraphrase instruction has an empty payload. `908010:1` announces a future paragraph, `2607112:1` supplies a video title, and `1616623:1` supplies a citation. At `1927580:1–3`, a user supplies an email, asks for a rephrase, then explicitly retracts formal conversion while retaining proofreading. The replay delivered no artifact to revise. Retaining a verified user source and updating its attached requirements would exercise a different carry contract from revising a delivered artifact.

## Reproduce the replay

Use the saved BrainVSS snapshots from the audit workspace. The pool and seed reproduce the original user turns. The recorded `parseDigest` identifies the exact reader proposals, including admission offsets. Replay checks the installed pool manifest and sampled conversation sequence before running the stages.

| Snapshot in `.cache/supplied-round/` | Sample | `parseDigest` |
| --- | --- | --- |
| `wb.after.syntax.json` | WildBench 10%, `stage-review-v1` | `24743df0b0d8d905940c52b1814d912600ac2847131067991c2cd26a4264d2ba` |
| `wildchat1.after.syntax.json` | WildChat 1%, `general-transfer-01` | `0a9478a4f77d7ecf7230f4f72e3442edf1321fa3ada58e0e1e55e9b3d4323de7` |
| `wildchat2.after.syntax.json` | WildChat 1%, `conversation-transfer-02` | `9ddd3b4acc0bb12b42df6dec9624e96d8f7f643eb9f8ce04308e08b7aa9b1bf4` |
| `fresh.after.syntax.json` | WildChat 1%, `witnessed-context-03` | `6fd80ef2917b2652f34fef4e3f853ca5a6852b4a95bb7151ac71401000628104` |

```sh
for cohort in wb wildchat1 wildchat2 fresh; do
  npm run eval -- --replay-syntax ".cache/supplied-round/$cohort.after.syntax.json" \
    --report ".cache/source-edit-audit/$cohort.json"
done
```

Case keys below use the last component of the WildChat ID followed by the one-based turn number. The admitted group is every recorded admission except `821854:1`, `1522316:1,3`, `2607112:1`, and `1315977:1,2`. The remaining inspected IDs are grouped by their original source boundary.

| Cohort | Colon | Quoted | Final line |
| --- | --- | --- | --- |
| WildChat `general-transfer-01` | `113178:2`, `2557887:1`, `941463:1–3` | `1675421:1` | `1285488:1–3`, `1480267:1` |
| WildChat `conversation-transfer-02` | `2487239:1`, `2424260:1`, `989120:1–2`, `762398:1`, `2721542:2–4` | `1567968:1` | `1257833:1` |
| WildChat `witnessed-context-03` | `2715087:1`, `2194492:1`, `2327398:1`, `2391111:4`, `979144:1`, `1342503:1` | `2391111:1`, `800910:1` | `1285488:1–3` |

To inspect internal binding counts, replay each selected conversation in turn order with `captureStages: true`, returning the saved parse and its admission from the reader. Inspect `syntax_to_semantics` outputs for `sem.supplied_directive`, then `syntax_to_plan` firing additions for `ground.edit_request` and `ground.edit_target`. Use the plan output list for `plan.edit_goal`. The native ceiling uses `scanEdits` and `applyEdits` with the original admitted body, installed edit policy, and declared rule families for the requested facet. [External runner](https://github.com/ml-circuits-research/sop-to-action/blob/main/eval/external/run.mjs) · [Span-edit primitives](https://github.com/ml-circuits-research/sop-to-action/blob/main/libs/execution/src/span-edit.mjs)
