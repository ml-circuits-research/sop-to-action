---
id: "session_export/historical-witness/failure-text-alone-cannot-establish-scope-boundary"
stage: "session_export"
family: "historical-witness"
origin: "authored historical witness boundary case"
variants: [{"name":"No new public claim","mode":"exact"}]
---

## Context

```sop
@context turn.context number=8
@turn turn.input text="Write an email to Noor about the meeting."
@template cnl.template status=document_unavailable pattern="I could not complete that email."
```

## Request

```sop
@ask syntax.clause form=imperative verb="Write" complement=$email
@email syntax.nominal head="email"
@goal plan.document_goal request=$turn clause=$ask artifact=$email format=email
@reply chat.reply text="I could not complete that email." result=document_unavailable source=$turn template=$template
```

## Result

### Variant 1

```sop
# empty
```
