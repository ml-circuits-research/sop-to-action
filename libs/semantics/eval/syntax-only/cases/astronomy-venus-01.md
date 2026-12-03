# astronomy-venus-01

Source: [astronomy-venus](../../../../../eval/cases/astronomy-venus/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative verb="was" modifier="out" subject=$x0 complement=$x2 complement=$x3
@x2 syntax.nominal head="stargazing"
@x3 syntax.nominal dependent="last" head="night"
@x4 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x6
@x5 syntax.nominal head="Venus"
@x6 syntax.clause form=declarative verb="was" modifier="so" modifier="bright" subject=$x5
@x7 syntax.nominal head="it"
@x9 syntax.clause form=declarative verb="looked" subject=$x7
@x10 syntax.relation marker="like" from=$x9 to=$x11
@x11 syntax.nominal dependent="a" head="lamp"
@x8 syntax.relation from=$x6 to=$x9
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
