# memory-preferences-06

Source: [memory-preferences](../../../../../eval/cases/memory-preferences/chat.md), user turn 6.

## Context

### User position 3

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="'s" modifier="honestly" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="the" head="appeal"
@x3 syntax.relation marker="of" from=$x2 to=$x4
@x4 syntax.clause form=nonfinite verb="talking"
@x5 syntax.relation marker="to" from=$x4 to=$x6
@x6 syntax.nominal head="you"
@x7 syntax.relation marker="instead of" from=$x4 to=$x8
@x8 syntax.nominal dependent="a" dependent="search" head="engine"
```

### User position 5

```sop
@x0 syntax.clause form=interrogative auxiliary="Do" modifier="actually" verb="remember" subject=$x1 complement=$x2
@x1 syntax.nominal head="you"
@x2 syntax.nominal head="things"
@x3 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="tell" modifier="earlier" subject=$x3 complement=$x6
@x6 syntax.nominal head="you"
@x7 syntax.relation marker="in" from=$x5 to=$x8
@x8 syntax.nominal dependent="a" head="chat"
@x4 syntax.relation from=$x2 to=$x5
```

### User position 7

```sop
@x0 syntax.clause form=fragment modifier="Nice"
@x1 syntax.clause form=interrogative discourse="So" verb="makes" modifier="useful" complement=$x2 complement=$x3
@x2 syntax.nominal head="what"
@x3 syntax.nominal dependent="a" head="lighthouse"
@x4 syntax.relation marker="to" from=$x1 to=$x5
@x5 syntax.nominal dependent="a" head="ship"
@x6 syntax.relation attachment=ambiguous marker="at" from=$x1 to=$x7
@x7 syntax.nominal head="night"
```

### User position 9

```sop
@x0 syntax.nominal dependent="Quick" head="one"
@x1 syntax.nominal head="what"
@x2 syntax.clause form=interrogative verb="'s" complement=$x1 subject=$x3
@x3 syntax.nominal dependent="the" dependent="tallest" head="lighthouse"
@x4 syntax.nominal head="you"
@x6 syntax.clause form=declarative verb="know" subject=$x4
@x7 syntax.relation marker="of" from=$x6 to=$x0
@x5 syntax.relation from=$x3 to=$x6
```

## Request

### User position 11

```sop
@x0 syntax.clause form=fragment discourse="Ha" modifier="fair" modifier="enough"
@x1 syntax.nominal head="I"
@x2 syntax.clause form=declarative modifier="also" verb="love" subject=$x1 complement=$x3
@x3 syntax.nominal dependent="sea" head="shanties"
@x4 syntax.relation marker="if" from=$x2 to=$x6
@x5 syntax.nominal head="that"
@x6 syntax.clause form=declarative verb="tells" subject=$x5 complement=$x7 complement=$x8
@x7 syntax.nominal head="you"
@x8 syntax.nominal head="anything"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "no_licensed_goal",
  "structure": "no-request-form",
  "matrixClauses": [],
  "relationshipGroup": null
}
```
