# museum-label-research-01

Source: [museum-label-research](../../../../../eval/cases/museum-label-research/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.nominal head="What"
@x1 syntax.clause form=interrogative verb="is" complement=$x0 subject=$x2
@x2 syntax.nominal head="Guernica"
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
