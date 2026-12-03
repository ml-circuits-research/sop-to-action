---
id: "syntax_to_semantics/semantic-reference/upper-case-name-is-not-a-pronoun"
stage: "syntax_to_semantics"
family: "semantic-reference"
origin: "eval/stages/semantic-reference-cases.mjs#syntax_to_semantics/semantic-reference/upper-case-name-is-not-a-pronoun"
inputOrder: ["turn","span","turn.context","focus","ask","question","of","property","pronoun"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@turn.context turn.context number=4
@focus session.focus kind=description relation=description entity="Portugal" turn=3 result_id="verified"
```

## Request

```sop
@turn turn.input text="What is the capital of US?"
@span turn.lexical_span turn=$turn source=$pronoun field=head occurrence=1 first=5 last=5 start=23 end=25 text="US"
@ask syntax.clause form=interrogative verb="is" subject=$property complement=$question
@question syntax.nominal head="What"
@of syntax.relation from=$property to=$pronoun marker="of"
@property syntax.nominal head="capital" dependent="the"
@pronoun syntax.nominal head="US"
```

## Result

### Variant 1

```sop
# empty
```
