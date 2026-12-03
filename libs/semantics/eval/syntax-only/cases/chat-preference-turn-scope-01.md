# chat-preference-turn-scope-01

Source: [chat-preference-turn-scope](../../../../../eval/cases/chat-preference-turn-scope/chat.md), user turn 1.

## Context

No earlier native circuits.

## Request

### User position 1

```sop
@x0 syntax.relation marker="For" from=$x2 to=$x1
@x1 syntax.nominal dependent="this" head="question"
@x2 syntax.clause form=imperative verb="answer"
@x3 syntax.relation marker="in" from=$x2 to=$x4
@x4 syntax.nominal dependent="one" head="word"
@x5 syntax.clause form=interrogative auxiliary="Can" verb="fly" subject=$x6
@x6 syntax.nominal head="penguins"
```

## Result

Apply the declared structural policy. Keep speech-act and argument meanings open. Cite only supplied prior frames and preserve local options without history.

```json
{
  "policy": "native-goal-invariants-v1",
  "status": "goal_hypotheses",
  "structure": "multiple-matrices",
  "matrixClauses": [
    "x2",
    "x5"
  ],
  "relationshipGroup": "relationship_unresolved"
}
```
