# nero-era-12

Source: [nero-era](../../../../../eval/cases/nero-era/chat.md), user turn 12.

## Context

### User position 15

```sop
@x0 syntax.nominal head="Who"
@x1 syntax.clause form=interrogative verb="was" complement=$x0 subject=$x2
@x2 syntax.nominal head="Augustus"
```

### User position 17

```sop
@x0 syntax.clause form=declarative discourse="So" verb="runs" subject=$x1
@x1 syntax.nominal dependent="the" head="dynasty"
@x2 syntax.relation marker="from" from=$x0 to=$x3
@x3 syntax.nominal head="Augustus"
@x4 syntax.relation marker="to" from=$x0 to=$x5
@x5 syntax.nominal head="Nero"
```

### User position 19

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="a" head="dynasty"
```

### User position 21

```sop
@x0 syntax.clause form=imperative verb="Tell" complement=$x1
@x1 syntax.nominal head="me"
@x2 syntax.relation marker="about" from=$x0 to=$x3
@x3 syntax.nominal dependent="the" dependent="Roman" head="Empire"
```

## Request

### User position 23

```sop
@x0 syntax.clause form=interrogative verb="Was" modifier="already" modifier="old" subject=$x1
@x1 syntax.nominal dependent="the" head="empire"
@x2 syntax.relation marker="when" from=$x0 to=$x4
@x3 syntax.nominal head="he"
@x4 syntax.clause form=declarative verb="ruled" subject=$x3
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
