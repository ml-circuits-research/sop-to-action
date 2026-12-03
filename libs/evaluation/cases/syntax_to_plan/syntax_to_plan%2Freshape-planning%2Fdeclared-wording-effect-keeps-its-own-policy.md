---
id: "syntax_to_plan/reshape-planning/declared-wording-effect-keeps-its-own-policy"
stage: "syntax_to_plan"
family: "reshape-planning"
origin: "eval/stages/reshape-planning-cases.mjs#syntax_to_plan/reshape-planning/declared-wording-effect-keeps-its-own-policy"
inputOrder: ["turn","passage","clause","object","layout","format","keep","words","group","nlu.envelope.reshape","turn.span.1","turn.span.2","turn.span.3","turn.span.4","turn.span.5","turn.span.6","turn.span.7","turn.span.8","turn.span.9","turn.span.10","turn.span.11","turn.span.12","witness","redaction.profile","redaction.verbs"]
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
@redaction.profile sem.effect_policy property=redaction equivalence=redacted_payload property_class=$reshape.effect.properties retention_class=$redaction.verbs change_class=$reshape.effect.change negator_class=$reshape.effect.negators dependent_marker_class=$reshape.effect.dependent_markers
@redaction.verbs graph.value_class member="redact" member="redacting"
```

## Request

```sop
@turn turn.input text="Reformat this report as two bullet points and keep the original wording: The fog lifted. The second ferry departed."
@passage turn.passage turn=$turn boundary="nlu.envelope.reshape" directive_end=71 start=73 end=115 text="The fog lifted. The second ferry departed."
@clause syntax.clause form=imperative verb="Reformat" complement=$object
@object syntax.nominal head="report" dependent="this"
@layout syntax.relation from=$clause to=$format marker="as"
@format syntax.nominal head="points" dependent="two" dependent="bullet"
@keep syntax.clause form=imperative verb="keep" complement=$words
@words syntax.nominal head="wording" dependent="the" dependent="original"
@group syntax.coordination conjunction="and" conjunct=$clause conjunct=$keep
@nlu.envelope.reshape nlu.source_envelope purpose=reshape directive_role=affirmative_operation verb="reformat" separator=":" max_header=256 family=transform
@turn.span.1 turn.lexical_span turn=$turn source=$clause field=verb occurrence=1 first=0 last=0 start=0 last_start=0 end=8 text="Reformat"
@turn.span.2 turn.lexical_span turn=$turn source=$object field=head occurrence=1 first=2 last=2 start=14 last_start=14 end=20 text="report"
@turn.span.3 turn.lexical_span turn=$turn source=$object field=dependent occurrence=1 first=1 last=1 start=9 last_start=9 end=13 text="this"
@turn.span.4 turn.lexical_span turn=$turn source=$layout field=marker occurrence=1 first=3 last=3 start=21 last_start=21 end=23 text="as"
@turn.span.5 turn.lexical_span turn=$turn source=$format field=head occurrence=1 first=6 last=6 start=35 last_start=35 end=41 text="points"
@turn.span.6 turn.lexical_span turn=$turn source=$format field=dependent occurrence=1 first=4 last=4 start=24 last_start=24 end=27 text="two"
@turn.span.7 turn.lexical_span turn=$turn source=$format field=dependent occurrence=2 first=5 last=5 start=28 last_start=28 end=34 text="bullet"
@turn.span.8 turn.lexical_span turn=$turn source=$keep field=verb occurrence=1 first=8 last=8 start=46 last_start=46 end=50 text="keep"
@turn.span.9 turn.lexical_span turn=$turn source=$words field=head occurrence=1 first=11 last=11 start=64 last_start=64 end=71 text="wording"
@turn.span.10 turn.lexical_span turn=$turn source=$words field=dependent occurrence=1 first=9 last=9 start=51 last_start=51 end=54 text="the"
@turn.span.11 turn.lexical_span turn=$turn source=$words field=dependent occurrence=2 first=10 last=10 start=55 last_start=55 end=63 text="original"
@turn.span.12 turn.lexical_span turn=$turn source=$group field=conjunction occurrence=1 first=7 last=7 start=42 last_start=42 end=45 text="and"
@witness sem.supplied_directive turn=$turn passage=$passage envelope=$nlu.envelope.reshape clause=$clause verb="reformat" verb_span=$turn.span.1 pending_coordination=$group form=imperative
```

## Result

### Variant 1

```sop
@goal plan.reshape_goal source=$passage clause=$clause input_unit=sentence output_layout=bullet_lines count=2
```
