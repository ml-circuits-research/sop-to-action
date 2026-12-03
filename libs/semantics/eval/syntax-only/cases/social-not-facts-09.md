# social-not-facts-09

Source: [social-not-facts](../../../../../eval/cases/social-not-facts/chat.md), user turn 9.

## Context

### User position 9

```sop
@x0 syntax.clause form=fragment discourse="Thanks"
```

### User position 11

```sop
@x0 syntax.nominal head="You"
@x1 syntax.clause form=declarative verb="are" negation="not" modifier="that" modifier="stupid" modifier="after" modifier="all" subject=$x0
```

### User position 13

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="replies" subject=$x1
@x1 syntax.nominal head="any"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal dependent="your" dependent="last" head="five"
@x5 syntax.clause form=nonfinite verb="talk"
@x6 syntax.relation marker="about" from=$x5 to=$x7
@x7 syntax.nominal head="cats"
@x8 syntax.clause form=imperative verb="Answer" complement=$x10
@x9 syntax.nominal head="yes"
@x10 syntax.coordination conjunction="or" conjunct=$x9 conjunct=$x11
@x11 syntax.nominal head="no"
@x4 syntax.relation from=$x0 to=$x5
```

### User position 15

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="replies" subject=$x1 complement=$x5
@x1 syntax.nominal head="any"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="your"
@x4 syntax.nominal dependent="mention" head="Pokemon"
@x5 syntax.coordination conjunction="or" conjunct=$x4 conjunct=$x6
@x6 syntax.nominal dependent="a" head="game"
@x7 syntax.clause form=imperative verb="Answer" complement=$x9
@x8 syntax.nominal head="yes"
@x9 syntax.coordination conjunction="or" conjunct=$x8 conjunct=$x10
@x10 syntax.nominal head="no"
```

## Request

### User position 17

```sop
@x0 syntax.clause form=imperative verb="Answer"
@x1 syntax.relation marker="with" from=$x0 to=$x2
@x2 syntax.nominal dependent="one" head="word"
@x3 syntax.clause form=interrogative verb="were" complement=$x4
@x4 syntax.nominal head="those"
@x6 syntax.clause form=declarative verb="replies" subject=$x4
@x7 syntax.relation marker="about" from=$x6 to=$x8
@x8 syntax.nominal head="you"
@x9 syntax.coordination conjunction="or" conjunct=$x7 conjunct=$x10
@x10 syntax.relation marker="about" from=$x6 to=$x11
@x11 syntax.nominal head="animals"
@x5 syntax.relation from=$x3 to=$x6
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
    "x3"
  ],
  "relationshipGroup": "relationship_unresolved"
}
```
