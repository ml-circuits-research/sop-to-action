# classroom-moon-cards-04

Source: [classroom-moon-cards](../../../../../eval/cases/classroom-moon-cards/chat.md), user turn 4.

## Context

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

### User position 3

```sop
@x0 syntax.clause form=imperative verb="Let" complement=$x1
@x1 syntax.nominal head="'s"
@x3 syntax.clause form=nonfinite verb="start"
@x4 syntax.relation marker="with" from=$x3 to=$x5
@x5 syntax.nominal head="Mars"
@x2 syntax.relation from=$x0 to=$x3
```

### User position 5

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 subject=$x2
@x2 syntax.nominal head="it"
@x3 syntax.clause form=fragment modifier="Just" discourse="please" complement=$x4
@x4 syntax.nominal dependent="the" head="number"
```

## Request

### User position 7

```sop
@x0 syntax.clause form=fragment modifier="Great"
@x1 syntax.nominal dependent="The" dependent="next" head="card"
@x2 syntax.clause form=declarative verb="is" subject=$x1
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal head="Mercury"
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
