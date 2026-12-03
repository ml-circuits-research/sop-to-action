---
id: "syntax_to_semantics/historical-witness/unlisted-email-is-not-a-revision-source"
stage: "syntax_to_semantics"
family: "historical-witness"
origin: "authored historical witness boundary case"
variants: [{"name":"No new public claim","mode":"exact"}]
---

## Context

```sop
@mail session.artifact kind=email turn=2 reply_id="sent-draft" evidence_id="mail-source" text="The room is booked. Bring the sign-in sheets."
@story session.artifact kind=story turn=2 reply_id="sent-story" evidence_id="story-source" text="The bird waited. The wind fell."
@archive session.history_view source_turn=2 current_turn=7 input=$story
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

### Variant 1

```sop
# empty
```
