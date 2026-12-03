# nero-era-01

Source: [nero-era](../../../../../eval/cases/nero-era/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative auxiliary="'m" verb="reading" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="a" head="book"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal dependent="the" dependent="Julio" dependent="Claudian" head="dynasty"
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
