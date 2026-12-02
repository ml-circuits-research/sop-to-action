# Description transfer

This authored transfer suite tests bounded factual retrieval and adjacent requests that must abstain from the lookup path. The 32 prompts and gold records were fixed before recording BrainVSS. The cases came from independently selected subject domains. They do not draw from the reserved WildChat prompts.

The 19 lookup requests span definitions, descriptions, about-topic requests, and copular controls. A successful check follows the expected relation and label from the source clause through method selection, invocation, tool result, source record, and controlled reply. The eight explicit definition rows use the `kind_definition` relation. Earlier gold classified their explanatory source strings as descriptions. The relation updates preserve the prompts, source strings, and recorded reader outputs. One lookup expects missing evidence and one expects ambiguity. Each lookup also supplies an irrelevant label and an irrelevant relation in the isolated store. The 13 controls use causal, procedural, creative, quoted, negated, compound, formatting-constrained, or unresolved requests. A control passes only when the reader returns a parse, the lookup path stays empty, and the reply reports unsupported.

Replay the same reader output with the installed runtime or another local checkout.

```sh
node eval/fixtures/description-transfer/run.mjs
node eval/fixtures/description-transfer/run.mjs --runtime-dir /path/to/sop-to-action
```

`--record` replaces the reader snapshot with a live BrainVSS recording of the same suite. Keep the original snapshot for paired comparisons. The snapshot binds the reader output and order to the gold corpus checksum. The runner prints per-case checks and separate precision, recall, positive and negative counts. Unsuccessful reader parses are unscored and remain visible. A passing factual lookup demonstrates correct routing and delivery against the controlled fixture evidence. The scorer accepts additional probes only when the trace ties them to a typed choice for the same nominal and lookup method. An indefinite article permits an extra `kind_definition` probe. Its evidence is checked against that predicate. The selected answer must still match the fixture’s own relation and source record, so a kind result does not satisfy a description gold. It does not establish coverage of the live knowledge pack, or the correctness of an arbitrary indexed claim.
