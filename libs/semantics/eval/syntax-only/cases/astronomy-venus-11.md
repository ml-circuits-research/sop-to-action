# astronomy-venus-11

Source: [astronomy-venus](../../../../../eval/cases/astronomy-venus/chat.md), user turn 11.

## Context

### User position 13

```sop
@x0 syntax.clause form=interrogative discourse="And" modifier="how" modifier="long" modifier="once" auxiliary="does" verb="take" subject=$x1
@x1 syntax.nominal head="it"
@x2 syntax.relation marker="to" from=$x0 to=$x3
@x3 syntax.nominal head="orbit"
```

### User position 15

```sop
@x0 syntax.nominal head="That"
@x1 syntax.clause form=declarative verb="'s" modifier="genuinely" modifier="strange" subject=$x0
@x2 syntax.nominal head="What"
@x3 syntax.relation marker="about" from=$x5 to=$x4
@x4 syntax.nominal dependent="the" head="clouds"
@x6 syntax.clause form=interrogative auxiliary="could" verb="stand" subject=$x7
@x7 syntax.nominal head="I"
@x8 syntax.relation marker="on" from=$x6 to=$x9
@x9 syntax.nominal dependent="the" head="surface"
@x5 syntax.clause form=fragment complement=$x2
```

### User position 17

```sop
@x0 syntax.clause form=fragment discourse="Okay" discourse="so" negation="not" complement=$x1
@x1 syntax.nominal dependent="a" dependent="holiday" head="destination"
@x2 syntax.clause form=interrogative auxiliary="Do" verb="get" subject=$x3 complement=$x4
@x3 syntax.nominal head="you"
@x4 syntax.nominal dependent="a" dependent="similar" head="vibe"
@x5 syntax.relation marker="from" from=$x4 to=$x6
@x6 syntax.nominal head="Mars"
```

### User position 19

```sop
@x0 syntax.clause form=imperative verb="Let" complement=$x1
@x1 syntax.nominal head="'s"
@x3 syntax.clause form=nonfinite verb="move" modifier="outward"
@x4 syntax.nominal head="Saturn"
@x5 syntax.clause form=declarative verb="'s rings" subject=$x4
@x6 syntax.nominal head="what"
@x7 syntax.clause form=interrogative auxiliary="are" verb="made" complement=$x6 subject=$x8
@x8 syntax.nominal head="they"
@x9 syntax.relation marker="of" from=$x7 to=$x6
@x2 syntax.relation from=$x0 to=$x3
```

## Request

### User position 21

```sop
@x0 syntax.clause form=interrogative verb="Are" modifier="solid" subject=$x1
@x1 syntax.nominal head="they"
@x2 syntax.coordination conjunction="or" conjunct=$x0 conjunct=$x8
@x3 syntax.nominal dependent="loose" head="bits"
@x4 syntax.relation marker="of" from=$x3 to=$x6
@x5 syntax.nominal head="ice"
@x6 syntax.coordination conjunction="and" conjunct=$x5 conjunct=$x7
@x7 syntax.nominal head="rock"
@x8 syntax.clause form=fragment complement=$x3 ellipsis=$x0
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "no_licensed_goal",
  "structure": "coordinated-request-forms",
  "matrixClauses": [],
  "relationshipGroup": null
}
```
