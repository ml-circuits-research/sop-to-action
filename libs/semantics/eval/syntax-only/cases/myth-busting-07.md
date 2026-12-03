# myth-busting-07

Source: [myth-busting](../../../../../eval/cases/myth-busting/chat.md), user turn 7.

## Context

### User position 5

```sop
@x0 syntax.clause form=interrogative discourse="So" modifier="actually" verb="happens" subject=$x1
@x1 syntax.nominal head="what"
@x2 syntax.relation marker="to" from=$x0 to=$x3
@x3 syntax.nominal dependent="the" head="seeds"
```

### User position 7

```sop
@x0 syntax.clause form=interrogative verb="Are" modifier="bad" subject=$x1
@x1 syntax.nominal head="they"
@x2 syntax.relation marker="for" from=$x0 to=$x3
@x3 syntax.nominal head="you"
@x4 syntax.relation marker="in" from=$x0 to=$x5
@x5 syntax.nominal dependent="some" dependent="other" head="way"
```

### User position 9

```sop
@x0 syntax.clause form=fragment modifier="Good"
@x1 syntax.clause form=declarative modifier="Next" verb="says" subject=$x2
@x2 syntax.nominal head="she"
@x3 syntax.nominal head="veins"
@x5 syntax.clause form=declarative verb="are" modifier="blue" subject=$x3
@x6 syntax.relation marker="because" from=$x5 to=$x8
@x7 syntax.nominal head="they"
@x8 syntax.clause form=declarative verb="carry" subject=$x7 complement=$x9
@x9 syntax.nominal dependent="blue" head="blood"
@x4 syntax.relation from=$x1 to=$x5
```

### User position 11

```sop
@x0 syntax.clause form=interrogative modifier="Then" modifier="why" modifier="blue" auxiliary="do" verb="look" subject=$x1
@x1 syntax.nominal head="they"
@x2 syntax.relation marker="through" from=$x0 to=$x3
@x3 syntax.nominal dependent="the" head="skin"
```

## Request

### User position 13

```sop
@x0 syntax.clause form=interrogative verb="Is" subject=$x1
@x1 syntax.nominal head="that"
@x3 syntax.clause form=declarative modifier="why" verb="think" subject=$x4
@x4 syntax.nominal head="people"
@x5 syntax.nominal head="blood"
@x7 syntax.clause form=declarative modifier="only" modifier="red" verb="turns" subject=$x5
@x8 syntax.relation marker="when" from=$x7 to=$x10
@x9 syntax.nominal head="it"
@x10 syntax.clause form=declarative verb="meets" subject=$x9 complement=$x11
@x11 syntax.nominal head="air"
@x2 syntax.relation from=$x0 to=$x3
@x6 syntax.relation from=$x3 to=$x7
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "matrix-with-clause-attachment",
  "matrixClauses": [
    "x0"
  ],
  "relationshipGroup": null
}
```
