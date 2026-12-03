---
id: "syntax_to_semantics/artifact-revision/competing-numbered-contexts-cannot-license-commitment"
stage: "syntax_to_semantics"
family: "artifact-revision"
origin: "eval/stages/artifact-revision-cases.mjs#syntax_to_semantics/artifact-revision/competing-numbered-contexts-cannot-license-commitment"
inputOrder: ["turn","directive","object","head","context","story","other_context"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@context turn.context number=5
@story session.artifact kind=story turn=4 reply_id="delivered" evidence_id="verified" text="Rain fell. The nest stayed dry."
@other_context turn.context number=5
```

## Request

```sop
@turn turn.input text="Shorten it."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="it"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=1 last=1 start=8 end=10 text="it"
```

## Result

### Variant 1

```sop
@m sem.mention turn=$turn nominal=$object span=$head form=$sem.forms.1 role=referent token="it"
@target sem.artifact_target span=$head match=any selector=$m
```
