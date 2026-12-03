# Incomplete comparison transfer

This replay chains Result-to-Reply and Realization across independently authored case families. It checks each displayed label and found value against its own result, each result against its ordered pair step, and the reply source against the comparison wire. The expected incomplete phrasing was declared before the catalog changes.

```sh
node libs/realization/eval/incomplete-comparison-transfer/run.mjs
```

All 25 incomplete cases now explicitly signal an incomplete comparison and explain each missing, ambiguous, or unavailable side without exposing status atoms in the reply. Actual result statuses, outcome, found values, and both role bindings remained intact. All ten complete replies stayed byte-for-byte identical.

These controlled inputs exercise the comparison family. The separate 1,368-turn saved-syntax cohort contained no incomplete comparisons, so the transfer result establishes no gain on that cohort. The paired receipts are in [results.json](results.json).
