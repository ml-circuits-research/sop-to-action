---
id: "syntax_to_plan/exploration-batch/benchmark-property-grounding/birthplace-direct"
stage: "syntax_to_plan"
family: "benchmark-property-grounding"
origin: "eval/fixtures/property-request-transfer/cases.json#birthplace-direct; saved reader SOP capture 4"
resultPolicy: "exploration"
expectation: "positive"
variants: [{"name":"Reviewed example 21e477c309d5","mode":"exact","review":{"decision":"approved","reviewerKind":"model","reviewer":"gpt-6.2-sol","reviewedAt":"2026-12-03T10:28:42.828Z","fixtureDigest":"3d93c8c6f73f1b37089f841b76e3d1cab1d4b8aac12ae020da7be8ae51d46928","catalogDigest":"b16a5ba6cccdc423779489d034bb2da141b3fc8fdea9a2bf57948dc211b508c7","candidateDigest":"21e477c309d5dae29f2fce41a61510687c385b03d75af62d132f5699cc91bea9"}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="State the birthplace of James Baldwin."
@x0 syntax.clause form=imperative verb="State" complement=$x1
@x1 syntax.nominal dependent="the" head="birthplace"
@x2 syntax.relation marker="of" from=$x1 to=$x3
@x3 syntax.nominal dependent="James" head="Baldwin"
```

## Checks

### Required

```sop
@bound plan.goal source=$x0 relation=birthplace label="James Baldwin"
```

## Result

### Variant 1

```sop
@gr.1b2e097ffebafc1ee4f81585 plan.goal source=$x0 property_source=$x2 relation=birthplace label="James Baldwin"
```
