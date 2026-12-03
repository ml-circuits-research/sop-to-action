---
id: "syntax_to_plan/historical-witness/elliptical-property-rejects-history-without-view"
stage: "syntax_to_plan"
family: "historical-witness"
origin: "authored historical witness boundary case"
variants: [{"name":"No new public claim","mode":"exact"}]
---

## Context

```sop
@topic session.focus kind=property relation=capital attribute="capital" entity="Portugal" turn=6 result_id="portugal-capital"
```

## Request

```sop
@turn turn.input text="And Belgium?"
@ask syntax.clause form=fragment discourse="And" complement=$entity
@entity syntax.nominal head="Belgium"
@context turn.context number=10
```

## Result

### Variant 1

```sop
# empty
```
