# math-utility-20

Source: [math-utility](../../../../../eval/cases/math-utility/chat.md), user turn 20.

## Context

### User position 31

```sop
@x0 syntax.clause form=imperative discourse="Okay" verb="let" complement=$x1
@x1 syntax.nominal head="me"
@x3 syntax.clause form=nonfinite verb="get" modifier="back" complement=$x4
@x4 syntax.nominal dependent="the" dependent="three" dependent="key" head="numbers"
@x5 syntax.relation marker="in" from=$x3 to=$x6
@x6 syntax.nominal dependent="one" head="place"
@x2 syntax.relation from=$x0 to=$x3
```

### User position 33

```sop
@x0 syntax.clause form=fragment modifier="Just" modifier="quickly" discourse="please" complement=$x1
@x1 syntax.nominal dependent="the" head="figures"
```

### User position 35

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" subject=$x2
@x2 syntax.nominal dependent="18" head="%"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="250"
@x5 syntax.clause form=imperative verb="Answer" complement=$x0
@x6 syntax.relation marker="with" from=$x5 to=$x7
@x7 syntax.nominal dependent="only" dependent="the" head="number"
```

### User position 37

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" subject=$x3
@x2 syntax.nominal head="12"
@x3 syntax.coordination conjunction="+" conjunct=$x2 conjunct=$x4
@x4 syntax.nominal head="8)*3-4? Answer"
@x5 syntax.relation marker="with" from=$x4 to=$x6
@x6 syntax.nominal dependent="only" dependent="the" head="number"
@x7 syntax.clause form=fragment complement=$x0
```

## Request

### User position 39

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="100" head="kilometres"
@x3 syntax.relation marker="in" from=$x2 to=$x4
@x4 syntax.nominal head="miles"
@x5 syntax.clause form=imperative verb="Answer"
@x6 syntax.relation marker="with" from=$x5 to=$x7
@x7 syntax.nominal dependent="only" dependent="the" head="number"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "multiple-matrices",
  "matrixClauses": [
    "x1",
    "x5"
  ],
  "relationshipGroup": "relationship_unresolved"
}
```
