---
id: "syntax_to_semantics/artifact-revision/ambiguous-name-policy-cannot-select"
stage: "syntax_to_semantics"
family: "artifact-revision"
origin: "eval/stages/artifact-revision-cases.mjs#syntax_to_semantics/artifact-revision/ambiguous-name-policy-cannot-select"
inputOrder: ["turn","directive","object","head","context","story","conflict"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@context turn.context number=5
@story session.artifact kind=story turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."
```

## Request

```sop
@turn turn.input text="Shorten the story."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="story" dependent="the"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=12 end=17 text="story"
@conflict sem.artifact_name name=story match=any
```

## Result

### Variant 1

```sop
# empty
```
