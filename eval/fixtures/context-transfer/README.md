# Factual context transfer

The 12 independent conversations contain 42 predeclared user turns. BrainVSS processed those turns before the baseline and candidate were scored. The frozen reader data binds the ordered prompts to the SHA-256 digest of the authored corpus. The controlled memory store supplies explicit flat descriptions and graph properties with known evidence IDs. Several entities have facts for multiple relations so an incorrect carry can retrieve valid evidence for the wrong question.

The oracle scores explicit factual requests, implicit continuations, and controls separately. For factual turns it checks the exact referent, relation, method binding, invocation receipt, evidence identities, and selected reply. A continuation additionally needs a recorded grounding path to the incoming focus of the specified earlier successful turn. The report tracks focus exports separately so a fresh explicit lookup can pass on the original runtime. Controls check unsupported or literal disposition and the absence of factual calls. They also inspect whether state cleared after a failed or nonfactual turn and whether a new session starts without carried context.

```sh
node eval/fixtures/context-transfer/run.mjs
node eval/fixtures/context-transfer/run.mjs --runtime-dir /path/to/sop-to-action
```

`--record` records the same authored prompts again with BrainVSS. Keep the checked-in snapshot unchanged for paired comparisons. Preserve lexical-label misses in both runs. These cases measure the declared continuation forms in an isolated evidence store. They do not estimate general dialogue recall or knowledge-pack coverage.
