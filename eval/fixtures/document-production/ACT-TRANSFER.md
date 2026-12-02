# Source-to-act transfer in original writing requests

The selector takes all English single-turn requests in the pinned WildChat pool, excluding the two reserved 1% samples and the eight manually annotated natural documents. Within 900 UTF-16 units it looks for a writing verb followed within 100 characters by a document term, and an explicit asking, requesting, thanking or informing expression. These criteria are independent of execution. Every matching turn is retained. The 11 user turns bind to selection digest `e9993c34c50cccfdc02437ec5e106d61a2609d6f31be6c89aade21b68bc0c11f`.

```sh
node eval/fixtures/document-production/act-transfer.mjs --select
node eval/fixtures/document-production/act-transfer.mjs --record
node eval/fixtures/document-production/act-transfer.mjs
node eval/fixtures/document-production/act-transfer.mjs --runtime /path/to/baseline/sop-to-action
```

The baseline at `c1eb939` produced zero document goals and zero compositions. In the candidate, eight turns produced a document goal, two had an audience role, and zero had a grounded executable act or a delivered composition. Nine of the eleven reader outputs contained a nonfinite asking, requesting, thanking or informing predicate. In four cases, a syntax relation attached such a predicate directly to the clause or nominal of a recognized document goal. This test checks the edge; its presence alone cannot authorize an act with its arguments or constraints missing. The four discourse functions vary in their implementation coverage. Only request acts currently have executable layouts.

Raw syntax stays in the ignored cache. These structural indicators do not grade content or style. The separate frozen document panel compares those properties against human-specified criteria.
