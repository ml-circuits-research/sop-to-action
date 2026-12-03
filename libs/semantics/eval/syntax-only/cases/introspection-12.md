# introspection-12

Source: [introspection](../../../../../eval/cases/introspection/chat.md), user turn 12.

## Context

### User position 15

```sop
@x0 syntax.nominal head="Which"
@x1 syntax.clause form=interrogative verb="is" modifier="bigger" subject=$x0 complement=$x3
@x2 syntax.nominal head="Saturn"
@x3 syntax.coordination conjunction="or" conjunct=$x2 conjunct=$x4
@x4 syntax.nominal head="Jupiter"
```

### User position 17

```sop
@x0 syntax.nominal dependent="How" dependent="many" head="moons"
@x1 syntax.clause form=interrogative auxiliary="does" verb="have" complement=$x0 subject=$x2
@x2 syntax.nominal head="Venus"
@x3 syntax.clause form=fragment modifier="Just" complement=$x4
@x4 syntax.nominal dependent="the" head="number"
```

### User position 19

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal dependent="the" head="telephone"
```

### User position 21

```sop
@x0 syntax.nominal head="Who"
@x1 syntax.clause form=interrogative verb="was" complement=$x0 subject=$x2
@x2 syntax.nominal head="Mozart"
```

## Request

### User position 23

```sop
@x0 syntax.clause form=imperative verb="Tell" complement=$x1
@x1 syntax.nominal head="me"
@x2 syntax.relation marker="about" from=$x0 to=$x3
@x3 syntax.nominal dependent="the" dependent="Roman" head="Empire"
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
