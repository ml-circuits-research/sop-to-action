# chat-preference-replacement-01

Source: [chat-preference-replacement](../../../../../eval/cases/chat-preference-replacement/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.relation marker="From" from=$x2 to=$x1
@x1 syntax.nominal head="now"
@x2 syntax.clause form=imperative modifier="on" verb="answer"
@x3 syntax.relation marker="with" from=$x2 to=$x4
@x4 syntax.nominal dependent="just" dependent="the" head="number"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "single-imperative",
  "matrixClauses": [
    "x2"
  ],
  "relationshipGroup": null
}
```
