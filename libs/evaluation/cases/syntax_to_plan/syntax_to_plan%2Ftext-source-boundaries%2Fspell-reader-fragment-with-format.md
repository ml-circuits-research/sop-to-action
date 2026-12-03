---
id: "syntax_to_plan/text-source-boundaries/spell-reader-fragment-with-format"
stage: "syntax_to_plan"
family: "text-source-boundaries"
origin: "eval/stages/transfer-cases.mjs#syntax_to_plan/text-source-boundaries/spell-reader-fragment-with-format"
variants: [{"name":"Expected output","mode":"pattern"}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn.input turn.input text="Spell marsupial backwards. Reply with one word."
@q syntax.clause form=fragment complement=$body modifier="backwards"
@body syntax.nominal dependent="Spell" head="marsupial"
@reply syntax.clause form=imperative verb="Reply"
@with syntax.relation from=$reply to=$length marker="with"
@length syntax.nominal head="word" dependent="one"
@turn.input.span.1 turn.lexical_span turn=$turn.input source=$q field=modifier occurrence=1 first=2 last=2 start=16 last_start=16 end=25 text="backwards"
@turn.input.span.2 turn.lexical_span turn=$turn.input source=$body field=dependent occurrence=1 first=0 last=0 start=0 last_start=0 end=5 text="Spell"
@turn.input.span.3 turn.lexical_span turn=$turn.input source=$body field=head occurrence=1 first=1 last=1 start=6 last_start=6 end=15 text="marsupial"
@turn.input.span.4 turn.lexical_span turn=$turn.input source=$reply field=verb occurrence=1 first=3 last=3 start=27 last_start=27 end=32 text="Reply"
@turn.input.span.5 turn.lexical_span turn=$turn.input source=$with field=marker occurrence=1 first=4 last=4 start=33 last_start=33 end=37 text="with"
@turn.input.span.6 turn.lexical_span turn=$turn.input source=$length field=head occurrence=1 first=6 last=6 start=42 last_start=42 end=46 text="word"
@turn.input.span.7 turn.lexical_span turn=$turn.input source=$length field=dependent occurrence=1 first=5 last=5 start=38 last_start=38 end=41 text="one"
@surface sem.surface_relation turn=$turn.input edge=$with parser_owner=$reply surface_owner=$reply target=$length owner_span=$turn.input.span.4 marker_span=$turn.input.span.5 target_span=$turn.input.span.7 policy=$surface.answer mode=written
@obligation sem.answer_obligation turn=$turn.input owner=$reply nominal=$length boundary=$turn.input.span.4 split=27 token="Reply" relation=$with surface_relation=$surface kind=$answer.kind.word policy=$answer.policy span=$turn.input.span.4 span=$turn.input.span.5 span=$turn.input.span.7 span=$turn.input.span.6
@request tool.request_region turn=$turn.input owner=$reply boundary=$turn.input.span.4 split=27 boundary_token="Reply" side=before policy=$answer.region.punctuation tail=$turn.input.span.4 tail=$turn.input.span.5 tail=$turn.input.span.7 tail=$turn.input.span.6 input=$turn.input input=$turn.input.span.4 input=$reply input=$answer.region.punctuation input=$turn.input.span.5 input=$turn.input.span.7 input=$turn.input.span.6
@receipt.request exec.receipt scope=syntax_to_semantics operation=tool.request_region activation=request writes=region
@region tool.request_region_result query=$request turn=$turn.input owner=$reply boundary=$turn.input.span.4 status=verified start=0 end=27 text="Spell marsupial backwards. "
```

## Result

### Variant 1

```sop
@goal plan.text_goal source=$turn.input syntax=$q mode=reverse text="marsupial"
```
