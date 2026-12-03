# myth-busting-01

Source: [myth-busting](../../../../../eval/cases/myth-busting/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.nominal dependent="Family" head="picnic"
@x1 syntax.clause form=fragment modifier="tomorrow" complement=$x0
@x2 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x4
@x3 syntax.nominal dependent="my" head="aunt"
@x4 syntax.clause form=declarative verb="has" subject=$x3 complement=$x5
@x5 syntax.nominal head="opinions"
@x6 syntax.relation marker="about" from=$x5 to=$x8
@x7 syntax.nominal head="food"
@x8 syntax.coordination conjunction="and" conjunct=$x7 conjunct=$x9
@x9 syntax.nominal head="health"
@x10 syntax.clause form=imperative verb="Help" complement=$x11
@x11 syntax.nominal head="me"
@x13 syntax.clause form=nonfinite verb="settle" complement=$x14
@x14 syntax.nominal dependent="a" head="few"
@x12 syntax.relation from=$x10 to=$x13
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-clause-attachment",
  "matrixClauses": [
    "x10"
  ],
  "relationshipGroup": null
}
```
