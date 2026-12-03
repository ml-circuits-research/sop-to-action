# introspection-06

Source: [introspection](../../../../../eval/cases/introspection/chat.md), user turn 6.

## Context

### User position 3

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative verb="'m" modifier="Ana" subject=$x0
@x2 syntax.nominal head="I"
@x3 syntax.clause form=declarative verb="teach" subject=$x2 complement=$x4
@x4 syntax.nominal dependent="primary" head="school"
@x5 syntax.coordination conjunction="and" conjunct=$x3 conjunct=$x7
@x6 syntax.nominal head="I"
@x7 syntax.clause form=declarative verb="need" subject=$x6 complement=$x8
@x8 syntax.nominal dependent="a" dependent="science" head="topic"
@x9 syntax.relation marker="for" from=$x8 to=$x10
@x10 syntax.nominal dependent="tomorrow" head="morning"
```

### User position 5

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative auxiliary="do" verb="know" complement=$x0 subject=$x2
@x2 syntax.nominal head="you"
```

### User position 7

```sop
@x0 syntax.nominal dependent="Enumerate" head="topics"
@x1 syntax.clause form=fragment complement=$x0
```

### User position 9

```sop
@x0 syntax.nominal head="That"
@x1 syntax.clause form=declarative verb="is" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="more" head="areas"
@x3 syntax.relation marker="than" from=$x2 to=$x5
@x4 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="expected" subject=$x4
@x6 syntax.relation marker="from" from=$x5 to=$x7
@x7 syntax.nominal dependent="a" dependent="small" head="system"
```

## Request

### User position 11

```sop
@x0 syntax.clause form=imperative verb="Tell" complement=$x1
@x1 syntax.nominal head="me"
@x2 syntax.relation attachment=ambiguous marker="about" from=$x0 to=$x3
@x3 syntax.nominal head="Venus"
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
