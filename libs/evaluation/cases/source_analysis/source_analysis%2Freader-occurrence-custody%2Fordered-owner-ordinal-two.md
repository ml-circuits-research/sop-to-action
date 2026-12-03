---
id: "source_analysis/reader-occurrence-custody/ordered-owner-ordinal-two"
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
@payload syntax.nominal head="branch" dependent="alternate" dependent="cedar"
@second.dep turn.lexical_span turn=$turn source=$payload field=dependent occurrence=2 first=1 last=1 start=6 end=11 text="cedar"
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
@scan.occurrence.0 source.occurrence turn=$turn source=$payload field=dependent occurrence=2 first=1 last=1 start=6 end=11 text="cedar" result=$scan.result origin=$second.dep owner_value="alternate" owner_value="cedar" scope=literal region=$scan.region.0
```
