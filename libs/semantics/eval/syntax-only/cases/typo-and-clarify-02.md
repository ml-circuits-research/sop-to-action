# typo-and-clarify-02

Source: [typo-and-clarify](../../../../../eval/cases/typo-and-clarify/chat.md), user turn 2.

## Context

### User position 1

```sop
@x0 syntax.nominal head="clishee"
@x1 syntax.clause form=fragment complement=$x0
```

## Request

### User position 3

```sop
@x0 syntax.nominal dependent="asdkjh" head="qwerty"
@x1 syntax.clause form=fragment complement=$x0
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
