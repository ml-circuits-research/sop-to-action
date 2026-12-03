# myth-busting-15

Source: [myth-busting](../../../../../eval/cases/myth-busting/chat.md), user turn 15.

## Context

### User position 21

```sop
@x0 syntax.nominal dependent="Another" head="one"
@x1 syntax.clause form=interrogative auxiliary="does" verb="chewing" subject=$x0
@x2 syntax.nominal head="gum"
@x4 syntax.clause form=declarative verb="stay" subject=$x2
@x5 syntax.relation marker="in" from=$x4 to=$x6
@x6 syntax.nominal dependent="your" head="body"
@x7 syntax.relation attachment=ambiguous marker="for" from=$x4 to=$x8
@x8 syntax.nominal dependent="seven" head="years"
@x3 syntax.relation from=$x1 to=$x4
```

### User position 23

```sop
@x0 syntax.clause form=declarative discourse="And" auxiliary="does" verb="cracking" complement=$x1
@x1 syntax.nominal dependent="your" head="knuckles"
@x2 syntax.clause form=imperative verb="give" modifier="arthritis" complement=$x3
@x3 syntax.nominal head="you"
```

### User position 25

```sop
@x0 syntax.nominal dependent="My" head="cousin"
@x1 syntax.clause form=declarative verb="swears" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="a" dependent="goldfish" dependent="forgets" head="everything"
@x3 syntax.relation marker="in" from=$x2 to=$x4
@x4 syntax.nominal dependent="three" head="seconds"
@x5 syntax.clause form=fragment modifier="True"
```

### User position 27

```sop
@x0 syntax.nominal head="She"
@x1 syntax.clause form=declarative auxiliary="'s" verb="going" subject=$x0
@x2 syntax.relation marker="to" from=$x1 to=$x3
@x3 syntax.clause form=nonfinite verb="be" modifier="annoyed"
@x4 syntax.relation marker="that" from=$x3 to=$x6
@x5 syntax.nominal head="I"
@x6 syntax.clause form=declarative verb="checked" subject=$x5 complement=$x7
@x7 syntax.nominal head="all"
@x8 syntax.relation marker="of" from=$x7 to=$x9
@x9 syntax.nominal head="this"
```

## Request

### User position 29

```sop
@x0 syntax.clause form=interrogative auxiliary="Can" verb="quote" subject=$x1 complement=$x2
@x1 syntax.nominal head="I"
@x2 syntax.nominal head="you"
@x3 syntax.relation marker="at" from=$x0 to=$x4
@x4 syntax.nominal head="dinner"
@x5 syntax.coordination conjunction="or" conjunct=$x0 conjunct=$x6
@x6 syntax.clause form=interrogative auxiliary="should" verb="soften" subject=$x7 complement=$x8
@x7 syntax.nominal head="I"
@x8 syntax.nominal head="it"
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
