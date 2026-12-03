---
id: "syntax_to_semantics/artifact-revision/missing-lexical-evidence-prevents-target"
stage: "syntax_to_semantics"
family: "artifact-revision"
origin: "eval/stages/artifact-revision-cases.mjs#syntax_to_semantics/artifact-revision/missing-lexical-evidence-prevents-target"
inputOrder: ["turn","directive","object","context","story"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@context turn.context number=5
@story session.artifact kind=story turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."
```

## Request

```sop
@turn turn.input text="Shorten it."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="it"
```

## Result

### Variant 1

```sop
# empty
```
