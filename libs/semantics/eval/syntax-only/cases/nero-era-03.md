# nero-era-03

Source: [nero-era](../../../../../eval/cases/nero-era/chat.md), user turn 3.

## Context

### User position 1

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative auxiliary="'m" verb="reading" subject=$x0 complement=$x2
@x2 syntax.nominal dependent="a" head="book"
@x3 syntax.relation marker="about" from=$x2 to=$x4
@x4 syntax.nominal dependent="the" dependent="Julio" dependent="Claudian" head="dynasty"
```

### User position 3

```sop
@x0 syntax.clause form=imperative verb="Tell" complement=$x1
@x1 syntax.nominal head="me"
@x2 syntax.relation attachment=ambiguous marker="about" from=$x0 to=$x3
@x3 syntax.nominal head="Nero"
```

## Request

### User position 5

```sop
@x0 syntax.relation marker="When" from=$x3 to=$x2
@x1 syntax.nominal head="he"
@x2 syntax.clause form=declarative verb="died" subject=$x1
@x3 syntax.clause form=fragment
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
