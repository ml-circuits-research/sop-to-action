# Qualified objects in document requests

The natural-input panel was frozen before inspecting the implementation. Its SHA-256 is `99ece7557deffdf2fd3c715020e421d2dbabf4e20d3a60b6c5fffb6ecd475df9`. It uses independent prompts alongside the original document-production gold panels. It covers six qualifier markers, one-edge and nested chains, compounds and quantities, direct and prepositional objects, and formal register. The contrast rows use bare objects, a qualifier inside exact supplied text, multiple obligations, a conditional, unresolved reference, and a question mentioning a document request.

The oracle checks parser attachment against the expected ordered nominal and marker graph independently of document-frame support. Exact span requires aligned lexical spans to cover all the object words. The semantic chain must emit the entire source substring with its original offsets and ordered nominal, edge, and lexical-span provenance. The action must reference that chain and the original document goal and request predicate. Delivery requires the selected action, renderer invocation and result, reply, and saved artifact to agree, with the exact object in a rendered request sentence. The supplied-text control also checks span isolation. An unsupported control passes when the runtime produces no document step, artifact, or external effect.

## Observed results

The BrainVSS runs use the same reader checkout at `1f0a0b3d3e79519b5983eab7f3f1b1571eef9a00` and the same browser SQLite pack. The baseline is `fcdd2a1f90883235f419bd42b7929f265006db2d`.

| Measure | Baseline | Updated |
|---|---:|---:|
| Qualified object attachment and exact lexical span | 9/12 | 9/12 |
| Qualified semantic chain with source proof | 0/12 | 9/12 |
| Required governor, role and policy independently verified | 0/12 | 9/12 |
| Qualified action chain | 0/12 | 6/12 |
| Qualified rendered and saved draft | 0/12 | 6/12 |
| Bare object rendered and saved draft | 1/2 | 1/2 |
| Exact supplied text isolated and delivered | 1/1 | 1/1 |
| Unsupported cases blocked | 5/5 | 5/5 |

BrainVSS attaches the repair-shop and glass-door qualifiers to the request predicate, and omits `locker` from the side-locker nominal. Two exact semantic chains stop at document grounding because BrainVSS supplies an unmarked relation between the outer directive and its participial purpose. The indirect construction `asking them to send` also stops at document grounding after producing an exact object chain under `send`. The complex-recipient bare-object row stops at document grounding in both runs.

The context check independently reconstructs the unique parent and its occupied slot from the syntax graph and checks the referenced policy for every qualifier marker. The action and delivery checks require that proof on qualified objects. This also rejects a report in which the rendered sentence is correct but the object was attributed to another governor. On the controlled positives it verifies 5/5.

The controlled replay supplies hand-authored syntax for the first five of those qualified misses and for the unresolved qualifier. All five positive cases have exact lexical spans in both versions. Semantic chains, action chains, and execution rise from 0/5 to 5/5. The unresolved qualifier remains blocked in both runs. This diagnostic uses the same text as the natural run and bypasses the reader.

## Reproduce

From the repository root, with the local browser pack installed and the reader checkout at `../soplang-nlu`:

```sh
mkdir -p .cache/qualified-replay
ln -s "$(realpath ../soplang-nlu)" .cache/qualified-replay/soplang-nlu
git worktree add --detach .cache/qualified-replay/base fcdd2a1
node eval/fixtures/qualified-objects/capture.mjs --runtime .cache/qualified-replay/base > /tmp/qo-baseline.json
node eval/fixtures/qualified-objects/capture.mjs > /tmp/qo-updated.json
node eval/fixtures/qualified-objects/capture.mjs --controlled --runtime .cache/qualified-replay/base > /tmp/qo-baseline-controlled.json
node eval/fixtures/qualified-objects/capture.mjs --controlled > /tmp/qo-updated-controlled.json
node eval/fixtures/qualified-objects/run.mjs /tmp/qo-baseline.json /tmp/qo-updated.json \
  /tmp/qo-baseline-controlled.json /tmp/qo-updated-controlled.json
```
