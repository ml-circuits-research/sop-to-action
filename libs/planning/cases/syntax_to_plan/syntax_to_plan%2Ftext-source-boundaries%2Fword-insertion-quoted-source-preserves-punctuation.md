---
id: "syntax_to_plan/text-source-boundaries/word-insertion-quoted-source-preserves-punctuation"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/word-insertion-quoted-source-preserves-punctuation"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@q syntax.clause form=imperative verb="Say" complement=$body
@body syntax.nominal head="gecko"
@after syntax.relation marker="after" from=$body to=$target
@target syntax.nominal dependent="each" head="word"
@in syntax.relation marker="in" from=$target to=$sample
@sample syntax.nominal dependent="Salt" head="peppers"
@turn.input turn.input text="Say “gecko” after each word in \"Salt, peppers!\"."
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=insert_after_word text="Salt, peppers!" argument="gecko"
```
