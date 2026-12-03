# nero-era-16

Source: [nero-era](../../../../../eval/cases/nero-era/chat.md), user turn 16.

## Context

### User position 23

```sop
@x0 syntax.clause form=interrogative verb="Was" modifier="already" modifier="old" subject=$x1
@x1 syntax.nominal dependent="the" head="empire"
@x2 syntax.relation marker="when" from=$x0 to=$x4
@x3 syntax.nominal head="he"
@x4 syntax.clause form=declarative verb="ruled" subject=$x3
```

### User position 25

```sop
@x0 syntax.clause form=fragment discourse="Right"
@x1 syntax.clause form=fragment discourse="And" complement=$x2
@x2 syntax.nominal dependent="a" head="republic"
@x3 syntax.nominal head="what"
@x4 syntax.clause form=interrogative verb="is" complement=$x3 subject=$x5
@x5 syntax.nominal head="that"
```

### User position 27

```sop
@x0 syntax.clause form=fragment modifier="Good"
@x1 syntax.nominal head="That"
@x2 syntax.clause form=declarative verb="is" subject=$x1 complement=$x3
@x3 syntax.nominal dependent="the" head="background"
@x4 syntax.nominal head="I"
@x6 syntax.clause form=declarative auxiliary="was" verb="missing" subject=$x4
@x5 syntax.relation from=$x3 to=$x6
```

### User position 29

```sop
@x0 syntax.nominal dependent="One" dependent="last" head="date"
@x1 syntax.relation marker="to" from=$x7 to=$x2
@x2 syntax.clause form=nonfinite verb="be" modifier="sure"
@x3 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="read" modifier="right" subject=$x3 complement=$x6
@x6 syntax.nominal head="you"
@x4 syntax.relation from=$x2 to=$x5
@x7 syntax.clause form=fragment complement=$x0
```

## Request

### User position 31

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="die" subject=$x1
@x1 syntax.nominal head="Nero"
@x2 syntax.relation marker="before" from=$x0 to=$x3
@x3 syntax.nominal dependent="the" head="year"
@x5 syntax.nominal head="100"
@x6 syntax.clause form=imperative verb="Answer"
@x7 syntax.relation marker="with" from=$x6 to=$x8
@x8 syntax.nominal dependent="a" dependent="single" head="word"
@x10 syntax.nominal head="yes"
@x11 syntax.coordination conjunction="or" conjunct=$x10 conjunct=$x12
@x12 syntax.nominal head="no"
@x4 syntax.relation from=$x3 to=$x5
@x9 syntax.relation from=$x8 to=$x11
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "multiple-matrices",
  "matrixClauses": [
    "x0",
    "x6"
  ],
  "relationshipGroup": "relationship_unresolved"
}
```
