---
id: "syntax_to_semantics/artifact-revision/unknown-noun-cannot-name-an-artifact"
stage: "syntax_to_semantics"
family: "artifact-revision"
origin: "eval/stages/artifact-revision-cases.mjs#syntax_to_semantics/artifact-revision/unknown-noun-cannot-name-an-artifact"
inputOrder: ["turn","directive","object","head","context","story"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@context turn.context number=5
@story session.artifact kind=story turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."
```

## Request

```sop
@turn turn.input text="Shorten the meeting."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="meeting" dependent="the"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=12 end=19 text="meeting"
```

## Result

### Variant 1

```sop
# empty
```
