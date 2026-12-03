---
id: "syntax_to_plan/historical-witness/old-revision-reference-alone-cannot-authorize-new-plan"
stage: "syntax_to_plan"
family: "historical-witness"
origin: "authored historical witness boundary case"
variants: [{"name":"No new public claim","mode":"exact"}]
---

## Context

```sop
@story session.artifact kind=story turn=4 reply_id="sent-story" evidence_id="story-source" text="The bird waited. The wind fell."
```

## Request

```sop
@turn turn.input text="Shorten it."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="it"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=1 last=1 start=8 end=10 text="it"
@context turn.context number=10
@sem.forms.1 sem.reference_form field=head role=referent resolution=description_focus token="it"
@m sem.mention turn=$turn nominal=$object span=$head form=$sem.forms.1 role=referent token="it"
@revision-form sem.artifact_revision_form verb="shorten" operation=shorten
@request sem.artifact_request turn=$turn source=$directive object=$object form=$revision-form operation=shorten
@target sem.artifact_target span=$head match=any selector=$m request=$request
@candidate sem.artifact_candidate turn=$turn context=$context target=$target artifact=$story
@reference sem.artifact_reference turn=$turn context=$context target=$target candidate=$candidate artifact=$story
```

## Result

### Variant 1

```sop
# empty
```
