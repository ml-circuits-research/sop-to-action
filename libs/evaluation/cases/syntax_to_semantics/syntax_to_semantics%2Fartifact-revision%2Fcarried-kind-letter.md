---
id: "syntax_to_semantics/artifact-revision/carried-kind-letter"
stage: "syntax_to_semantics"
family: "artifact-revision"
origin: "eval/stages/artifact-revision-cases.mjs#syntax_to_semantics/artifact-revision/carried-kind-letter"
inputOrder: ["turn","directive","object","head","context","story","description"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@context turn.context number=5
@story session.artifact kind=letter turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."
@description session.artifact kind=description turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."
```

## Request

```sop
@turn turn.input text="Shorten the letter."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="letter" dependent="the"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=12 end=18 text="letter"
```

## Result

### Variant 1

```sop
@target sem.artifact_target span=$head match=exact kind=letter
@candidate sem.artifact_candidate turn=$turn context=$context target=$target artifact=$story
@reference sem.artifact_reference turn=$turn context=$context target=$target candidate=$candidate artifact=$story
```
