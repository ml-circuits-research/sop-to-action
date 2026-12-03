# animals-penguins-01

Source: [animals-penguins](../../../../../eval/cases/animals-penguins/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.nominal dependent="My" head="kid"
@x2 syntax.nominal head="Noah"
@x3 syntax.clause form=declarative verb="has" subject=$x0 complement=$x4
@x4 syntax.nominal dependent="a" dependent="school" head="project"
@x5 syntax.relation marker="on" from=$x4 to=$x6
@x6 syntax.nominal dependent="flightless" head="birds"
@x7 syntax.clause form=interrogative modifier="Where" modifier="even" auxiliary="do" verb="start" subject=$x8
@x8 syntax.nominal head="we"
@x1 syntax.relation from=$x0 to=$x2
@x9 syntax.coordination conjunct=$x3 conjunct=$x7
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "no_licensed_goal",
  "structure": "coordinated-request-forms",
  "matrixClauses": [],
  "relationshipGroup": null
}
```
