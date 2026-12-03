# repeat-compliment-11

Source: [repeat-compliment](../../../../../eval/cases/repeat-compliment/chat.md), user turn 11.

## Context

### User position 13

```sop
@x0 syntax.clause form=declarative discourse="Sorry" verb="woke" modifier="up" subject=$x1
@x1 syntax.nominal dependent="the" head="baby"
```

### User position 15

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="repeat" subject=$x1 complement=$x2
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="yourself"
@x3 syntax.relation marker="in" from=$x0 to=$x4
@x4 syntax.nominal dependent="this" head="conversation"
@x5 syntax.clause form=imperative verb="Answer" complement=$x7
@x6 syntax.nominal head="yes"
@x7 syntax.coordination conjunction="or" conjunct=$x6 conjunct=$x8
@x8 syntax.nominal head="no"
```

### User position 17

```sop
@x0 syntax.clause form=interrogative auxiliary="Did" verb="replies" subject=$x1 complement=$x4
@x1 syntax.nominal head="any"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal head="your"
@x4 syntax.nominal head="quote"
@x6 syntax.nominal dependent="a" dependent="dataset" head="entry"
@x7 syntax.clause form=imperative verb="Answer" complement=$x9
@x8 syntax.nominal head="yes"
@x9 syntax.coordination conjunction="or" conjunct=$x8 conjunct=$x10
@x10 syntax.nominal head="no"
@x5 syntax.relation from=$x4 to=$x6
```

### User position 19

```sop
@x0 syntax.clause form=imperative verb="Answer"
@x1 syntax.relation marker="with" from=$x0 to=$x2
@x2 syntax.nominal dependent="one" head="word"
@x3 syntax.clause form=interrogative verb="were" complement=$x4
@x4 syntax.nominal head="your"
@x6 syntax.clause form=declarative verb="replies" subject=$x4
@x7 syntax.relation marker="about" from=$x6 to=$x8
@x8 syntax.nominal head="you"
@x9 syntax.coordination conjunction="or" conjunct=$x7 conjunct=$x10
@x10 syntax.relation marker="about" from=$x6 to=$x11
@x11 syntax.nominal head="penguins"
@x5 syntax.relation from=$x3 to=$x6
```

## Request

### User position 21

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="15" head="%"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.nominal head="60"
@x5 syntax.nominal dependent="Just" dependent="the" head="number"
@x6 syntax.clause form=fragment complement=$x5
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x1"
  ],
  "relationshipGroup": null
}
```
