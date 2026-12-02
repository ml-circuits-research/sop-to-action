# Unresolved references with controlled evidence

The 17 turns across 15 sessions and their expected behavior were frozen before inspecting the candidate guards. Nine unresolved turns cover bare comparison operands, categorical comparisons and property owners. One follows a successful named property request to check that an unrelated comparison does not inherit that focus. Eight controls include explicit entities, pronoun-like titles, and a marked named follow-up.

The in-memory store includes records for the titles `It` and `Her`. These records let the runner distinguish an unresolved reference that accidentally receives a sourced result from a legitimate title lookup. The expected factual controls must select the correct fixture record or graph edge through the delivered reply, in the right operand order for comparisons. A verified tool receipt must link each selected result to its probe. For unresolved inputs, even a lookup that returns `missing` counts as speculative. Correct abstention requires a successful reader parse, zero lookup probes and native firings, and an unsupported reply.

The frozen BrainVSS snapshot was recorded once at baseline `03b279a` and replayed against both runtimes. It binds the ordered turns and the case and knowledge digests. Each conversation starts a new session. The evaluator works on this small authored set and identifies concrete regressions or gaps. It does not measure general pronoun resolution or the frequency of unresolved references in public conversations.

## Replay

From this repository, use the installed sibling `soplang-nlu` schema and the saved snapshot.

```sh
node eval/fixtures/unresolved-transfer/run.mjs
mkdir -p .cache
transfer=$(mktemp -d .cache/unresolved-baseline.XXXXXX)
ln -s "$(realpath ../soplang-nlu)" "$transfer/soplang-nlu"
git worktree add --detach "$transfer/sop-to-action" 03b279a
node eval/fixtures/unresolved-transfer/run.mjs --runtime-dir "$transfer/sop-to-action"
git worktree remove "$transfer/sop-to-action"
unlink "$transfer/soplang-nlu"
rmdir "$transfer"
```

Adding `--record` replaces the snapshot with a live BrainVSS recording from the chosen runtime. Preserve the frozen snapshot for paired comparisons.

## Separate possessive cohort

A second, independently frozen cohort adds four unresolved possessive requests and five named controls. It distinguishes an unresolved determiner from an explicit owner or a conventional title beginning with a possessive word. Its own cases, graph fixture, and BrainVSS snapshot stay separate from the original 17 turns. Add `--cohort possessive` to either replay command.

| Cohort and observation | Baseline | Candidate |
| --- | ---: | ---: |
| Original unresolved turns correctly abstained | 1/9 | 9/9 |
| Original speculative lookup firings | 13 | 0 |
| Original unresolved responses marked found | 2 | 0 |
| Original controls with correct selected sources | 7/8 | 7/8 |
| Possessive unresolved turns correctly abstained | 2/4 | 4/4 |
| Possessive speculative lookup firings | 2 | 0 |
| Possessive controls with correct selected sources | 3/5 | 3/5 |

The reader returned usable syntax on all 26 turns. Both runtimes left `This Is Us`, the explicit genitive request for Portugal's capital, and `Her Majesty's Theatre` unsupported. The results show that these guards prevent the observed speculative lookups while preserving the exercised named controls that were already supported. The suite does not establish coverage over all possessive names or grammatical roles.
