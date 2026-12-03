# story-request-05

Source: [story-request](../../../../../eval/cases/story-request/chat.md), user turn 5.

## Context

### User position 1

```sop
@x0 syntax.clause form=declarative discourse="Hi" verb="'m" subject=$x1 complement=$x2
@x1 syntax.nominal head="I"
@x2 syntax.nominal head="Ines"
```

### User position 3

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative verb="write" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="historical" head="fiction"
@x3 syntax.relation marker="in" from=$x1 to=$x4
@x4 syntax.nominal dependent="the" head="evenings"
@x5 syntax.coordination conjunction="and" conjunct=$x1 conjunct=$x6
@x6 syntax.clause form=declarative modifier="tonight" modifier="stuck" verb="'m" subject=$x7
@x7 syntax.nominal head="I"
@x8 syntax.relation marker="on" from=$x6 to=$x9
@x9 syntax.nominal dependent="a" head="chapter"
@x10 syntax.relation marker="about" from=$x9 to=$x11
@x11 syntax.nominal head="Rome"
```

### User position 5

```sop
@x0 syntax.clause form=imperative verb="Make" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="a" head="story"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal dependent="Roman" head="emperors"
```

### User position 7

```sop
@x0 syntax.clause form=imperative verb="Write" complement=$x1
@x1 syntax.nominal dependent="a" head="story"
@x2 syntax.relation marker="about" from=$x1 to=$x3
@x3 syntax.nominal head="Nero"
```

## Request

### User position 9

```sop
@x0 syntax.clause form=imperative verb="Tell" complement=$x1 complement=$x2
@x1 syntax.nominal head="me"
@x2 syntax.nominal dependent="a" head="story"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal head="Venus"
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
