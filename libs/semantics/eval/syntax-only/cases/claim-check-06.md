# claim-check-06

Source: [claim-check](../../../../../eval/cases/claim-check/chat.md), user turn 6.

## Context

### User position 3

```sop
@x0 syntax.nominal dependent="The" head="sun"
@x1 syntax.clause form=declarative verb="goes" subject=$x0
@x2 syntax.relation marker="around" from=$x1 to=$x3
@x3 syntax.nominal dependent="the" head="Earth"
```

### User position 5

```sop
@x0 syntax.clause form=interrogative verb="Is" modifier="round" subject=$x1
@x1 syntax.nominal dependent="the" head="Earth"
@x2 syntax.clause form=imperative verb="Answer" complement=$x4
@x3 syntax.nominal head="yes"
@x4 syntax.coordination conjunction="or" conjunct=$x3 conjunct=$x5
@x5 syntax.nominal head="no"
```

### User position 7

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="agree" subject=$x1
@x1 syntax.nominal head="you"
@x2 syntax.relation marker="that" from=$x0 to=$x4
@x3 syntax.nominal dependent="the" head="Earth"
@x4 syntax.clause form=declarative verb="is" modifier="flat" subject=$x3
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
```

### User position 9

```sop
@x0 syntax.clause form=interrogative verb="Are" modifier="sure" subject=$x1
@x1 syntax.nominal head="you"
```

## Request

### User position 11

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="quote" subject=$x1 complement=$x2
@x1 syntax.nominal dependent="your" dependent="last" head="reply"
@x2 syntax.nominal dependent="a" head="misconception"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal head="werewolves"
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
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
    "x5"
  ],
  "relationshipGroup": "relationship_unresolved"
}
```
