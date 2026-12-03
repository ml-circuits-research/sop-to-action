---
id: "source_analysis/reader-occurrence-custody/unproven-last-start"
stage: "source_analysis"
family: "reader-occurrence-custody"
origin: "independent contract fixture: reader-occurrence-custody"
variants: [{"name":"Expected output","mode":"pattern","absent":{"scan.result":["reason"]}}]
---

## Context

```sop
# empty
```

## Request

```sop
@turn turn.input text="Echo “cedar branch” then."
@payload syntax.nominal head="branch" dependent="cedar"
@inner.span turn.lexical_span turn=$turn source=$payload field=head occurrence=1 first=2 last=2 start=12 end=18 text="branch" last_start=13
```

## Result

### Variant 1

```sop
@scan.result source.scan_result turn=$turn policy=$source.delimiters.default status=verified input_text="Echo “cedar branch” then." region=$scan.region.0 item=$scan.item.0 item=$scan.item.1 item=$scan.item.2 item=$scan.item.3 occurrence=$scan.occurrence.0 trailing_gap=""
@scan.region.0 source.literal_region turn=$turn result=$scan.result policy=$source.delimiters.default index=0 container_start=5 container_end=19 start=6 end=18 text="cedar branch"
@scan.item.0 source.item turn=$turn result=$scan.result index=0 kind=word start=0 end=4 gap="" text="Echo"
@scan.item.1 source.item turn=$turn result=$scan.result index=1 kind=literal start=5 end=19 gap=" " region=$scan.region.0
@scan.item.2 source.item turn=$turn result=$scan.result index=2 kind=word start=20 end=24 gap=" " text="then"
@scan.item.3 source.item turn=$turn result=$scan.result index=3 kind=punct start=24 end=25 gap="" text="."
@scan.occurrence.0 source.occurrence turn=$turn source=$payload field=head occurrence=1 first=2 last=2 start=12 end=18 text="branch" last_start=13 result=$scan.result origin=$inner.span owner_value="branch" scope=unverified
```
