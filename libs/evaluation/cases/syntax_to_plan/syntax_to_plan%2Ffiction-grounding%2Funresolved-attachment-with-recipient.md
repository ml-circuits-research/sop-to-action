---
id: "syntax_to_plan/fiction-grounding/unresolved-attachment-with-recipient"
stage: "syntax_to_plan"
family: "fiction-grounding"
origin: "eval/stages/fiction-grounding-cases.mjs#syntax_to_plan/fiction-grounding/unresolved-attachment-with-recipient"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Tell me a little story about a nice person named Juh."
@request syntax.clause form=imperative verb="Tell" complement=$listener complement=$object
@listener syntax.nominal head="me"
@object syntax.nominal head="story" dependent="a" dependent="little"
@topic syntax.nominal head="person" dependent="a" dependent="nice"
@about syntax.relation marker="about" from=$request to=$topic attachment=ambiguous
@name.clause syntax.clause form=nonfinite verb="named" complement=$name
@name syntax.nominal head="Juh"
@name.link syntax.relation from=$topic to=$name.clause
```

## Result

### Variant 1

```sop
# empty
```
