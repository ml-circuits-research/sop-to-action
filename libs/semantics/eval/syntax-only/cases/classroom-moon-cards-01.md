# classroom-moon-cards-01

Source: [classroom-moon-cards](../../../../../eval/cases/classroom-moon-cards/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.clause form=fragment discourse="Hi" complement=$x1
@x1 syntax.nominal head="Olivaw"
@x2 syntax.nominal head="I"
@x3 syntax.clause form=declarative auxiliary="'m" verb="making" subject=$x2 complement=$x4
@x4 syntax.nominal dependent="a" dependent="planet" head="quiz"
@x5 syntax.relation marker="for" from=$x4 to=$x6
@x6 syntax.nominal dependent="my" head="class"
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
