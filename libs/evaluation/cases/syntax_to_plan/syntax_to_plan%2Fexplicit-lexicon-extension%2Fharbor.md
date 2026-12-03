---
id: "syntax_to_plan/explicit-lexicon-extension/harbor"
stage: "syntax_to_plan"
family: "explicit-lexicon-extension"
origin: "eval/stages/cases.mjs#syntax_to_plan/explicit-lexicon-extension/harbor"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@clause syntax.clause form=interrogative verb="is" subject=$question complement=$entity
@question syntax.nominal head="When"
@entity syntax.nominal head="Harbor" dependent="North"
@lex.when ground.lexeme word="when" relation=founded
```

## Result

### Variant 1

```sop
@expected plan.goal source=$clause label="North Harbor" relation=founded
```
