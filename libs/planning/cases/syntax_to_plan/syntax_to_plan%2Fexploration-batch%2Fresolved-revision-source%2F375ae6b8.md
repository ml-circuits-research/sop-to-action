---
id: "syntax_to_plan/exploration-batch/resolved-revision-source/375ae6b8"
stage: "syntax_to_plan"
family: "resolved-revision-source"
origin: "authored historical witness boundary case; intervention removes sem.artifact_reference with its dependent input closure"
resultPolicy: "exploration"
expectation: "negative"
---

## Context

```sop
@story session.artifact kind=story turn=4 reply_id="sent-story" evidence_id="story-source" text="The bird waited. The wind fell."
@view session.history_view source_turn=4 current_turn=10 input=$story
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
```

## Checks

### Forbidden

```sop
@unlicensed plan.extract_goal
```
