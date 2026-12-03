---
id: "syntax_to_plan/reshape-planning/second-owner-edge-keeps-effect-unresolved"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/second-owner-edge-keeps-effect-unresolved"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Reformat this report as two bullet points and keep the original wording of this passage and of the memo: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=103 start=105 end=147 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@keep syntax.clause form=imperative verb="keep" complement=$words
@words syntax.nominal head="wording" dependent="the" dependent="original"
@group syntax.coordination conjunction="and" conjunct=$clause conjunct=$keep
@owner_edge syntax.relation from=$words to=$owner marker="of"
@owner syntax.nominal dependent="this" head="passage"
@other syntax.nominal head="memo" dependent="the"
@other_edge syntax.relation from=$words to=$other marker="of"
```

## Result

### Variant 1

```sop
# empty
```
