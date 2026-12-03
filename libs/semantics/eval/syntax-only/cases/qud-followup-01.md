# qud-followup-01

Source: [qud-followup](../../../../../eval/cases/qud-followup/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative auxiliary="'m" verb="making" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="three" head="slides"
@x3 syntax.relation attachment=ambiguous marker="on" from=$x1 to=$x4
@x4 syntax.nominal head="planets"
@x5 syntax.relation marker="for" from=$x1 to=$x6
@x6 syntax.nominal dependent="a" dependent="primary" head="class"
@x7 syntax.relation marker="of" from=$x6 to=$x8
@x8 syntax.nominal dependent="nine" dependent="year" head="olds"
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
