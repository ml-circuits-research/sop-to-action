# introduction-story-and-math-13

Source: [introduction-story-and-math](../../../../../eval/cases/introduction-story-and-math/chat.md), user turn 13.

## Context

### User position 17

```sop
@x0 syntax.nominal head="what"
@x1 syntax.clause form=interrogative auxiliary="did" modifier="just" verb="asked" complement=$x0 complement=$x3 subject=$x2
@x2 syntax.nominal head="I"
@x3 syntax.nominal head="you"
@x4 syntax.relation marker="to" from=$x1 to=$x5
@x5 syntax.clause form=nonfinite verb="do" subject=$x3
@x6 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x8
@x7 syntax.nominal head="you"
@x8 syntax.clause form=declarative verb="refused" subject=$x7
```

### User position 19

```sop
@x0 syntax.clause form=imperative verb="Make" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="a" head="story"
@x3 syntax.relation marker="for" from=$x2 to=$x4
@x4 syntax.nominal head="childern"
@x5 syntax.relation attachment=ambiguous marker="about" from=$x0 to=$x6
@x6 syntax.nominal dependent="some" head="rabbits"
```

### User position 21

```sop
@x0 syntax.nominal head="what"
@x1 syntax.nominal head="you"
@x2 syntax.clause form=declarative verb="cna" subject=$x1
@x4 syntax.clause form=nonfinite modifier="really" verb="do" complement=$x0
@x3 syntax.relation from=$x2 to=$x4
```

### User position 23

```sop
@x0 syntax.nominal head="what"
@x1 syntax.nominal head="you"
@x2 syntax.clause form=interrogative auxiliary="can" verb="do" complement=$x0 subject=$x1
@x3 syntax.relation marker="for" from=$x2 to=$x4
@x4 syntax.nominal head="me"
```

## Request

### User position 25

```sop
@x0 syntax.clause form=imperative verb="tell" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="a" dependent="random" head="fact"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "single-imperative",
  "matrixClauses": [
    "x0"
  ],
  "relationshipGroup": null
}
```
