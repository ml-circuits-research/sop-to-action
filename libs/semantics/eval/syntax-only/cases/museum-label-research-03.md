# museum-label-research-03

Source: [museum-label-research](../../../../../eval/cases/museum-label-research/chat.md), user turn 3.

## Context

### User position 1

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal head="Guernica"
```

### User position 3

```sop
@x0 syntax.nominal head="Who"
@x1 syntax.clause form=interrogative verb="is" modifier="Michelangelo" subject=$x0
```

## Request

### User position 5

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" subject=$x0 complement=$x2
@x2 syntax.nominal head="mycelium"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "single-interrogative",
  "matrixClauses": [
    "x1"
  ],
  "relationshipGroup": null
}
```
