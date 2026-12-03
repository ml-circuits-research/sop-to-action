# social-not-facts-02

Source: [social-not-facts](../../../../../eval/cases/social-not-facts/chat.md), user turn 2.

## Context

### User position 1

```sop
@x0 syntax.clause form=declarative discourse="Hi" verb="am" modifier="Vlad" subject=$x1
@x1 syntax.nominal head="I"
```

## Request

### User position 3

```sop
@x0 syntax.nominal head="You"
@x1 syntax.clause form=declarative verb="are" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="a" dependent="good" head="bot"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "no_licensed_goal",
  "structure": "no-request-form",
  "matrixClauses": [],
  "relationshipGroup": null
}
```
