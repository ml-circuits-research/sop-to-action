---
id: "syntax_to_plan/definition-question/lowers-the-evidenced-subject"
stage: "syntax_to_plan"
family: "definition-question"
origin: "eval/stages/description-cases.mjs#syntax_to_plan/definition-question/lowers-the-evidenced-subject"
inputOrder: ["turn","request","question","subject","phrase_policy","phrase","span.what","span.does","span.tidal","span.range","span.mean"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@phrase_policy sem.nominal_phrase_policy marker="of" gap=" "
```

## Request

```sop
@turn turn.input text="What does tidal range mean?"
@request syntax.clause form=interrogative verb="mean" auxiliary="does" subject=$subject complement=$question
@question syntax.nominal head="What"
@subject syntax.nominal dependent="tidal" head="range"
@phrase sem.nominal_phrase turn=$turn root=$subject governor=$request role=subject policy=$phrase_policy nominal=$subject span=$span.tidal span=$span.range start=10 end=21 text="tidal range"
@span.what turn.lexical_span turn=$turn source=$question field=head occurrence=1 first=0 last=0 start=0 end=4 text="What"
@span.does turn.lexical_span turn=$turn source=$request field=auxiliary occurrence=1 first=1 last=1 start=5 end=9 text="does"
@span.tidal turn.lexical_span turn=$turn source=$subject field=dependent occurrence=1 first=2 last=2 start=10 end=15 text="tidal"
@span.range turn.lexical_span turn=$turn source=$subject field=head occurrence=1 first=3 last=3 start=16 end=21 text="range"
@span.mean turn.lexical_span turn=$turn source=$request field=verb occurrence=1 first=4 last=4 start=22 end=26 text="mean"
```

## Result

### Variant 1

```sop
@goal plan.goal source=$request relation=kind_definition label="tidal range"
```
