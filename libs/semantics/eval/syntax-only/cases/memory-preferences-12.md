# memory-preferences-12

Source: [memory-preferences](../../../../../eval/cases/memory-preferences/chat.md), user turn 12.

## Context

### User position 15

```sop
@x0 syntax.nominal head="That"
@x1 syntax.clause form=declarative verb="was" modifier="long" subject=$x0
@x2 syntax.clause form=imperative discourse="Please" verb="keep"
@x3 syntax.nominal head="your"
@x5 syntax.clause form=declarative verb="answers" modifier="short" modifier="on" subject=$x3
@x6 syntax.relation marker="from" from=$x5 to=$x7
@x7 syntax.nominal head="now"
@x9 syntax.clause form=fragment discourse="okay"
@x4 syntax.relation from=$x2 to=$x5
@x8 syntax.relation from=$x2 to=$x9
```

### User position 17

```sop
@x0 syntax.clause form=declarative verb="Got" complement=$x1
@x1 syntax.nominal head="it"
@x2 syntax.clause form=interrogative discourse="So" modifier="why" modifier="blue" verb="is" subject=$x3
@x3 syntax.nominal dependent="the" head="sea"
@x4 syntax.relation marker="in" from=$x2 to=$x5
@x5 syntax.nominal dependent="one" head="line"
```

### User position 19

```sop
@x0 syntax.clause form=fragment modifier="Better" discourse="thanks"
@x1 syntax.clause form=interrogative auxiliary="Do" verb="like" subject=$x2 complement=$x3
@x2 syntax.nominal head="you"
@x3 syntax.nominal head="riddles"
```

### User position 21

```sop
@x0 syntax.clause form=declarative modifier="Here" verb="'s" complement=$x1
@x1 syntax.nominal head="one"
@x2 syntax.nominal head="what"
@x3 syntax.clause form=declarative verb="has" subject=$x2 complement=$x4
@x4 syntax.nominal dependent="a" head="ring"
@x5 syntax.coordination conjunction="but" conjunct=$x3 conjunct=$x7
@x6 syntax.nominal dependent="no" head="finger"
@x7 syntax.clause form=fragment complement=$x6
```

## Request

### User position 23

```sop
@x0 syntax.clause form=fragment discourse="Hmm" complement=$x2
@x1 syntax.nominal dependent="a" head="phone"
@x2 syntax.coordination conjunction="or" conjunct=$x1 conjunct=$x3
@x3 syntax.nominal dependent="a" head="tree"
@x4 syntax.nominal head="Which"
@x5 syntax.clause form=interrogative verb="fits" modifier="better" subject=$x4
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-other-clauses",
  "matrixClauses": [
    "x5"
  ],
  "relationshipGroup": null
}
```
