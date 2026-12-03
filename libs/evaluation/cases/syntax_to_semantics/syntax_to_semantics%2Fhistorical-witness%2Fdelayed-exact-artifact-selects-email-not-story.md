---
id: "syntax_to_semantics/historical-witness/delayed-exact-artifact-selects-email-not-story"
stage: "syntax_to_semantics"
family: "historical-witness"
origin: "authored historical witness boundary case"
resultPolicy: "constraints"
variants: []
---

## Context

```sop
@mail session.artifact kind=email turn=2 reply_id="sent-draft" evidence_id="mail-source" text="The room is booked. Bring the sign-in sheets."
@story session.artifact kind=story turn=2 reply_id="sent-story" evidence_id="story-source" text="The bird waited. The wind fell."
@archive session.history_view source_turn=2 current_turn=7 input=$mail input=$story
```

## Request

```sop
@turn turn.input text="Shorten the email."
@directive syntax.clause form=imperative verb="Shorten" complement=$object
@object syntax.nominal head="email" dependent="the"
@head turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=12 end=17 text="email"
@context turn.context number=7
```

## Result

### Required

```sop
@wanted sem.artifact_reference turn=$turn context=$context artifact=$mail
```

### Forbidden

```sop
@wrong sem.artifact_reference artifact=$story
```
