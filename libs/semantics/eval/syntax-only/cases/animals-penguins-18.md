# animals-penguins-18

Source: [animals-penguins](../../../../../eval/cases/animals-penguins/chat.md), user turn 18.

## Context

### User position 27

```sop
@x0 syntax.nominal head="Which"
@x1 syntax.clause form=interrogative verb="is" modifier="faster" subject=$x0
@x2 syntax.relation marker="on" from=$x1 to=$x3
@x3 syntax.nominal head="land"
@x5 syntax.nominal dependent="an" head="ostrich"
@x6 syntax.coordination conjunction="or" conjunct=$x5 conjunct=$x7
@x7 syntax.nominal dependent="a" head="duck"
@x4 syntax.relation from=$x0 to=$x6
```

### User position 29

```sop
@x0 syntax.clause form=interrogative auxiliary="Could" verb="survive" subject=$x1
@x1 syntax.nominal dependent="a" head="penguin"
@x2 syntax.relation marker="in" from=$x0 to=$x3
@x3 syntax.nominal dependent="a" head="desert"
```

### User position 31

```sop
@x0 syntax.nominal head="Noah"
@x1 syntax.clause form=declarative verb="wants" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="the" dependent="three" head="facts"
@x3 syntax.nominal head="he"
@x5 syntax.clause form=declarative auxiliary="should" verb="put" subject=$x3
@x6 syntax.relation marker="on" from=$x5 to=$x7
@x7 syntax.nominal dependent="his" head="poster"
@x4 syntax.relation from=$x2 to=$x5
```

### User position 33

```sop
@x0 syntax.nominal head="He"
@x1 syntax.clause form=declarative auxiliary="'s" verb="asking" subject=$x0 complement=$x2
@x2 syntax.nominal head="me"
@x3 syntax.relation marker="to" from=$x1 to=$x4
@x4 syntax.clause form=nonfinite modifier="double" verb="check" complement=$x5
@x5 syntax.nominal head="them"
@x6 syntax.relation marker="with" from=$x4 to=$x7
@x7 syntax.nominal head="you"
```

## Request

### User position 35

```sop
@x0 syntax.clause form=interrogative auxiliary="Can" verb="fly" subject=$x1 complement=$x2
@x1 syntax.nominal head="penguins"
@x2 syntax.nominal head="Answer"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="one" head="word"
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
@x5 syntax.relation from=$x4 to=$x7
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "single-interrogative",
  "matrixClauses": [
    "x0"
  ],
  "relationshipGroup": null
}
```
