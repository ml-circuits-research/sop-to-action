# social-not-facts-01

Source: [social-not-facts](../../../../../eval/cases/social-not-facts/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.clause form=declarative discourse="Hi" verb="am" modifier="Vlad" subject=$x1
@x1 syntax.nominal head="I"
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
