# smoke-02

Source: [smoke](../../../../../eval/cases/smoke/chat.md), user turn 2.

## Context

### User position 1

```sop
@x0 syntax.clause form=declarative discourse="Hi" verb="am" subject=$x1 complement=$x2
@x1 syntax.nominal head="I"
@x2 syntax.nominal head="Andrei"
@x3 syntax.coordination conjunction="and" conjunct=$x0 conjunct=$x5
@x4 syntax.nominal head="I"
@x5 syntax.clause form=declarative verb="love" subject=$x4 complement=$x6
@x6 syntax.nominal head="astronomy"
```

## Request

### User position 3

```sop
@x0 syntax.nominal head="I"
@x1 syntax.clause form=declarative modifier="also" verb="like" subject=$x0 complement=$x2
@x2 syntax.nominal head="penguins"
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
