# myth-busting-09

Source: [myth-busting](../../../../../eval/cases/myth-busting/chat.md), user turn 9.

## Context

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

### User position 15

```sop
@x0 syntax.nominal head="She"
@x1 syntax.clause form=declarative modifier="also" verb="claims" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="fortune" head="cookies"
@x3 syntax.clause form=declarative verb="are" complement=$x4
@x4 syntax.nominal dependent="ancient" head="Chinese"
@x5 syntax.clause form=interrogative verb="Is" modifier="right" subject=$x6
@x6 syntax.nominal head="that"
```

## Request

### User position 17

```sop
@x0 syntax.clause form=interrogative modifier="Where" modifier="actually" modifier="from" modifier="then" auxiliary="did" verb="come" subject=$x1
@x1 syntax.nominal head="they"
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
