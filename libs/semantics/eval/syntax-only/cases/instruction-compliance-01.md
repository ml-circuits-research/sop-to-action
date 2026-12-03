# instruction-compliance-01

Source: [instruction-compliance](../../../../../eval/cases/instruction-compliance/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.clause form=imperative verb="Repeat" complement=$x3
@x1 syntax.relation marker="after" from=$x0 to=$x2
@x2 syntax.nominal head="me"
@x3 syntax.nominal head="alpha"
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
