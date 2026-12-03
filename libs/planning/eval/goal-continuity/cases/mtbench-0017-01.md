# A3 native goal continuity

A2 input fixture: {"pool":"mtbench","filename":"0017-01.md","promptDigest":"ed5a6d6d2e7cee1596d33dfe0895e3529ff22a9a7dedacfbd9018d9ea87e000d","sourceDigest":"ece54bc0a2b99d6f7b0156fe40e1ca77f38f3375199985be48bfbf3bd5351f63"}

Native A2 adaptation under [Apache License 2.0](../../../../semantics/eval/official-benchmarks/mtbench/LICENSE). See [source attribution and changes](../../../../semantics/eval/official-benchmarks/mtbench/NOTICE).

## Request

```sop
@official.current dialogue.current position=1 speaker=user
@syntax.turn.1 turn.syntax_input
@gr.cc4bcda74d1075e5a80bc024 sem.interpretation_outcome turn=$syntax.turn.1 status=missing_syntax
```

## Result

Preserve every scoped A2 goal and its evidence as open planning obligations. Preserve unresolved alternatives and the original outcome. The semantic input authorizes no action, execution, method or answer.
