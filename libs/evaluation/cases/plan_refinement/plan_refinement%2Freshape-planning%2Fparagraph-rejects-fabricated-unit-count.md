---
id: "plan_refinement/reshape-planning/paragraph-rejects-fabricated-unit-count"
stage: "plan_refinement"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#plan_refinement/reshape-planning/paragraph-rejects-fabricated-unit-count"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Turn this numbered list into one paragraph: 1. The gate opened.\r\n2. Three visitors entered."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=42 start=44 end=91 text="1. The gate opened.\r\n2. Three visitors entered."
@clause syntax.clause form=imperative verb="Turn" complement=$object
@object syntax.nominal head="list" dependent="this" dependent="numbered"
@layout syntax.relation from=$clause to=$format marker="into"
@format syntax.nominal head="paragraph" dependent="one"
@goal plan.reshape_goal source=$passage clause=$clause input_unit=numbered_line output_layout=single_paragraph count=1
```

## Result

### Variant 1

```sop
# empty
```
