# workshop-edit-sequence-01

Source: [workshop-edit-sequence](../../../../../eval/cases/workshop-edit-sequence/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.clause form=imperative verb="Proofread" complement=$x1
@x1 syntax.nominal head="this"
@x2 syntax.coordination conjunction="then" conjunction="then" conjunct=$x0 conjunct=$x3 conjunct=$x5 conjunct=$x8
@x3 syntax.clause form=imperative verb="extract" complement=$x4
@x4 syntax.nominal dependent="the" head="numbers"
@x5 syntax.clause form=imperative verb="outline" complement=$x6
@x6 syntax.nominal head="it"
@x7 syntax.nominal head="we"
@x8 syntax.clause form=declarative verb="found" subject=$x7 complement=$x9
@x9 syntax.nominal dependent="18" head="bolts"
@x10 syntax.nominal dependent="the" head="shelf"
@x11 syntax.clause form=declarative verb="was" modifier="dusty" subject=$x10
@x12 syntax.nominal head="we"
@x13 syntax.clause form=declarative verb="counted" subject=$x12 complement=$x14
@x14 syntax.nominal dependent="43" head="washers"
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
