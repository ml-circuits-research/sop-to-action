---
id: "syntax_to_semantics/artifact-revision/kind-mismatch-cannot-resolve"
stage: "syntax_to_semantics"
family: "artifact-revision"
origin: "eval/stages/artifact-revision-cases.mjs#syntax_to_semantics/artifact-revision/kind-mismatch-cannot-resolve"
inputOrder: ["turn","directive","object","head","context","description"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@context turn.context number=5
@description session.artifact kind=description turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."
```

## Request

```sop
@turn turn.input text="Shorten the last story."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="story" dependent="the" dependent="last"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=3 last=3 start=17 end=22 text="story"
```

## Result

### Variant 1

```sop
@target sem.artifact_target span=$head match=exact kind=story
```
