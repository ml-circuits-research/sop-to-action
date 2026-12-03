---
id: "expression_validation/source-occurrence-recheck/outside-and-literal-owners"
stage: "expression_validation"
family: "source-occurrence-recheck"
origin: "independent contract fixture: source-occurrence-recheck"
variants: [{"name":"Expected output","mode":"exact"}]
---

## Context

```sop
@act syntax.clause form=imperative verb="Echo" modifier="then"
@payload syntax.nominal head="branch" dependent="cedar"
@verb.span turn.lexical_span turn=$turn source=$act field=verb occurrence=1 first=0 last=0 start=0 end=4 text="Echo"
@inner.span turn.lexical_span turn=$turn source=$payload field=head occurrence=1 first=2 last=2 start=12 end=18 text="branch"
@original tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default input=$act input=$payload input=$verb.span input=$inner.span
@original.result source.scan_result query=$original turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “cedar branch” then." region=$original.region.0 item=$original.item.0 item=$original.item.1 item=$original.item.2 item=$original.item.3 occurrence=$original.occurrence.0 occurrence=$original.occurrence.1 trailing_gap=""
@original.region.0 source.literal_region query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=5 container_end=19 start=6 end=18 text="cedar branch"
@original.item.0 source.item query=$original turn=$turn result=$original.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@original.item.1 source.item query=$original turn=$turn result=$original.result index=1 kind=literal start=5 end=19 gap=" " region=$original.region.0
@original.item.2 source.item query=$original turn=$turn result=$original.result index=2 kind=word start=20 end=24 gap=" " text="then"
@original.item.3 source.item query=$original turn=$turn result=$original.result index=3 kind=punct start=24 end=25 gap="" text="."
@original.occurrence.0 source.occurrence turn=$turn source=$act field=verb occurrence=1 first=0 last=0 start=0 end=4 text="Echo" query=$original result=$original.result origin=$verb.span owner_value="Echo" scope=outside
@original.occurrence.1 source.occurrence turn=$turn source=$payload field=head occurrence=1 first=2 last=2 start=12 end=18 text="branch" query=$original result=$original.result origin=$inner.span owner_value="branch" scope=literal region=$original.region.0
@receipt.original exec.receipt scope=source_analysis operation=tool.scan_source activation=original writes=original.result writes=original.region.0 writes=original.item.0 writes=original.item.1 writes=original.item.2 writes=original.item.3 writes=original.occurrence.0 writes=original.occurrence.1
@fresh tool.scan_source turn=$turn policy=$source.delimiters.default input=$turn input=$source.delimiters.default input=$act input=$payload input=$verb.span input=$inner.span
@fresh.result source.scan_result query=$fresh turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “cedar branch” then." region=$fresh.region.0 item=$fresh.item.0 item=$fresh.item.1 item=$fresh.item.2 item=$fresh.item.3 occurrence=$fresh.occurrence.0 occurrence=$fresh.occurrence.1 trailing_gap=""
@fresh.region.0 source.literal_region query=$fresh turn=$turn result=$fresh.result policy=$source.delimiters.default index=0 container_start=5 container_end=19 start=6 end=18 text="cedar branch"
@fresh.item.0 source.item query=$fresh turn=$turn result=$fresh.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@fresh.item.1 source.item query=$fresh turn=$turn result=$fresh.result index=1 kind=literal start=5 end=19 gap=" " region=$fresh.region.0
@fresh.item.2 source.item query=$fresh turn=$turn result=$fresh.result index=2 kind=word start=20 end=24 gap=" " text="then"
@fresh.item.3 source.item query=$fresh turn=$turn result=$fresh.result index=3 kind=punct start=24 end=25 gap="" text="."
@fresh.occurrence.0 source.occurrence turn=$turn source=$act field=verb occurrence=1 first=0 last=0 start=0 end=4 text="Echo" query=$fresh result=$fresh.result origin=$verb.span owner_value="Echo" scope=outside
@fresh.occurrence.1 source.occurrence turn=$turn source=$payload field=head occurrence=1 first=2 last=2 start=12 end=18 text="branch" query=$fresh result=$fresh.result origin=$inner.span owner_value="branch" scope=literal region=$fresh.region.0
@receipt.fresh exec.receipt scope=expression_analysis operation=tool.scan_source activation=fresh writes=fresh.result writes=fresh.region.0 writes=fresh.item.0 writes=fresh.item.1 writes=fresh.item.2 writes=fresh.item.3 writes=fresh.occurrence.0 writes=fresh.occurrence.1
```

## Request

```sop
@turn turn.input text="Echo “cedar branch” then."
@application sem.source_application turn=$turn result=$original.result form=$source.form.unary frame=$action.repeat mapping=$action.repeat.ports operation=repeat first=$original.region.0
```

## Result

### Variant 1

```sop
@seal ground.source_tape_seal turn=$turn result=$original.result recheck=$fresh.result query=$original input=$turn input=$source.delimiters.default input=$act input=$payload input=$verb.span input=$inner.span policy=$source.delimiters.default input_text="Echo “cedar branch” then." trailing_gap="" item=$original.item.0 item=$original.item.1 item=$original.item.2 item=$original.item.3 region=$original.region.0 occurrence=$original.occurrence.0 occurrence=$original.occurrence.1
@seal.original.region.0 ground.source_region_seal query=$original turn=$turn result=$original.result policy=$source.delimiters.default index=0 container_start=5 container_end=19 start=6 end=18 text="cedar branch" origin=$original.region.0
@seal.original.item.0 ground.source_item_seal query=$original turn=$turn result=$original.result index=0 kind=word start=0 end=4 gap="" text="Echo" origin=$original.item.0
@seal.original.item.1 ground.source_item_seal query=$original turn=$turn result=$original.result index=1 kind=literal start=5 end=19 gap=" " region=$original.region.0 origin=$original.item.1
@seal.original.item.2 ground.source_item_seal query=$original turn=$turn result=$original.result index=2 kind=word start=20 end=24 gap=" " text="then" origin=$original.item.2
@seal.original.item.3 ground.source_item_seal query=$original turn=$turn result=$original.result index=3 kind=punct start=24 end=25 gap="" text="." origin=$original.item.3
@seal.original.occurrence.0 ground.source_occurrence_seal turn=$turn source=$act field=verb occurrence=1 first=0 last=0 start=0 end=4 text="Echo" query=$original result=$original.result origin=$verb.span owner_value="Echo" scope=outside prior=$original.occurrence.0
@seal.original.occurrence.1 ground.source_occurrence_seal turn=$turn source=$payload field=head occurrence=1 first=2 last=2 start=12 end=18 text="branch" query=$original result=$original.result origin=$inner.span owner_value="branch" scope=literal region=$original.region.0 prior=$original.occurrence.1
```
