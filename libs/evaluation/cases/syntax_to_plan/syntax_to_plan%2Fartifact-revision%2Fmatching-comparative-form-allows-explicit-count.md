---
id: "syntax_to_plan/artifact-revision/matching-comparative-form-allows-explicit-count"
stage: "syntax_to_plan"
family: "artifact-revision"
origin: "eval/stages/artifact-revision-cases.mjs#syntax_to_plan/artifact-revision/matching-comparative-form-allows-explicit-count"
inputOrder: ["turn","directive","object","head","context","sem.forms.1","m","story","revision-form","request","target","candidate","reference","count","limit"]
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
@directive syntax.clause form=imperative verb="Make" complement=$object modifier="Shorter"
@object syntax.nominal head="it"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=1 last=1 start=8 end=10 text="it"
@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it"
@m sem.mention turn=$turn nominal=$object span=$head form=$sem.forms.1 role=referent token="it"
@revision-form sem.artifact_revision_form verb="make" modifier="shorter" operation=shorten
@request sem.artifact_request turn=$turn source=$directive object=$object form=$revision-form operation=shorten
@target sem.artifact_target span=$head match=any selector=$m request=$request
@candidate sem.artifact_candidate turn=$turn context=$context target=$target artifact=$story
@reference sem.artifact_reference turn=$turn context=$context target=$target candidate=$candidate artifact=$story
@count syntax.nominal head="sentence" dependent="one"
@limit syntax.relation from=$directive to=$count marker="to"
```

## Result

### Variant 1

```sop
@goal plan.extract_goal source=$directive passage=$story reference=$reference strict_reduction=true mode=exact limit=1
```
